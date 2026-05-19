// BROSYNC Playlist Importer
// Supports importing from Spotify URLs and YouTube/YT Music URLs
// Uses Piped API for YouTube playlists (real track data)
// Uses Spotify oembed + embed scraping for Spotify playlists

import { searchMusic, getYouTubePlaylist, type MusicTrack, type MusicPlaylist } from "./music-engine";

// ── URL Parsers ────────────────────────────────────────

function extractSpotifyPlaylistId(url: string): string | null {
  const match = url.match(/playlist\/([a-zA-Z0-9]+)/);
  return match ? match[1] : null;
}

function extractYouTubePlaylistId(url: string): string | null {
  const match = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export type ImportSource = "spotify" | "youtube" | "unknown";

export function detectSource(url: string): { source: ImportSource; id: string | null } {
  if (url.includes("spotify.com")) {
    return { source: "spotify", id: extractSpotifyPlaylistId(url) };
  }
  if (url.includes("youtube.com") || url.includes("youtu.be") || url.includes("music.youtube.com")) {
    return { source: "youtube", id: extractYouTubePlaylistId(url) };
  }
  if (url.startsWith("PL") || url.startsWith("OL") || url.startsWith("RD")) {
    return { source: "youtube", id: url };
  }
  return { source: "unknown", id: null };
}

// ── Spotify Import ─────────────────────────────────────

async function importSpotifyPlaylist(playlistId: string): Promise<MusicPlaylist> {
  const oembedUrl = `https://open.spotify.com/oembed?url=https://open.spotify.com/playlist/${playlistId}`;

  const proxies = [
    (url: string) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
    (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  ];

  let playlistName = "Spotify Playlist";
  let thumbnail = "";

  // Get playlist name via oembed
  for (const proxy of proxies) {
    try {
      const res = await fetch(proxy(oembedUrl));
      if (res.ok) {
        const data = await res.json();
        playlistName = data.title || playlistName;
        thumbnail = data.thumbnail_url || "";
        break;
      }
    } catch {
      // Try next proxy
    }
  }

  // Scrape tracks from Spotify using spotify-url-info
  let tracks: MusicTrack[] = [];
  let trackNames: string[] = [];
  
  try {
    // We fetch the track list using our proxy endpoint which we will build
    const PROXY_BASE = typeof window !== 'undefined' ? `http://${window.location.hostname}:3001` : 'http://localhost:3001';
    
    // Fallback to basic scraping if proxy spotify endpoint isn't ready
    const embedUrl = `https://open.spotify.com/embed/playlist/${playlistId}`;
    let html = "";
    for (const proxy of proxies) {
      try {
        const res = await fetch(proxy(embedUrl));
        if (res.ok) {
          html = await res.text();
          break;
        }
      } catch {
        // Try next proxy
      }
    }
    
    if (html) {
      const trackListMatch = html.match(/"trackList":\[(.*?)\](?:,"visualIdentity"|,"attributes")/);
      if (trackListMatch && trackListMatch[1]) {
        try {
          const trackListData = JSON.parse(`[${trackListMatch[1]}]`);
          trackNames = trackListData.map((t: any) => t.title).filter(Boolean);
        } catch {
          const titleMatches = trackListMatch[1].match(/"title":"([^"]+)"/g);
          if (titleMatches) {
            trackNames = titleMatches.map((m: string) => m.replace(/"title":"/, '').replace('"', ''));
          }
        }
      } else {
        const titleMatches = html.match(/"title":"([^"]+)"/g) || html.match(/"name":"([^"]+)"/g);
        if (titleMatches) {
          trackNames = titleMatches.map((m: string) => m.replace(/"(title|name)":"/, '').replace('"', ''));
        }
      }
    }
  } catch (err) {
    console.error("Spotify import error:", err);
  }

  // Ask proxy to fetch full 100 tracks using spotify-url-info
  try {
    const PROXY_BASE = typeof window !== 'undefined' ? `http://${window.location.hostname}:3001` : 'http://localhost:3001';
    const proxyRes = await fetch(`${PROXY_BASE}/spotify-playlist/${playlistId}`);
    if (proxyRes.ok) {
      const proxyData = await proxyRes.json();
      if (proxyData.tracks && proxyData.tracks.length > 0) {
        trackNames = proxyData.tracks; // use the much better data
      }
    }
  } catch (e) {
    console.warn("Proxy spotify fetch failed", e);
  }

  trackNames = trackNames
    .filter(name => name.length > 2 && name.length < 100)
    .slice(0, 500); // Up to 500 tracks

  if (trackNames.length > 0) {
    // Search each track via iTunes
    const searchPromises = trackNames.map(async (name, i) => {
      await new Promise(r => setTimeout(r, i * 80)); // Stagger requests (faster for large playlists)
      try {
        const results = await searchMusic(name);
        return results[0] || null;
      } catch {
        return null;
      }
    });

    const results = await Promise.all(searchPromises);
    tracks = results.filter((t): t is MusicTrack => t !== null);
  }

  return {
    id: `spotify-${playlistId}`,
    name: playlistName,
    thumbnail,
    trackCount: tracks.length,
    tracks,
  };
}

// ── YouTube Import (via Piped — real playlist data) ────

async function importYouTubePlaylist(playlistId: string): Promise<MusicPlaylist> {
  return await getYouTubePlaylist(playlistId);
}

// ── Universal Import Function ──────────────────────────

export async function importPlaylist(url: string): Promise<MusicPlaylist> {
  const { source, id } = detectSource(url);

  if (!id) {
    throw new Error("Could not parse playlist URL. Please paste a valid Spotify or YouTube Music playlist link.");
  }

  if (source === "spotify") {
    return await importSpotifyPlaylist(id);
  }

  if (source === "youtube") {
    return await importYouTubePlaylist(id);
  }

  throw new Error("Unsupported playlist source. Currently supports Spotify and YouTube Music.");
}

// ── Supabase Import Save ───────────────────────────────
import { supabase } from "@/integrations/supabase/client";

export async function savePlaylistToSupabase(playlist: MusicPlaylist, userId: string) {
  // Check for existing playlist with same name (avoid duplicates on re-import)
  let playlistId: string;
  
  const { data: existing } = await supabase
    .from('playlists')
    .select('id')
    .eq('user_id', userId)
    .eq('name', playlist.name)
    .limit(1) as { data: any[] | null };

  if (existing && existing.length > 0) {
    // Update existing playlist — delete old tracks and re-insert
    playlistId = existing[0].id;
    
    // Update cover if changed
    await (supabase
      .from('playlists') as any)
      .update({ cover_url: playlist.thumbnail || null, is_imported: true })
      .eq('id', playlistId);
    
    // Delete old tracks
    await supabase
      .from('playlist_tracks')
      .delete()
      .eq('playlist_id', playlistId);
  } else {
    // Create new playlist
    const { data: pData, error: pError } = await supabase
      .from('playlists')
      .insert({
        user_id: userId,
        name: playlist.name,
        cover_url: playlist.thumbnail || null,
        is_imported: true,
        import_source: playlist.id.startsWith("spotify-") ? "spotify" : "youtube"
      } as any)
      .select()
      .single() as { data: any, error: any };

    if (pError || !pData) throw pError || new Error("Failed to create playlist in Supabase");
    playlistId = pData.id;
  }

  // Bulk insert tracks in batches of 50
  const allTracks = playlist.tracks.map((t, idx) => ({
    playlist_id: playlistId,
    track_id: t.id,
    title: t.title,
    artist: t.artist,
    thumbnail: t.thumbnail || null,
    duration: t.duration || 0,
    position: idx
  }));

  for (let i = 0; i < allTracks.length; i += 50) {
    const batch = allTracks.slice(i, i + 50);
    const { error: tError } = await supabase
      .from('playlist_tracks')
      .insert(batch as any);

    if (tError) {
      console.error(`Failed to insert tracks batch ${i}-${i + batch.length}:`, tError);
    }
  }

  return { id: playlistId };
}
