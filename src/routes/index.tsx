import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bell, Loader2, RefreshCw, Settings2, X } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { AppShell } from "@/components/AppShell";
import { usePlayer } from "@/components/player/PlayerProvider";
import { useAuth } from "@/components/AuthProvider";
import {
  getTrending,
  getNewReleases,
  searchMusic,
  prefetchStreams,
  warmUpInstances,
  type MusicTrack,
} from "@/lib/music-engine";
import {
  getQuickPicks,
  getListenAgain,
  getSimilarTo,
  getMixedForYou,
  getForgottenFavorites,
  getMoodMix,
  recordPlay,
  MOODS,
  type HistoryEntry,
} from "@/lib/recommendation-engine";
import { fmt } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BROSYNC — Home" },
      { name: "description", content: "Your personalized music experience with quick picks, trending tracks, and mood mixes." },
    ],
  }),
  component: Home,
});

// ── Types ──────────────────────────────────────────────
type SectionData = {
  quickPicks: MusicTrack[];
  listenAgain: HistoryEntry[];
  trending: MusicTrack[];
  similarTo: { artist: string; tracks: MusicTrack[] };
  mixedForYou: MusicTrack[];
  newReleases: MusicTrack[];
  forgottenFavs: HistoryEntry[];
};

type SectionLoading = Record<keyof SectionData, boolean>;

function Home() {
  const { setQueueAndPlay } = usePlayer();
  const { user } = useAuth();
  const navigate = useNavigate();
  const name = user?.user_metadata?.full_name?.split(" ")[0] ?? "Friend";

  const [data, setData] = useState<SectionData>({
    quickPicks: [],
    listenAgain: [],
    trending: [],
    similarTo: { artist: "", tracks: [] },
    mixedForYou: [],
    newReleases: [],
    forgottenFavs: [],
  });

  const [loading, setLoading] = useState<SectionLoading>({
    quickPicks: true,
    listenAgain: false,
    trending: true,
    similarTo: true,
    mixedForYou: true,
    newReleases: true,
    forgottenFavs: false,
  });

  const [activeMood, setActiveMood] = useState<string | null>(null);
  const [moodTracks, setMoodTracks] = useState<MusicTrack[]>([]);
  const [moodLoading, setMoodLoading] = useState(false);

  // ── Load all sections independently ──────────────────
  const loadHome = useCallback(async () => {
    if (typeof window !== "undefined") {
      const onboarded = localStorage.getItem("brosync_onboarding_complete");
      if (!onboarded) {
        navigate({ to: "/onboarding", replace: true });
        return;
      }
    }

    // Warm up instances on first load
    warmUpInstances();

    // Listen Again + Forgotten Favs are instant (localStorage)
    setData(d => ({
      ...d,
      listenAgain: getListenAgain(15),
      forgottenFavs: getForgottenFavorites(),
    }));

    // Load each section independently — no blocking
    const load = async <K extends keyof SectionData>(
      key: K,
      fetcher: () => Promise<SectionData[K]>
    ) => {
      setLoading(l => ({ ...l, [key]: true }));
      try {
        const result = await fetcher();
        setData(d => ({ ...d, [key]: result }));
      } catch (e) {
        console.warn(`Failed to load ${key}:`, e);
      } finally {
        setLoading(l => ({ ...l, [key]: false }));
      }
    };

    // Fire all fetches in parallel
    load("quickPicks", getQuickPicks);
    load("trending", () => getTrending("IN"));
    load("similarTo", getSimilarTo);
    load("mixedForYou", getMixedForYou);
    load("newReleases", () => getNewReleases("in"));
  }, [navigate]);

  useEffect(() => {
    loadHome();
  }, [loadHome]);

  // Pre-fetch streams when trending loads
  useEffect(() => {
    if (data.trending.length > 0) prefetchStreams(data.trending.slice(0, 3));
  }, [data.trending]);

  useEffect(() => {
    if (data.quickPicks.length > 0) prefetchStreams(data.quickPicks.slice(0, 3));
  }, [data.quickPicks]);

  // ── Mood filter ──────────────────────────────────────
  const handleMood = async (moodId: string) => {
    if (activeMood === moodId) {
      setActiveMood(null);
      setMoodTracks([]);
      return;
    }
    setActiveMood(moodId);
    setMoodLoading(true);
    try {
      const tracks = await getMoodMix(moodId);
      setMoodTracks(tracks);
    } catch {
      setMoodTracks([]);
    }
    setMoodLoading(false);
  };

  // ── Play helpers ─────────────────────────────────────
  const playList = (tracks: MusicTrack[], startIndex: number) => {
    const mapped = tracks.map((t) => ({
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
    setQueueAndPlay(mapped, startIndex);
  };

  const playHistory = (entries: HistoryEntry[], startIndex: number) => {
    const mapped = entries.map((t) => ({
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
    setQueueAndPlay(mapped, startIndex);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <AppShell>
      {/* Header */}
      <header className="sticky top-0 z-20 glass-top px-5 pt-6 pb-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-[0.18em] font-medium">
              {getGreeting()}
            </p>
            <h1 className="text-2xl font-bold font-display mt-0.5">Hey, {name}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadHome}
              className="h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button className="h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile">
              <Bell className="h-4 w-4" />
            </button>
            <Link
              to="/settings"
              className="h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile"
            >
              <Settings2 className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <div className="px-5 space-y-7 mt-2">
        {/* ═══ MOOD CHIPS ═══ */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-5 px-5 pb-1">
          {MOODS.map((mood) => (
            <button
              key={mood.id}
              onClick={() => handleMood(mood.id)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold tracking-wide tactile transition-all ${
                activeMood === mood.id
                  ? "bg-orange-grad text-background shadow-knob scale-[0.97]"
                  : "glass shadow-neu hover:bg-surface-2"
              }`}
            >
              {mood.emoji} {mood.label}
            </button>
          ))}
        </div>

        {/* ═══ MOOD FILTERED VIEW ═══ */}
        {activeMood && (
          <section className="animate-page-enter">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold font-display">
                {MOODS.find(m => m.id === activeMood)?.emoji}{" "}
                {MOODS.find(m => m.id === activeMood)?.label} Mix
              </h2>
              <button
                onClick={() => { setActiveMood(null); setMoodTracks([]); }}
                className="h-7 w-7 rounded-full bg-surface-2 flex items-center justify-center tactile"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {moodLoading ? (
              <SkeletonGrid count={6} />
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {moodTracks.map((t, idx) => (
                  <TrackCard key={t.id} track={t} onClick={() => playList(moodTracks, idx)} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* ═══ MAIN SECTIONS (hidden when mood is active) ═══ */}
        {!activeMood && (
          <>
            {/* ── Quick Picks ── */}
            <Section title="Quick Picks" hint="Based on your taste">
              {loading.quickPicks ? (
                <SkeletonRow count={4} />
              ) : data.quickPicks.length > 0 ? (
                <Row>
                  {data.quickPicks.map((t, idx) => (
                    <HScrollCard key={t.id} track={t} onClick={() => playList(data.quickPicks, idx)} />
                  ))}
                </Row>
              ) : null}
            </Section>

            {/* ── Listen Again ── */}
            {data.listenAgain.length > 0 && (
              <Section title="Listen Again" hint="Jump back in">
                <div className="grid grid-cols-2 gap-2">
                  {data.listenAgain.slice(0, 6).map((t, idx) => (
                    <button
                      key={`${t.id}-${idx}`}
                      onClick={() => playHistory(data.listenAgain, idx)}
                      className="flex items-center gap-2.5 p-2 rounded-xl glass shadow-neu tactile text-left animate-float-up"
                      style={{ animationDelay: `${idx * 40}ms` }}
                    >
                      <div className="h-11 w-11 rounded-lg flex-shrink-0 overflow-hidden bg-surface-2">
                        {t.thumbnail ? (
                          <img src={t.thumbnail} alt={t.title} className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-lg">🎵</div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{t.title}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{t.artist}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </Section>
            )}

            {/* ── Trending Now ── */}
            <Section title="Trending Now" hint="What's hot">
              {loading.trending ? (
                <SkeletonRow count={4} />
              ) : data.trending.length > 0 ? (
                <Row>
                  {data.trending.slice(0, 10).map((t, idx) => (
                    <HScrollCard key={t.id} track={t} onClick={() => playList(data.trending, idx)} />
                  ))}
                </Row>
              ) : null}
            </Section>

            {/* ── Similar to [Artist] ── */}
            {(loading.similarTo || data.similarTo.tracks.length > 0) && (
              <Section
                title={`Similar to ${data.similarTo.artist || '...'}`}
                hint="You might like"
              >
                {loading.similarTo ? (
                  <SkeletonRow count={4} />
                ) : (
                  <Row>
                    {data.similarTo.tracks.map((t, idx) => (
                      <HScrollCard key={t.id} track={t} onClick={() => playList(data.similarTo.tracks, idx)} />
                    ))}
                  </Row>
                )}
              </Section>
            )}

            {/* ── Live Rooms ── */}
            <Section title="Live Rooms" hint="Vibing right now">
              <Row>
                <Link
                  to="/rooms"
                  className="w-64 shrink-0 rounded-2xl glass shadow-card-premium overflow-hidden tactile block"
                >
                  <div
                    className="h-28 relative"
                    style={{ background: `linear-gradient(135deg, oklch(0.5 0.18 30), oklch(0.12 0.005 80))` }}
                  >
                    <div className="absolute -right-10 -top-10 w-40 h-40 bg-led-orange/20 rounded-full blur-3xl mix-blend-screen" />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-1 rounded-full bg-background/60 backdrop-blur-md border border-border">
                      <span className="h-1.5 w-1.5 rounded-full bg-led-green animate-led" />
                      <span className="text-[10px] font-mono uppercase tracking-wider">Live Sync</span>
                    </div>
                  </div>
                  <div className="p-3">
                    <p className="text-sm font-semibold font-display">Create or Join a Room</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Listen together with friends in real-time
                    </p>
                  </div>
                </Link>
              </Row>
            </Section>

            {/* ── Mixed for You ── */}
            <Section title="Mixed for You" hint="Genre blend">
              {loading.mixedForYou ? (
                <SkeletonGrid count={4} />
              ) : data.mixedForYou.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {data.mixedForYou.map((t, idx) => (
                    <TrackCard key={t.id} track={t} onClick={() => playList(data.mixedForYou, idx)} />
                  ))}
                </div>
              ) : null}
            </Section>

            {/* ── New Releases ── */}
            {(loading.newReleases || data.newReleases.length > 0) && (
              <Section title="New Releases" hint="Fresh drops">
                {loading.newReleases ? (
                  <SkeletonRow count={4} />
                ) : (
                  <Row>
                    {data.newReleases.map((t, idx) => (
                      <HScrollCard key={t.id} track={t} onClick={() => playList(data.newReleases, idx)} />
                    ))}
                  </Row>
                )}
              </Section>
            )}

            {/* ── Forgotten Favorites ── */}
            {data.forgottenFavs.length > 0 && (
              <Section title="Forgotten Favorites" hint="Rediscover">
                <div className="space-y-2">
                  {data.forgottenFavs.slice(0, 5).map((t, idx) => (
                    <button
                      key={t.id}
                      onClick={() => playHistory(data.forgottenFavs, idx)}
                      className="w-full flex items-center gap-3 p-2 rounded-xl glass shadow-neu tactile text-left animate-float-up"
                      style={{ animationDelay: `${idx * 50}ms` }}
                    >
                      <div className="h-11 w-11 rounded-lg flex-shrink-0 overflow-hidden bg-surface-2">
                        {t.thumbnail ? (
                          <img src={t.thumbnail} alt={t.title} className="w-full h-full object-cover" loading="lazy" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-lg">💿</div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{t.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{t.artist}</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-mono">{t.playCount}×</span>
                    </button>
                  ))}
                </div>
              </Section>
            )}
          </>
        )}

        <div className="h-24" />
      </div>
    </AppShell>
  );
}

// ══════════════════════════════════════════════════════
// REUSABLE COMPONENTS
// ══════════════════════════════════════════════════════

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-lg font-bold font-display">{title}</h2>
        {hint && (
          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">{hint}</span>
        )}
      </div>
      {children}
    </section>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3 overflow-x-auto scrollbar-hide -mx-5 px-5 pb-2">{children}</div>
  );
}

// Horizontal scroll card (for trending, quick picks, etc.)
function HScrollCard({ track, onClick }: { track: MusicTrack; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-36 shrink-0 text-left group">
      <div className="aspect-square rounded-2xl shadow-card-premium overflow-hidden relative noise tactile bg-surface-2">
        {track.thumbnail ? (
          <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full bg-vinyl" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-led-orange animate-led" />
          <span className="text-[10px] font-mono uppercase tracking-widest text-foreground/80">
            {fmt(track.duration)}
          </span>
        </div>
      </div>
      <div className="mt-2">
        <p className="text-sm font-semibold truncate">{track.title}</p>
        <p className="text-xs text-muted-foreground truncate">{track.artist}</p>
      </div>
    </button>
  );
}

// Grid card (for mixed for you, mood mix)
function TrackCard({ track, onClick }: { track: MusicTrack; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 p-2 rounded-2xl glass shadow-neu tactile text-left"
    >
      <div className="h-12 w-12 rounded-xl flex-shrink-0 shadow-neu overflow-hidden bg-surface-2">
        {track.thumbnail ? (
          <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xl">🎵</div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">{track.title}</p>
        <p className="text-xs text-muted-foreground truncate">{track.artist}</p>
      </div>
    </button>
  );
}

// ── Skeleton Loaders ──────────────────────────────────
function SkeletonRow({ count = 4 }: { count?: number }) {
  return (
    <div className="flex gap-3 overflow-hidden -mx-5 px-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="w-36 shrink-0">
          <div className="aspect-square rounded-2xl animate-skeleton" />
          <div className="mt-2 h-3.5 w-24 rounded animate-skeleton" />
          <div className="mt-1.5 h-3 w-16 rounded animate-skeleton" />
        </div>
      ))}
    </div>
  );
}

function SkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 p-2 rounded-2xl bg-surface/50">
          <div className="h-12 w-12 rounded-xl animate-skeleton" />
          <div className="flex-1">
            <div className="h-3.5 w-20 rounded animate-skeleton" />
            <div className="mt-1.5 h-3 w-14 rounded animate-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}
