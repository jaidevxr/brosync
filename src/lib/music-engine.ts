// BROSYNC Music Engine — Metrolist-style
// Uses Piped API as PRIMARY (like Metrolist uses InnerTube)
// This gives us videoIds immediately — no slow iTunes→YouTube mapping
// iTunes is used only as enrichment/fallback for metadata

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: number;
  audioUrl?: string;
  videoId?: string;
}

export interface MusicPlaylist {
  id: string;
  name: string;
  thumbnail: string;
  trackCount: number;
  tracks: MusicTrack[];
}

// ── Piped Instances ────────────────────────────────────
const PIPED_INSTANCES = [
  'https://api.piped.projectsegfau.lt',
  'https://pipedapi.smnz.de',
  'https://piped-api.lunar.icu',
  'https://pipedapi.drgns.space',
  'https://pipedapi.in.projectsegfau.lt',
  'https://pipedapi.tokhmi.xyz',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.owo.so',
  'https://pipedapi.syncpundit.io'
];

// ── Invidious Instances ────────────────────────────────
const INVIDIOUS_INSTANCES = [
  'https://iv.ggtyler.dev',
  'https://invidious.nerdvpn.de',
  'https://invidious.lunar.icu',
  'https://inv.tux.pizza',
  'https://invidious.jing.rocks',
  'https://yt.chocolatemoo53.com',
  'https://invidious.privacyredirect.com',
  'https://invidious.fdn.fr'
];

// ── Instance Health Tracking ───────────────────────────
// Track response times + dead status for smart routing
const instanceStats = new Map<string, { avgMs: number; fails: number; lastOk: number }>();
const deadInstances = new Map<string, number>();
const DEAD_COOLDOWN = 3 * 60 * 1000; // 3 min cooldown

function isAlive(instance: string): boolean {
  const deadAt = deadInstances.get(instance);
  if (!deadAt) return true;
  if (Date.now() - deadAt > DEAD_COOLDOWN) {
    deadInstances.delete(instance);
    return true;
  }
  return false;
}

function markDead(instance: string) {
  deadInstances.set(instance, Date.now());
}

function recordSuccess(instance: string, ms: number) {
  const stat = instanceStats.get(instance) || { avgMs: ms, fails: 0, lastOk: 0 };
  stat.avgMs = Math.round(stat.avgMs * 0.7 + ms * 0.3); // weighted average
  stat.fails = 0;
  stat.lastOk = Date.now();
  instanceStats.set(instance, stat);
}

function recordFail(instance: string) {
  const stat = instanceStats.get(instance) || { avgMs: 9999, fails: 0, lastOk: 0 };
  stat.fails++;
  if (stat.fails >= 3) markDead(instance);
  instanceStats.set(instance, stat);
}

// Sort instances by speed (fastest first)
function sortBySpeed(instances: string[]): string[] {
  return [...instances].sort((a, b) => {
    const sa = instanceStats.get(a);
    const sb = instanceStats.get(b);
    if (!sa && !sb) return 0;
    if (!sa) return 1;
    if (!sb) return -1;
    return sa.avgMs - sb.avgMs;
  });
}

// ── Fast Piped Fetch — Full Parallel Racing ────────────
async function pipedFetch(endpoint: string, timeoutMs = 6000): Promise<any> {
  const alive = PIPED_INSTANCES.filter(isAlive);
  if (alive.length === 0) deadInstances.clear();
  const instances = sortBySpeed(alive.length > 0 ? alive : PIPED_INSTANCES).slice(0, 5); // Take top 5

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const promises = instances.map(instance => {
      const start = Date.now();
      return fetch(`${instance}${endpoint}`, { signal: controller.signal })
        .then(async r => {
          if (!r.ok) { recordFail(instance); throw new Error("not ok"); }
          const data = await r.json();
          if (typeof data === 'string' && data.includes('shutdown')) { markDead(instance); throw new Error("dead"); }
          if (data.error) throw new Error(data.error);
          recordSuccess(instance, Date.now() - start);
          return data;
        })
        .catch(e => { recordFail(instance); throw e; });
    });
    // Return the fastest successful response
    const data = await Promise.any(promises);
    clearTimeout(timer);
    return data;
  } catch {
    clearTimeout(timer);
    throw new Error('All Piped instances failed');
  }
}

// ── Invidious fetch ────────────────────────────────────
async function invidiousFetch(endpoint: string, timeoutMs = 6000) {
  const alive = INVIDIOUS_INSTANCES.filter(isAlive);
  const instances = alive.length > 0 ? alive : INVIDIOUS_INSTANCES;

  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const promises = instances.map(instance =>
      fetch(`${instance}${endpoint}`, { signal: controller.signal })
        .then(async r => { if (!r.ok) throw new Error("not ok"); return r.json(); })
    );
    const data = await Promise.any(promises);
    clearTimeout(id);
    return data;
  } catch { clearTimeout(id); }

  for (const instance of instances) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 8000);
      const r = await fetch(`${instance}${endpoint}`, { signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) continue;
      return await r.json();
    } catch { continue; }
  }
  return null;
}

// ── Stream URL Cache ───────────────────────────────────
// Global cache so streams are resolved once and reused
const streamCache = new Map<string, { url: string; ts: number }>();
const STREAM_TTL = 30 * 60 * 1000; // 30 min TTL

export function getCachedStream(videoId: string): string | null {
  const c = streamCache.get(videoId);
  if (c && Date.now() - c.ts < STREAM_TTL) return c.url;
  return null;
}

function cacheStream(videoId: string, url: string) {
  streamCache.set(videoId, { url, ts: Date.now() });
}

// ── Normalize titles for dedup ─────────────────────────
function normalizeTitle(title: string) {
  return title
    .toLowerCase()
    .replace(/[\(\[].*?[\)\]]/g, '')
    .replace(/official|music|video|audio|lyrics|lyric|hd|hq|4k|full|song/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractVideoId(url: string): string | null {
  if (!url) return null;
  const match = url.match(/[?&]v=([a-zA-Z0-9_-]+)/) || url.match(/\/watch\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

// ══════════════════════════════════════════════════════
// SEARCH — Piped PRIMARY (Metrolist-style)
// Returns tracks WITH videoIds immediately — no second lookup needed
// ══════════════════════════════════════════════════════

export async function searchMusic(query: string): Promise<MusicTrack[]> {
  // Try Piped first (gives us videoIds directly — like Metrolist)
  try {
    const tracks = await searchPiped(query);
    if (tracks.length > 0) return tracks;
  } catch {}

  // Fallback to iTunes (no videoId, but reliable)
  return searchItunes(query);
}

// Piped search — primary (like Metrolist's InnerTube search)
export async function searchPiped(query: string, filter = "music_songs"): Promise<MusicTrack[]> {
  const data = await pipedFetch(`/search?q=${encodeURIComponent(query)}&filter=${filter}`);
  if (!data?.items) return [];

  const seen = new Set<string>();
  const tracks: MusicTrack[] = [];

  for (const item of data.items) {
    if (item.type !== 'stream') continue;
    const videoId = extractVideoId(item.url);
    if (!videoId) continue;

    const title = item.title || '';
    const artist = (item.uploaderName || '').replace(/ - Topic$/i, '');
    const normKey = `${normalizeTitle(title)}-${artist.toLowerCase()}`;
    if (seen.has(normKey)) continue;
    seen.add(normKey);

    tracks.push({
      id: videoId,
      title,
      artist,
      thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: item.duration || 0,
      videoId,
    });
  }
  return tracks;
}

// iTunes search — fallback only
async function searchItunes(query: string): Promise<MusicTrack[]> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=25`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.results) return [];

    const seen = new Set<string>();
    const tracks: MusicTrack[] = [];
    for (const item of data.results) {
      const title = item.trackName || "Unknown";
      const artist = item.artistName || "Unknown Artist";
      const normKey = `${normalizeTitle(title)}-${artist.toLowerCase()}`;
      if (seen.has(normKey)) continue;
      seen.add(normKey);
      tracks.push({
        id: String(item.trackId),
        title,
        artist,
        thumbnail: item.artworkUrl100?.replace("100x100bb", "600x600bb") || "",
        duration: Math.floor((item.trackTimeMillis || 0) / 1000),
        audioUrl: item.previewUrl,
      });
    }
    return tracks;
  } catch { return []; }
}

// ══════════════════════════════════════════════════════
// STREAM URL RESOLUTION — Fast, cached, parallel
// ══════════════════════════════════════════════════════

export async function getStreamUrl(videoId: string): Promise<string> {
  // Check cache first
  const cached = getCachedStream(videoId);
  if (cached) return cached;

  // Strategy 1: Invidious proxy (Instant reverse-proxy stream URL generation, no fetch required)
  // We can literally just guess the URL format without making a request, which completely bypasses CORS!
  // But to be safe, we just return the first alive instance's proxy URL. The <audio> tag handles it.
  const aliveInv = INVIDIOUS_INSTANCES.filter(isAlive);
  if (aliveInv.length > 0) {
    // Pick a random alive instance to distribute load
    const inv = aliveInv[Math.floor(Math.random() * Math.min(3, aliveInv.length))];
    const proxyUrl = `${inv}/latest_version?id=${videoId}&itag=140`;
    cacheStream(videoId, proxyUrl);
    return proxyUrl;
  }

  // Strategy 2: Piped streams
  try {
    const data = await pipedFetch(`/streams/${videoId}`);
    const audioStreams = data?.audioStreams || [];
    if (audioStreams.length > 0) {
      audioStreams.sort((a: any, b: any) => {
        const aAudio = a.mimeType?.startsWith('audio/') ? 1 : 0;
        const bAudio = b.mimeType?.startsWith('audio/') ? 1 : 0;
        if (aAudio !== bAudio) return bAudio - aAudio;
        return (b.bitrate || 0) - (a.bitrate || 0);
      });
      if (audioStreams[0].url) {
        cacheStream(videoId, audioStreams[0].url);
        return audioStreams[0].url;
      }
    }
  } catch {}

  // Strategy 3: Invidious Metadata
  try {
    const inv = await invidiousFetch(`/api/v1/videos/${videoId}`);
    if (inv?.adaptiveFormats) {
      const audio = inv.adaptiveFormats
        .filter((f: any) => f.type?.startsWith('audio/'))
        .sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));
      if (audio.length > 0 && audio[0].url) {
        cacheStream(videoId, audio[0].url);
        return audio[0].url;
      }
    }
  } catch {}

  return '';
}

// ── Resolve Full-Length Stream — FAST PATH ──────────────
// Priority: 1) Cache, 2) Invidious Proxy URL
export async function resolveFullStream(track: MusicTrack): Promise<string> {
  try {
    // ── Instant: Check cache ──
    if (track.videoId) {
      const cached = getCachedStream(track.videoId);
      if (cached) return cached;
    }

    if (track.videoId) {
      // We have a videoId — resolve stream directly
      const url = await getStreamUrl(track.videoId);
      if (url) return url;
    }

    // ── No videoId: need to search first ──
    const searchQuery = `${track.title} ${track.artist}`;

    // 1. Search Invidious first (Extremely reliable, bypasses Cloudflare CORS stripping)
    try {
      const invData = await invidiousFetch(`/api/v1/search?q=${encodeURIComponent(searchQuery)}&type=video`);
      if (invData && invData.length > 0) {
        for (let i = 0; i < Math.min(3, invData.length); i++) {
          const videoId = invData[i].videoId;
          if (videoId) {
            const stream = await getStreamUrl(videoId);
            if (stream) {
              cacheStream(track.id, stream);
              return stream;
            }
          }
        }
      }
    } catch {}

    // 2. Search Piped if Invidious fails
    try {
      // Use filter=all just in case music_songs yields 0 results on some regional tracks
      const data = await pipedFetch(`/search?q=${encodeURIComponent(searchQuery)}&filter=all`);
      if (data?.items) {
        for (let i = 0; i < Math.min(3, data.items.length); i++) {
          const videoId = extractVideoId(data.items[i].url);
          if (videoId) {
            const stream = await getStreamUrl(videoId);
            if (stream) {
              cacheStream(track.id, stream); // cache against track ID too
              return stream;
            }
          }
        }
      }
    } catch {}

    // Last resort: iTunes preview
    return track.audioUrl || '';
  } catch {
    return track.audioUrl || '';
  }
}
// ══════════════════════════════════════════════════════
// PRE-FETCH — Resolve streams in background for visible tracks
// ══════════════════════════════════════════════════════

export async function prefetchStreams(tracks: MusicTrack[]): Promise<void> {
  const toFetch = tracks.filter(t => t.videoId && !getCachedStream(t.videoId)).slice(0, 5);
  // Resolve in parallel but don't block
  await Promise.allSettled(toFetch.map(t => getStreamUrl(t.videoId!)));
}

// ══════════════════════════════════════════════════════
// HOME PAGE DATA — Piped-based (like Metrolist)
// ══════════════════════════════════════════════════════

// Trending via Piped (like Metrolist)
export async function getTrending(region = "IN"): Promise<MusicTrack[]> {
  // Use iTunes first for REAL music charts (guarantees high-quality Bollywood/regional tracks)
  // Piped's trending is just YouTube's general trending which includes vlogs/gaming
  const tracks = await getTrendingItunes(region);
  if (tracks.length > 0) return tracks;

  // Fallback to Piped
  try {
    const data = await pipedFetch(`/trending?region=${region}`);
    if (!data || !Array.isArray(data)) throw new Error("bad data");

    const seen = new Set<string>();
    const pipedTracks: MusicTrack[] = [];

    for (const item of data) {
      if (item.duration < 60 || item.duration > 600) continue;
      const videoId = extractVideoId(item.url);
      if (!videoId) continue;

      const title = item.title || '';
      const artist = (item.uploaderName || '').replace(/ - Topic$/i, '');
      const normKey = `${normalizeTitle(title)}-${artist.toLowerCase()}`;
      if (seen.has(normKey)) continue;
      seen.add(normKey);

      pipedTracks.push({
        id: videoId,
        title,
        artist,
        thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: item.duration || 0,
        videoId,
      });
      if (pipedTracks.length >= 20) break;
    }
    return pipedTracks;
  } catch {
    return [];
  }
}

// iTunes RSS fallback for trending
async function getTrendingItunes(region: string): Promise<MusicTrack[]> {
  try {
    const cc = region.toLowerCase() === "in" ? "in" : "us";
    const genreParam = cc === "in" ? "/genre=1263" : "";
    const url = `https://itunes.apple.com/${cc}/rss/topsongs${genreParam}/limit=50/json`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.feed?.entry) return [];
    return parseRSSEntries(data.feed.entry, 20);
  } catch { return []; }
}

// New Releases via iTunes RSS
export async function getNewReleases(country = "in"): Promise<MusicTrack[]> {
  try {
    const url = `https://itunes.apple.com/${country}/rss/topsongs/limit=50/json`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.feed?.entry) return [];
    // Take the latest entries (most recently added to chart)
    return parseRSSEntries(data.feed.entry.slice(0, 20), 10);
  } catch { return []; }
}

// Get top tracks for a specific genre using REAL charts
export async function getGenreMix(genre: string): Promise<MusicTrack[]> {
  const genreIds: Record<string, string> = {
    bollywood: "1263",
    pop: "14",
    hiphop: "18",
    indie: "29", // Alternative
    lofi: "1056", // Electronic/Chill
    edm: "17", // Dance
    rnb: "15",
    classical: "5",
  };
  
  const genreId = genreIds[genre.toLowerCase()];
  if (genreId) {
    try {
      // Fetch Indian charts for this specific genre (real Bollywood/Regional data)
      const url = `https://itunes.apple.com/in/rss/topsongs/genre=${genreId}/limit=50/json`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data?.feed?.entry) {
          return parseRSSEntries(data.feed.entry, 20);
        }
      }
    } catch {}
  }
  
  // Fallback to Piped search
  return searchMusic(`${genre} hits 2025`);
}

// Get artist's top tracks (uses exact matching via iTunes instead of random YouTube searches)
export async function getArtistTopTracks(artist: string): Promise<MusicTrack[]> {
  const tracks = await searchItunes(artist);
  if (tracks.length > 0) return tracks;
  return searchMusic(`${artist} top songs`);
}

// ── RSS parsing ────────────────────────────────────────
function parseRSSEntries(entries: any[], maxCount = 20): MusicTrack[] {
  const seen = new Set<string>();
  const tracks: MusicTrack[] = [];
  const shuffled = [...entries].sort(() => 0.5 - Math.random());

  for (const item of shuffled) {
    const title = item["im:name"]?.label || "Unknown";
    const artist = item["im:artist"]?.label || "Unknown Artist";
    const normKey = `${normalizeTitle(title)}-${artist.toLowerCase()}`;
    if (seen.has(normKey)) continue;
    seen.add(normKey);

    const images = item["im:image"];
    let thumbnail = "";
    if (images && images.length > 0) {
      thumbnail = images[images.length - 1].label.replace("170x170bb", "600x600bb");
    }

    tracks.push({
      id: item.id?.attributes?.["im:id"] || `rss-${tracks.length}`,
      title,
      artist,
      thumbnail,
      duration: 0,
      audioUrl: item.link?.find((l: any) => l.attributes.type?.startsWith("audio"))?.attributes?.href || "",
    });
    if (tracks.length >= maxCount) break;
  }
  return tracks;
}

// ── Get Track Details ──────────────────────────────────
export async function getTrackDetails(trackId: string): Promise<MusicTrack | null> {
  try {
    const url = `https://itunes.apple.com/lookup?id=${trackId}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.results?.[0]) {
      const item = data.results[0];
      return {
        id: String(item.trackId),
        title: item.trackName || "Unknown",
        artist: item.artistName || "Unknown Artist",
        thumbnail: item.artworkUrl100?.replace("100x100bb", "600x600bb") || "",
        duration: Math.floor((item.trackTimeMillis || 0) / 1000),
        audioUrl: item.previewUrl,
      };
    }
  } catch {}
  return null;
}

// ── Get YouTube Playlist via Piped ─────────────────────
export async function getYouTubePlaylist(playlistId: string): Promise<MusicPlaylist> {
  try {
    const data = await pipedFetch(`/playlists/${playlistId}`);
    if (!data) throw new Error("No playlist data");

    const seen = new Set<string>();
    const tracks: MusicTrack[] = [];

    for (const item of (data.relatedStreams || [])) {
      const videoId = extractVideoId(item.url);
      if (!videoId) continue;
      const title = item.title || '';
      const artist = (item.uploaderName || '').replace(/ - Topic$/i, '');
      const normKey = `${normalizeTitle(title)}-${artist.toLowerCase()}`;
      if (seen.has(normKey)) continue;
      seen.add(normKey);
      tracks.push({
        id: videoId, title, artist,
        thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: item.duration || 0, videoId,
      });
    }

    let nextpage = data.nextpage;
    while (nextpage && tracks.length < 1000) {
      try {
        const pageData = await pipedFetch(`/nextpage/playlists/${playlistId}?nextpage=${encodeURIComponent(nextpage)}`);
        if (!pageData?.relatedStreams) break;
        for (const item of pageData.relatedStreams) {
          const videoId = extractVideoId(item.url);
          if (!videoId) continue;
          const title = item.title || '';
          const artist = (item.uploaderName || '').replace(/ - Topic$/i, '');
          const normKey = `${normalizeTitle(title)}-${artist.toLowerCase()}`;
          if (seen.has(normKey)) continue;
          seen.add(normKey);
          tracks.push({ id: videoId, title, artist, thumbnail: item.thumbnail || '', duration: item.duration || 0, videoId });
        }
        nextpage = pageData.nextpage;
      } catch { break; }
    }

    return { id: playlistId, name: data.name || "YouTube Playlist", thumbnail: data.thumbnailUrl || tracks[0]?.thumbnail || "", trackCount: tracks.length, tracks };
  } catch {
    return { id: playlistId, name: "Playlist", thumbnail: "", trackCount: 0, tracks: [] };
  }
}

// ── Warm up — pre-test instances on page load ──────────
export function warmUpInstances() {
  // Fire-and-forget health checks to rank instances
  PIPED_INSTANCES.forEach(inst => {
    const start = Date.now();
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    fetch(`${inst}/trending?region=US`, { signal: ctrl.signal })
      .then(r => { clearTimeout(t); if (r.ok) recordSuccess(inst, Date.now() - start); else recordFail(inst); })
      .catch(() => { clearTimeout(t); recordFail(inst); });
  });
  // Also check proxy once
  checkProxyOnce();
}
