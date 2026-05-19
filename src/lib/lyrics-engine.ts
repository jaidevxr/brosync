export type LyricLine = {
  timeMs: number;
  text: string;
};

// In-memory cache to avoid re-fetching lyrics
const lyricsCache = new Map<string, LyricLine[]>();

export async function fetchLyrics(artist: string, title: string): Promise<LyricLine[]> {
  // Check cache first
  const cacheKey = `${artist.toLowerCase()}-${title.toLowerCase()}`;
  if (lyricsCache.has(cacheKey)) {
    return lyricsCache.get(cacheKey)!;
  }

  try {
    const cleanArtist = artist.replace(/ft\..*$/i, '').replace(/feat\..*$/i, '').replace(/ - Topic$/i, '').trim();
    const cleanTitle = title.replace(/\(.*\)/g, '').replace(/\[.*\]/g, '').replace(/official|music|video|audio|lyrics/gi, '').trim();

    const params = new URLSearchParams({
      artist_name: cleanArtist,
      track_name: cleanTitle,
    });

    let res;
    // Retry with exponential backoff
    for (let i = 0; i < 3; i++) {
      try {
        res = await fetch(`https://lrclib.net/api/get?${params}`);
        if (res.ok) break;
        if (res.status === 404) break; // No lyrics available, don't retry
      } catch (err) {
        if (i === 2) throw err;
        await new Promise(r => setTimeout(r, 1000 * (i + 1)));
      }
    }

    if (!res || !res.ok) {
      // Fallback to search endpoint
      const searchRes = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(cleanArtist + " " + cleanTitle)}`);
      if (!searchRes.ok) {
        lyricsCache.set(cacheKey, []);
        return [];
      }
      const searchData = await searchRes.json();
      if (!searchData || searchData.length === 0) {
        lyricsCache.set(cacheKey, []);
        return [];
      }

      // Prefer entries with synced lyrics
      const withSync = searchData.find((d: any) => d.syncedLyrics);
      const best = withSync || searchData[0];
      const parsed = parseLrc(best.syncedLyrics || best.plainLyrics || "");
      lyricsCache.set(cacheKey, parsed);
      return parsed;
    }

    const data = await res.json();
    if (!data.syncedLyrics && !data.plainLyrics) {
      lyricsCache.set(cacheKey, []);
      return [];
    }

    const parsed = parseLrc(data.syncedLyrics || data.plainLyrics);
    lyricsCache.set(cacheKey, parsed);
    return parsed;
  } catch (error) {
    console.warn("Failed to fetch lyrics:", error);
    lyricsCache.set(cacheKey, []);
    return [];
  }
}

function parseLrc(lrc: string): LyricLine[] {
  if (!lrc) return [];
  const lines = lrc.split("\n");
  const parsed: LyricLine[] = [];

  for (const line of lines) {
    const match = line.match(/^\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/);
    if (match) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      let msStr = match[3];
      if (msStr.length === 2) msStr += "0";
      const ms = parseInt(msStr, 10);

      const timeMs = minutes * 60000 + seconds * 1000 + ms;
      const text = match[4].trim();
      parsed.push({ timeMs, text });
    } else {
      if (line.trim()) {
        parsed.push({ timeMs: 0, text: line.trim() });
      }
    }
  }

  return parsed;
}

// Clear cache for a specific track or all
export function clearLyricsCache(artist?: string, title?: string) {
  if (artist && title) {
    lyricsCache.delete(`${artist.toLowerCase()}-${title.toLowerCase()}`);
  } else {
    lyricsCache.clear();
  }
}
