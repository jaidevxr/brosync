import { createFileRoute, Link } from "@tanstack/react-router";
import { Grid2x2, List, Plus, Loader2, Music2, Heart, Clock, X, ArrowLeft, Shuffle, Play } from "lucide-react";
import { useState, useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { searchMusic, type MusicTrack } from "@/lib/music-engine";
import { usePlayer, type Track } from "@/components/player/PlayerProvider";
import { useCustomPlaylists, type CustomPlaylist } from "@/components/PlaylistManager";
import { fmt } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "BROSYNC — Library" },
    ],
  }),
  component: LibraryPage,
});

const tabs = ["Playlists", "Favorites", "Recent"] as const;

function LibraryPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Playlists");
  const [grid, setGrid] = useState(true);
  const { user } = useAuth();
  
  // Data sources
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [favorites, setFavorites] = useState<Track[]>([]);
  const { playlists: customPlaylists, createPlaylist, deletePlaylist } = useCustomPlaylists();
  
  const { setTrack, setQueueAndPlay } = usePlayer();
  const [selectedPlaylist, setSelectedPlaylist] = useState<CustomPlaylist | null>(null);

  // Create Playlist Modal
  const [isCreating, setIsCreating] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");

  useEffect(() => {
    async function loadData() {
      if (user) {
        // Load from Supabase
        if (tab === "Favorites") {
          const { data } = await supabase.from('liked_songs').select('*').eq('user_id', user.id).order('added_at', { ascending: false }) as { data: any[] | null };
          if (data) {
            setFavorites(data.map((d: any) => ({ id: d.track_id, title: d.title, artist: d.artist, album: "", duration: d.duration || 0, art: d.thumbnail || "", color: "oklch(0.5 0.15 250)" })));
          }
        } else if (tab === "Recent") {
          const { data } = await supabase.from('listening_history').select('*').eq('user_id', user.id).order('played_at', { ascending: false }).limit(30) as { data: any[] | null };
          if (data) {
            setRecentTracks(data.map((d: any) => ({ id: d.track_id, title: d.title, artist: d.artist, album: "", duration: d.duration || 0, art: d.thumbnail || "", color: "oklch(0.5 0.15 250)" })));
          }
        }
      } else {
        // Fallback for guests
        if (typeof window !== "undefined") {
          try {
            if (tab === "Recent") setRecentTracks(JSON.parse(localStorage.getItem("brosync_recent") || "[]"));
            if (tab === "Favorites") setFavorites(JSON.parse(localStorage.getItem("brosync_favorites") || "[]"));
          } catch { /* ignore */ }
        }
      }
    }
    loadData();
  }, [tab, user]); // Refresh when tab changes

  const handleCreatePlaylist = () => {
    if (!newPlaylistName.trim()) return;
    createPlaylist(newPlaylistName.trim(), "");
    setNewPlaylistName("");
    setIsCreating(false);
  };

  const playList = (tracks: Track[], index: number) => {
    if (tracks.length === 0) return;
    setQueueAndPlay(tracks, index);
  };

  return (
    <AppShell>
      <header className="sticky top-0 z-20 glass-top px-5 pt-6 pb-3">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-2xl font-bold font-display">Your library</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setGrid((g) => !g)}
              className="h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile"
            >
              {grid ? <List className="h-4 w-4" /> : <Grid2x2 className="h-4 w-4" />}
            </button>
            <button 
              onClick={() => setIsCreating(true)}
              className="h-10 w-10 rounded-full bg-orange-grad shadow-knob flex items-center justify-center tactile"
            >
              <Plus className="h-4 w-4 text-primary-foreground" />
            </button>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-5 px-5 pb-2">
          {tabs.map((t) => {
            const active = t === tab;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3.5 h-8 rounded-full text-xs font-semibold whitespace-nowrap tactile transition-colors ${
                  active ? "bg-foreground text-background shadow-neu" : "bg-surface-2 text-muted-foreground border border-border"
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </header>

      <div className="px-5 mt-4 animate-page-enter">
        {/* Playlists Tab */}
        {tab === "Playlists" && (
          <div>
            {selectedPlaylist ? (
              /* ── Playlist Detail View ── */
              <div className="animate-page-enter">
                <button
                  onClick={() => setSelectedPlaylist(null)}
                  className="flex items-center gap-2 text-sm text-muted-foreground mb-4 tactile hover:text-foreground"
                >
                  <ArrowLeft className="h-4 w-4" /> Back to playlists
                </button>

                {/* Playlist header */}
                <div className="flex items-center gap-4 mb-4">
                  <div className="h-24 w-24 rounded-2xl shadow-card-premium overflow-hidden bg-surface-2 flex-shrink-0">
                    <div className="w-full h-full" style={{ background: selectedPlaylist.coverArt, backgroundSize: 'cover' }}>
                      {selectedPlaylist.coverArt?.startsWith('http') && <img src={selectedPlaylist.coverArt} className="w-full h-full object-cover" />}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-bold font-display truncate">{selectedPlaylist.name}</h2>
                    <p className="text-sm text-muted-foreground">{selectedPlaylist.tracks.length} tracks</p>
                  </div>
                </div>

                {/* Play All / Shuffle buttons */}
                <div className="flex gap-2 mb-5">
                  <button
                    onClick={() => playList(selectedPlaylist.tracks, 0)}
                    disabled={selectedPlaylist.tracks.length === 0}
                    className="flex-1 h-11 rounded-full bg-foreground text-background font-bold text-sm flex items-center justify-center gap-2 tactile shadow-knob disabled:opacity-40"
                  >
                    <Play className="h-4 w-4 fill-current" /> Play All
                  </button>
                  <button
                    onClick={() => {
                      const shuffled = [...selectedPlaylist.tracks].sort(() => Math.random() - 0.5);
                      playList(shuffled, 0);
                    }}
                    disabled={selectedPlaylist.tracks.length === 0}
                    className="h-11 px-5 rounded-full bg-surface-2 border border-border text-sm font-semibold flex items-center gap-2 tactile disabled:opacity-40"
                  >
                    <Shuffle className="h-4 w-4" /> Shuffle
                  </button>
                </div>

                {/* Track list */}
                {selectedPlaylist.tracks.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">This playlist has no tracks yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedPlaylist.tracks.map((t, i) => (
                      <button
                        key={`${t.id}-${i}`}
                        onClick={() => playList(selectedPlaylist.tracks, i)}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl glass shadow-neu tactile text-left group hover:bg-surface-2/50 transition-colors"
                      >
                        <span className="text-xs text-muted-foreground font-mono w-6 text-right flex-shrink-0">{i + 1}</span>
                        <div className="h-11 w-11 rounded-lg overflow-hidden bg-surface-2 flex-shrink-0">
                          {t.art?.startsWith("http") ? (
                            <img src={t.art} alt={t.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Music2 className="h-4 w-4 text-muted-foreground/50" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{t.title}</p>
                          <p className="text-xs text-muted-foreground truncate">{t.artist}</p>
                        </div>
                        {t.duration > 0 && (
                          <span className="text-xs text-muted-foreground font-mono flex-shrink-0">{fmt(t.duration)}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : customPlaylists.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-16 h-16 rounded-full bg-surface-2 flex items-center justify-center mb-4 border border-border border-dashed">
                  <Music2 className="h-6 w-6 text-muted-foreground" />
                </div>
                <h2 className="text-lg font-bold mb-2">Create your first playlist</h2>
                <p className="text-sm text-muted-foreground mb-6 max-w-xs">
                  It's easy, we'll help you. Just tap the button below.
                </p>
                <button onClick={() => setIsCreating(true)} className="bg-foreground text-background font-bold py-2.5 px-6 rounded-full tactile shadow-knob text-sm">
                  Create playlist
                </button>
              </div>
            ) : (
              <div className={grid ? "grid grid-cols-2 gap-3" : "space-y-2"}>
                {customPlaylists.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlaylist(p)}
                    className={`text-left tactile animate-float-up ${!grid && "w-full flex items-center gap-3 p-2 rounded-2xl glass shadow-neu"}`}
                    style={{ animationDelay: `${i * 30}ms` }}
                  >
                    <div className={grid ? "aspect-square rounded-2xl shadow-card-premium flex items-center justify-center relative overflow-hidden bg-surface-2" : "h-14 w-14 rounded-xl overflow-hidden bg-surface-2 flex-shrink-0"}>
                      <div className="w-full h-full" style={{ background: p.coverArt, backgroundSize: 'cover' }}>
                        {p.coverArt?.startsWith('http') && <img src={p.coverArt} className="w-full h-full object-cover" />}
                      </div>
                      {!p.coverArt?.startsWith('http') && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Music2 className="h-8 w-8 text-foreground/40" />
                        </div>
                      )}
                      {p.isImported && (
                        <span className="absolute top-2 right-2 text-[9px] px-2 py-0.5 rounded-full font-mono uppercase bg-foreground/30 backdrop-blur-md text-background">
                          Imported
                        </span>
                      )}
                    </div>
                    <div className={!grid ? "flex-1 min-w-0" : "mt-2"}>
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{p.tracks.length} tracks</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Favorites Tab */}
        {tab === "Favorites" && (
          <div>
            {favorites.length === 0 ? (
               <div className="flex flex-col items-center justify-center py-16 text-center">
                 <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
                   <Heart className="h-6 w-6 text-red-500" />
                 </div>
                 <h2 className="text-lg font-bold mb-2">No favorites yet</h2>
                 <p className="text-sm text-muted-foreground mb-6 max-w-xs">
                   Tap the heart icon on any track to save it here.
                 </p>
               </div>
            ) : (
               <div className="space-y-2">
                 <button 
                   onClick={() => playList(favorites, 0)}
                   className="mb-4 w-full h-12 rounded-full bg-foreground text-background font-bold text-sm flex items-center justify-center shadow-knob tactile"
                 >
                   Play Favorites ({favorites.length})
                 </button>
                 {favorites.map((t, i) => (
                   <button
                     key={`${t.id}-${i}`}
                     onClick={() => playList(favorites, i)}
                     className="w-full flex items-center gap-3 p-2 rounded-xl glass shadow-neu tactile text-left"
                   >
                     <div className="h-12 w-12 rounded-lg overflow-hidden bg-surface-2 flex-shrink-0">
                       {t.art.startsWith("http") ? <img src={t.art} alt={t.title} className="w-full h-full object-cover" /> : <div className="w-full h-full" style={{ background: t.art }} />}
                     </div>
                     <div className="flex-1 min-w-0">
                       <p className="text-sm font-semibold truncate text-red-400">{t.title}</p>
                       <p className="text-xs text-muted-foreground truncate">{t.artist}</p>
                     </div>
                   </button>
                 ))}
               </div>
            )}
          </div>
        )}

        {/* Recent Tab */}
        {tab === "Recent" && (
          <div>
            {recentTracks.length === 0 ? (
               <div className="flex flex-col items-center justify-center py-16 text-center">
                 <div className="w-16 h-16 rounded-full bg-surface-2 flex items-center justify-center mb-4">
                   <Clock className="h-6 w-6 text-muted-foreground" />
                 </div>
                 <h2 className="text-lg font-bold mb-2">Listen to something</h2>
                 <p className="text-sm text-muted-foreground mb-6 max-w-xs">
                   Your recently played tracks will appear here.
                 </p>
               </div>
            ) : (
               <div className="space-y-2">
                 {recentTracks.map((t, i) => (
                   <button
                     key={`${t.id}-${i}`}
                     onClick={() => playList(recentTracks, i)}
                     className="w-full flex items-center gap-3 p-2 rounded-xl glass shadow-neu tactile text-left"
                   >
                     <div className="h-12 w-12 rounded-lg overflow-hidden bg-surface-2 flex-shrink-0 opacity-80">
                       {t.art.startsWith("http") ? <img src={t.art} alt={t.title} className="w-full h-full object-cover grayscale" /> : <div className="w-full h-full grayscale" style={{ background: t.art }} />}
                     </div>
                     <div className="flex-1 min-w-0">
                       <p className="text-sm font-semibold truncate text-foreground/80">{t.title}</p>
                       <p className="text-xs text-muted-foreground truncate">{t.artist}</p>
                     </div>
                   </button>
                 ))}
               </div>
            )}
          </div>
        )}

        <div className="h-28" />
      </div>

      {/* Create Playlist Modal */}
      {isCreating && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-5 animate-page-enter">
          <div className="w-full max-w-sm rounded-3xl glass shadow-card-premium p-6 border border-border noise">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold font-display">New Playlist</h2>
              <button onClick={() => setIsCreating(false)} className="h-8 w-8 rounded-full bg-surface-2 flex items-center justify-center tactile">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            
            <input 
              autoFocus
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="My Awesome Mix"
              className="w-full h-12 px-4 rounded-xl bg-surface-2 border border-border text-sm focus:outline-none focus:border-led-orange transition-colors mb-6"
            />
            
            <button 
              onClick={handleCreatePlaylist}
              disabled={!newPlaylistName.trim()}
              className="w-full h-12 rounded-xl bg-orange-grad font-bold text-sm shadow-knob disabled:opacity-50 tactile"
            >
              Create
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
