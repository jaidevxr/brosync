import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Mic, Search as SearchIcon, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { usePlayer } from "@/components/player/PlayerProvider";
import { searchMusic, type MusicTrack } from "@/lib/music-engine";
import { fmt } from "@/lib/utils";

const genres = [
  { name: "Lo-Fi", color: "oklch(0.4 0.14 280)" },
  { name: "City Pop", color: "oklch(0.5 0.16 320)" },
  { name: "Synthwave", color: "oklch(0.45 0.18 30)" },
  { name: "Jazz", color: "oklch(0.45 0.14 80)" },
  { name: "Indie", color: "oklch(0.42 0.15 200)" },
  { name: "Ambient", color: "oklch(0.4 0.1 180)" },
  { name: "Hip-Hop", color: "oklch(0.45 0.17 15)" },
  { name: "Bollywood", color: "oklch(0.5 0.16 50)" },
];

export const Route = createFileRoute("/search")(({
  head: () => ({
    meta: [
      { title: "BROSYNC — Search" },
      { name: "description", content: "Search music, rooms, and friends." },
    ],
  }),
  component: SearchPage,
}));

function SearchPage() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const { setQueueAndPlay } = usePlayer();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        setRecentSearches(JSON.parse(localStorage.getItem("brosync_search_history") || "[]"));
      } catch {}
    }
  }, []);

  const saveSearch = (query: string) => {
    if (!query.trim()) return;
    const lower = query.toLowerCase();
    setRecentSearches(prev => {
      const filtered = prev.filter(q => q.toLowerCase() !== lower);
      const newHistory = [query, ...filtered].slice(0, 10);
      if (typeof window !== "undefined") {
        localStorage.setItem("brosync_search_history", JSON.stringify(newHistory));
      }
      return newHistory;
    });
  };

  const removeHistory = (e: React.MouseEvent, query: string) => {
    e.stopPropagation();
    setRecentSearches(prev => {
      const newHistory = prev.filter(q => q !== query);
      if (typeof window !== "undefined") {
        localStorage.setItem("brosync_search_history", JSON.stringify(newHistory));
      }
      return newHistory;
    });
  };

  // Debounced live search
  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await searchMusic(q);
        setResults(data);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [q]);

  /** Play a track and load the entire search results list as the queue */
  const handlePlay = useCallback((index: number) => {
    saveSearch(q);
    const mapped = results.map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      album: "",
      duration: t.duration,
      art: t.thumbnail || `linear-gradient(135deg, oklch(0.4 0.14 200), oklch(0.1 0 0))`,
      color: `oklch(0.5 0.15 ${Math.floor(Math.random() * 360)})`,
      audioUrl: t.audioUrl,
      videoId: t.videoId,
    }));
    setQueueAndPlay(mapped, index);
  }, [results, setQueueAndPlay, q]);

  const handleGenreSearch = (genre: string) => {
    setQ(`${genre} music`);
  };

  return (
    <AppShell>
      <header className="sticky top-0 z-20 glass-top px-5 pt-6 pb-3">
        <h1 className="text-2xl font-bold font-display mb-3">Search</h1>
        <div className="relative">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search any song, artist, or album..."
            className="w-full h-12 pl-11 pr-12 rounded-2xl bg-surface-2 border border-border text-sm font-medium placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-neu-press"
          />
          {q ? (
            <button
              onClick={() => setQ("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full flex items-center justify-center tactile"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button className="absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-orange-grad flex items-center justify-center tactile shadow-knob">
              <Mic className="h-4 w-4 text-primary-foreground" />
            </button>
          )}
        </div>
      </header>

      <div className="px-5 mt-2 animate-page-enter">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : q ? (
          <div className="space-y-2 mt-2">
            {results.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">
                No results for "{q}" - try checking your spelling
              </p>
            ) : (
              results.map((t, idx) => (
                <button
                  key={t.id}
                  onClick={() => handlePlay(idx)}
                  className="w-full flex items-center gap-3 p-2 pr-3 rounded-2xl glass shadow-neu tactile text-left"
                >
                  <div className="h-12 w-12 rounded-xl flex-shrink-0 shadow-neu overflow-hidden bg-surface-2">
                    {t.thumbnail ? (
                      <img src={t.thumbnail} alt={t.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xl">🎵</div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{t.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {t.artist} · {fmt(t.duration)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        ) : (
          <>
            {recentSearches.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    Recent Searches
                  </h2>
                  <button 
                    onClick={() => {
                      setRecentSearches([]);
                      if (typeof window !== "undefined") localStorage.removeItem("brosync_search_history");
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground tactile"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentSearches.map(search => (
                    <button
                      key={search}
                      onClick={() => setQ(search)}
                      className="bg-surface-2 border border-border px-3 py-1.5 rounded-full flex items-center gap-2 tactile hover:bg-surface-3 transition-colors"
                    >
                      <span className="text-xs font-medium">{search}</span>
                      <X 
                        className="h-3 w-3 text-muted-foreground hover:text-foreground" 
                        onClick={(e) => removeHistory(e, search)}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Browse all
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {genres.map((g, i) => (
                <button
                  key={g.name}
                  onClick={() => handleGenreSearch(g.name)}
                  className="aspect-[5/3] rounded-2xl relative overflow-hidden shadow-card-premium tactile animate-float-up text-left p-3"
                  style={{
                    background: `linear-gradient(135deg, ${g.color}, oklch(0.08 0 0))`,
                    animationDelay: `${i * 30}ms`,
                  }}
                >
                  <p className="text-base font-bold font-display">{g.name}</p>
                  <div
                    className="absolute -right-3 -bottom-3 h-16 w-16 rounded-xl rotate-12 shadow-knob"
                    style={{ background: `linear-gradient(135deg, ${g.color}, oklch(0.1 0 0))` }}
                  />
                </button>
              ))}
            </div>
          </>
        )}
        <div className="h-24" />
      </div>
    </AppShell>
  );
}
