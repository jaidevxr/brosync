import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, LogOut, Settings, Sparkles, Music2, Clock, TrendingUp } from "lucide-react";
import { useState, useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [{ title: "BROSYNC — Profile" }],
  }),
  component: ProfilePage,
});

type ListeningStats = {
  totalTracks: number;
  totalMinutes: number;
  topArtists: { name: string; count: number }[];
};

function ProfilePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const name = user?.user_metadata?.full_name ?? "Guest listener";
  const email = user?.email;
  const [stats, setStats] = useState<ListeningStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    if (!user) return;

    const loadStats = async () => {
      setLoadingStats(true);
      try {
        const { data, error } = await supabase
          .from('listening_history')
          .select('*')
          .eq('user_id', user.id) as { data: any[] | null, error: any };

        if (error || !data) {
          setStats(null);
          return;
        }

        const totalTracks = data.length;
        const totalMinutes = Math.round(
          data.reduce((acc: number, d: any) => acc + (d.duration || 0), 0) / 60
        );

        // Count artist occurrences
        const artistCounts: Record<string, number> = {};
        for (const d of data) {
          const artist = d.artist || "Unknown";
          artistCounts[artist] = (artistCounts[artist] || 0) + 1;
        }
        const topArtists = Object.entries(artistCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([name, count]) => ({ name, count }));

        setStats({ totalTracks, totalMinutes, topArtists });
      } catch (e) {
        console.error("Failed to load stats", e);
      } finally {
        setLoadingStats(false);
      }
    };

    loadStats();
  }, [user]);

  return (
    <AppShell>
      <header className="sticky top-0 z-20 glass-top px-5 pt-6 pb-3 flex items-center justify-between">
        <h1 className="text-2xl font-bold font-display">Profile</h1>
        <button
          onClick={() => navigate({ to: "/settings" })}
          className="h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile"
        >
          <Settings className="h-4 w-4" />
        </button>
      </header>

      <div className="px-5 mt-3 space-y-7 animate-page-enter">
        {/* Identity */}
        <section className="flex items-center gap-4">
          <div className="h-20 w-20 rounded-full bg-orange-grad shadow-knob flex items-center justify-center text-2xl font-bold font-display text-primary-foreground">
            {name[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold font-display truncate">{name}</h2>
            <p className="text-xs text-muted-foreground truncate">
              {email ?? "Sign in to sync across devices"}
            </p>
            {!user && (
              <Link
                to="/login"
                className="inline-flex items-center mt-2 h-8 px-3 rounded-full bg-foreground text-background text-xs font-semibold tactile shadow-neu"
              >
                Sign in with Google
              </Link>
            )}
          </div>
        </section>

        {/* Stats */}
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Listening Stats
          </h3>
          {!user ? (
            <div className="rounded-2xl glass shadow-neu p-6 text-center">
              <p className="text-sm text-muted-foreground">Sign in to track your listening stats.</p>
            </div>
          ) : stats === null || stats.totalTracks === 0 ? (
            <div className="rounded-2xl glass shadow-neu p-6 text-center">
              <Music2 className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Start listening to music to generate your stats.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl glass shadow-neu p-4 text-center">
                  <Music2 className="h-5 w-5 mx-auto mb-1 text-led-orange" />
                  <p className="text-2xl font-bold font-display">{stats.totalTracks}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Tracks played</p>
                </div>
                <div className="rounded-2xl glass shadow-neu p-4 text-center">
                  <Clock className="h-5 w-5 mx-auto mb-1 text-led-green" />
                  <p className="text-2xl font-bold font-display">{stats.totalMinutes}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Minutes</p>
                </div>
              </div>
              {stats.topArtists.length > 0 && (
                <div className="rounded-2xl glass shadow-neu p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <TrendingUp className="h-4 w-4 text-led-orange" />
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Top Artists</p>
                  </div>
                  {stats.topArtists.map((a, i) => (
                    <div key={a.name} className="flex items-center gap-3 py-1.5">
                      <span className="text-xs font-mono text-muted-foreground w-4">{i + 1}</span>
                      <span className="text-sm font-semibold flex-1 truncate">{a.name}</span>
                      <span className="text-xs text-muted-foreground">{a.count} plays</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Import — navigates to settings */}
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Connected services
          </h3>
          <div className="space-y-2">
            <ImportRow
              label="Spotify"
              desc="Import playlists & liked songs"
              onClick={() => navigate({ to: "/settings" })}
            />
            <ImportRow
              label="YouTube Music"
              desc="Import playlists & subscriptions"
              onClick={() => navigate({ to: "/settings" })}
            />
            <ImportRow label="Apple Music" desc="Coming soon" disabled />
          </div>
        </section>

        {/* Badges */}
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Vinyl collection
          </h3>
          <div className="rounded-2xl glass shadow-neu p-6 text-center">
            <p className="text-sm text-muted-foreground">You haven't earned any vinyls yet. Keep listening!</p>
          </div>
        </section>

        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Friends
          </h3>
          <div className="text-center py-6">
            <p className="text-sm text-muted-foreground">Invite friends to listen together in rooms!</p>
          </div>
        </section>

        {user && (
          <button
            onClick={signOut}
            className="w-full h-12 rounded-2xl bg-surface-2 border border-border text-sm font-semibold flex items-center justify-center gap-2 tactile text-muted-foreground"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        )}

        <div className="h-28" />
      </div>
    </AppShell>
  );
}

function ImportRow({
  label,
  desc,
  disabled,
  onClick,
}: {
  label: string;
  desc: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="w-full flex items-center gap-3 p-3 rounded-2xl glass shadow-neu tactile text-left disabled:opacity-50"
    >
      <div className="h-10 w-10 rounded-xl bg-metal shadow-knob flex items-center justify-center">
        <Sparkles className="h-4 w-4 text-led-orange" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted-foreground truncate">{desc}</p>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </button>
  );
}
