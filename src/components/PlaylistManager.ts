import { useState, useEffect } from "react";
import type { Track } from "./player/PlayerProvider";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthProvider";

export type CustomPlaylist = {
  id: string;
  name: string;
  coverArt: string;
  tracks: Track[];
  createdAt: number;
  isImported?: boolean;
};

export function useCustomPlaylists() {
  const [playlists, setPlaylists] = useState<CustomPlaylist[]>([]);
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);

  const loadPlaylists = async () => {
    let localPlaylists: CustomPlaylist[] = [];
    if (typeof window !== 'undefined') {
      try {
        localPlaylists = JSON.parse(localStorage.getItem('brosync_local_playlists') || '[]');
      } catch {}
    }

    if (!user) {
      setPlaylists(localPlaylists);
      setIsLoading(false);
      return;
    }
    
    setIsLoading(true);
    try {
      const { data: playlistsData, error: playlistsError } = await supabase
        .from('playlists')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }) as { data: any[] | null, error: any };

      if (playlistsError) throw playlistsError;

      if (!playlistsData || playlistsData.length === 0) {
        setPlaylists(localPlaylists);
        setIsLoading(false);
        return;
      }

      const { data: tracksData, error: tracksError } = await supabase
        .from('playlist_tracks')
        .select('*')
        .in('playlist_id', playlistsData.map((p: any) => p.id))
        .order('position', { ascending: true }) as { data: any[] | null, error: any };

      if (tracksError) throw tracksError;

      const formattedPlaylists: CustomPlaylist[] = playlistsData.map((p: any) => {
        const pTracks = tracksData?.filter((t: any) => t.playlist_id === p.id) || [];
        return {
          id: p.id,
          name: p.name,
          coverArt: p.cover_url || "linear-gradient(135deg, oklch(0.2 0.05 280), oklch(0.1 0 0))",
          isImported: p.is_imported || false,
          createdAt: new Date(p.created_at || Date.now()).getTime(),
          tracks: pTracks.map((t: any) => ({
            id: t.track_id,
            title: t.title,
            artist: t.artist,
            album: "",
            duration: t.duration || 0,
            art: t.thumbnail || "",
            color: "oklch(0.5 0.15 250)",
            audioUrl: ""
          }))
        };
      });

      // Combine local + remote, avoiding duplicates by id
      const combined = [...formattedPlaylists];
      localPlaylists.forEach(lp => {
        if (!combined.find(p => p.id === lp.id)) {
          combined.push(lp);
        }
      });

      setPlaylists(combined);
    } catch (e: any) {
      if (e?.code === '42P01' || e?.code === 'PGRST116' || e?.message?.includes('relation')) {
        console.warn("Supabase tables not initialized yet. Skipping playlist load.");
      } else {
        console.error("Error loading playlists", e);
      }
      setPlaylists(localPlaylists);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPlaylists();
    
    // Set up realtime subscription
    if (!user) return;
    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'playlists', filter: `user_id=eq.${user.id}` },
        () => loadPlaylists()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'playlist_tracks' },
        () => loadPlaylists()
      )
      .subscribe();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Helper to fallback to localStorage
  const saveToLocal = (updatedPlaylists: CustomPlaylist[]) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('brosync_local_playlists', JSON.stringify(updatedPlaylists));
      setPlaylists(updatedPlaylists);
    }
  };

  const createPlaylist = async (name: string, coverArt: string) => {
    const newId = crypto.randomUUID();
    const newPlaylist: CustomPlaylist = {
      id: newId,
      name,
      coverArt: coverArt || "linear-gradient(135deg, oklch(0.2 0.05 280), oklch(0.1 0 0))",
      tracks: [],
      createdAt: Date.now()
    };

    if (user) {
      try {
        const { data, error } = await supabase
          .from('playlists')
          .insert({
            user_id: user.id,
            name,
            cover_url: newPlaylist.coverArt
          } as any)
          .select()
          .single() as { data: any, error: any };
          
        if (error) {
          if (error.code === '42P01' || error.message?.includes('relation')) {
            // DB not initialized, fallback locally
            saveToLocal([newPlaylist, ...playlists]);
            toast.success(`Created local playlist "${name}"`);
            return newId;
          }
          throw error;
        }
        toast.success(`Created playlist "${name}"`);
        await loadPlaylists();
        return data.id;
      } catch (e) {
        console.error("Error creating playlist", e);
      }
    }
    
    // Fallback if no user or Supabase failed
    saveToLocal([newPlaylist, ...playlists]);
    toast.success(`Created playlist "${name}"`);
    return newId;
  };

  const deletePlaylist = async (id: string) => {
    // Local fallback check
    if (playlists.find(p => p.id === id && !p.isImported)) {
      saveToLocal(playlists.filter(p => p.id !== id));
    }

    if (!user) return;
    try {
      const { error } = await supabase
        .from('playlists')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
        
      if (error && error.code !== '42P01') throw error;
      if (!error) toast.success("Playlist deleted");
    } catch (e) {
      console.error("Error deleting playlist", e);
    }
  };

  const addTrackToPlaylist = async (playlistId: string, track: Track) => {
    const p = playlists.find(p => p.id === playlistId);
    if (!p) return;
    
    if (p.tracks.find(t => t.id === track.id)) {
      toast.info("Track already in playlist");
      return;
    }

    // Local fallback update
    const updatedP = { ...p, tracks: [...p.tracks, track] };
    saveToLocal(playlists.map(pl => pl.id === playlistId ? updatedP : pl));
    toast.success("Track added to playlist");

    if (!user) return;
    try {
      const { error } = await supabase
        .from('playlist_tracks')
        .insert({
          playlist_id: playlistId,
          track_id: track.id,
          title: track.title,
          artist: track.artist,
          thumbnail: track.art,
          duration: track.duration,
          position: p.tracks.length
        } as any);
        
      if (error && error.code !== '42P01') throw error;
    } catch (e) {
      console.error("Supabase sync failed (added locally)", e);
    }
  };

  const removeTrackFromPlaylist = async (playlistId: string, trackId: string) => {
    const p = playlists.find(p => p.id === playlistId);
    if (!p) return;

    // Local fallback update
    const updatedP = { ...p, tracks: p.tracks.filter(t => t.id !== trackId) };
    saveToLocal(playlists.map(pl => pl.id === playlistId ? updatedP : pl));
    toast.success("Track removed");

    if (!user) return;
    try {
      const { error } = await supabase
        .from('playlist_tracks')
        .delete()
        .eq('playlist_id', playlistId)
        .eq('track_id', trackId);
        
      if (error && error.code !== '42P01') throw error;
    } catch (e) {
      console.error("Supabase sync failed (removed locally)", e);
    }
  };

  return {
    playlists,
    isLoading,
    createPlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
  };
}
