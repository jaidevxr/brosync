import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Link2, Music2, Loader2, Disc3, Youtube } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useTheme } from "@/components/ThemeProvider";
import { importPlaylist, savePlaylistToSupabase, detectSource } from "@/lib/playlist-importer";
import { toast } from "sonner";
import { useAuth } from "@/components/AuthProvider";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [{ title: "BROSYNC — Settings" }],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();

  const handleImport = async () => {
    if (!user) {
      toast.error("You must be logged in to import playlists.");
      return;
    }
    
    if (!url.trim()) return;
    const { source, id } = detectSource(url);
    if (!id) {
      toast.error("Could not parse that URL. Paste a Spotify or YouTube Music playlist link.");
      return;
    }

    setLoading(true);
    try {
      const playlist = await importPlaylist(url);
      await savePlaylistToSupabase(playlist, user.id);
      setUrl("");
      toast.success(`Imported "${playlist.name}" to your Library!`);
    } catch (err: any) {
      if (err?.code === '42P01' || err?.code === 'PGRST116' || err?.message?.includes('relation')) {
        toast.error("Database not initialized yet. Please run the migration script first.");
      } else {
        toast.error(err.message || "Failed to import playlist.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="px-5 pt-6 pb-24 animate-page-enter">
        <h1 className="text-2xl font-bold font-display mb-6">Settings</h1>
        
        {/* Appearance Settings */}
        <div className="mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Appearance
          </h2>
          <div className="bg-surface-2 p-1.5 rounded-2xl border border-border flex items-center shadow-neu-press">
            {(["light", "dark", "system"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTheme(t)}
                className={`flex-1 h-10 rounded-xl text-sm font-semibold capitalize tactile transition-all ${
                  theme === t ? "bg-foreground text-background shadow-knob" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
          Import Music
        </h2>
        <p className="text-xs text-muted-foreground mb-4">
          Paste any Spotify or YouTube Music playlist link. We'll import all the tracks for you — no accounts or premium needed.
        </p>

        {/* Import Box */}
        <div className="bg-surface-2 p-5 rounded-2xl border border-border shadow-neu-press mb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-10 w-10 rounded-full bg-[#1DB954]/20 flex items-center justify-center">
              <Disc3 className="h-5 w-5 text-[#1DB954]" />
            </div>
            <div className="h-10 w-10 rounded-full bg-red-500/20 flex items-center justify-center">
              <Youtube className="h-5 w-5 text-red-400" />
            </div>
            <p className="text-xs text-muted-foreground font-mono uppercase tracking-wider">Supports both</p>
          </div>

          <div className="relative">
            <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleImport()}
              placeholder="https://open.spotify.com/playlist/... or YouTube link"
              className="w-full h-12 pl-10 pr-4 rounded-xl bg-background border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-neu-press"
            />
          </div>

          <button
            onClick={handleImport}
            disabled={loading || !url.trim()}
            className="w-full mt-3 h-12 rounded-xl bg-orange-grad font-bold text-sm shadow-knob tactile disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importing tracks...
              </>
            ) : (
              <>
                <Music2 className="h-4 w-4" />
                Import Playlist
              </>
            )}
          </button>
        </div>
      </div>
    </AppShell>
  );
}
