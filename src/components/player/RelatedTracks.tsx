import { useEffect, useState, useRef } from "react";
import { searchMusic, type MusicTrack } from "@/lib/music-engine";
import { usePlayer, type Track } from "./PlayerProvider";
import { Loader2 } from "lucide-react";
import { fmt } from "@/lib/utils";

function normalizeForDedup(title: string, artist: string): string {
  // Use just the first 2 words of the title to catch subtle variations like "Song Name (From Movie)" vs "Song Name"
  const cleanTitle = title.toLowerCase().replace(/[\(\[].*?[\)\]]/g, '').trim();
  const shortTitle = cleanTitle.split(/\s+/).slice(0, 2).join(' ');
  
  // Use just the first word of the artist (since sometimes it includes many featured artists)
  const cleanArtist = artist.toLowerCase().split(',')[0].trim();
  const shortArtist = cleanArtist.split(/\s+/)[0];
  
  return `${shortTitle}-${shortArtist}`;
}

export function RelatedTracks({ currentTrack }: { currentTrack: Track }) {
  const [related, setRelated] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const { addToQueue, setTrack, queue } = usePlayer();
  const lastFetched = useRef("");
  const [page, setPage] = useState(0);

  const fetchRelated = async (isLoadMore = false) => {
    if (currentTrack.id === "default" || !currentTrack.artist) return;

    // Extract primary artist (before any commas or ampersands) to ensure the query isn't too long/complex
    const primaryArtist = currentTrack.artist.split(/[,&]/)[0].trim();

    const baseQuery = `${primaryArtist} top hits`;
    if (!isLoadMore && lastFetched.current === baseQuery) return;

    setLoading(true);
    try {
      // Use different query strategies for variety using just the primary artist
      const queries = isLoadMore
        ? [
            `${primaryArtist} songs`,
            `${primaryArtist} hits`,
          ]
        : [
            `${primaryArtist} top hits`, // Better mix of popular songs by the artist
            `${primaryArtist} popular`,
          ];

      const selectedQuery = queries[page % queries.length] || queries[0];

      // iTunes search is instant (~200ms) — no need for slow Piped instances
      const data = await searchMusic(selectedQuery);

      // Build exclusion set from queue + currently playing
      const excludeKeys = new Set<string>();
      excludeKeys.add(normalizeForDedup(currentTrack.title, currentTrack.artist));
      for (const q of queue) {
        excludeKeys.add(normalizeForDedup(q.title, q.artist));
      }

      // Filter out duplicates and already-playing tracks
      const newFiltered = data.filter((t) => {
        const key = normalizeForDedup(t.title, t.artist);
        if (excludeKeys.has(key)) return false;
        excludeKeys.add(key); // Prevent dupes within this batch
        return true;
      });

      setRelated(prev => {
        const merged = isLoadMore ? [...prev, ...newFiltered] : newFiltered;
        // Final dedup pass
        const seen = new Set<string>();
        const unique: MusicTrack[] = [];
        for (const t of merged) {
          const key = normalizeForDedup(t.title, t.artist);
          if (!seen.has(key)) {
            seen.add(key);
            unique.push(t);
          }
        }
        return unique;
      });

      lastFetched.current = baseQuery;
    } catch (e) {
      console.error("Failed to fetch related tracks:", e);
    }
    setLoading(false);
  };

  useEffect(() => {
    setPage(0);
    setRelated([]);
    fetchRelated(false);
  }, [currentTrack.id]);

  const handlePlayRelated = (t: MusicTrack) => {
    const trackToPlay: Track = {
      id: t.id,
      title: t.title,
      artist: t.artist,
      duration: t.duration,
      album: "",
      art: t.thumbnail || `linear-gradient(135deg, oklch(0.4 0.14 200), oklch(0.1 0 0))`,
      color: `oklch(0.5 0.15 ${Math.floor(Math.random() * 360)})`,
      audioUrl: t.audioUrl,
      videoId: t.videoId,
    };

    addToQueue(trackToPlay);
    setTrack(trackToPlay);
  };

  if (currentTrack.id === "default") return null;

  return (
    <div className="px-5 pb-12 pt-4">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
        Up Next · Recommended
      </h3>

      {loading && related.length === 0 ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : related.length === 0 ? (
        <p className="text-xs text-muted-foreground">No related tracks found.</p>
      ) : (
        <div className="space-y-3">
          {related.map((t, i) => (
            <button
              key={`${t.id}-${i}`}
              onClick={() => handlePlayRelated(t)}
              className="w-full flex items-center gap-3 p-2 rounded-xl glass shadow-neu tactile text-left animate-float-up"
              style={{ animationDelay: `${(i % 5) * 50}ms` }}
            >
              <div className="h-12 w-12 rounded-lg overflow-hidden flex-shrink-0 bg-surface-2 shadow-neu">
                {t.thumbnail ? (
                  <img src={t.thumbnail} alt={t.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">🎵</div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{t.title}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {t.artist} · {fmt(t.duration)}
                </p>
              </div>
            </button>
          ))}

          <button
            onClick={() => {
              setPage(p => p + 1);
              fetchRelated(true);
            }}
            disabled={loading}
            className="w-full mt-4 py-3 rounded-full text-xs font-semibold text-muted-foreground bg-surface-2 border border-border/50 tactile shadow-neu"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : "Load More Suggestions"}
          </button>
        </div>
      )}
    </div>
  );
}
