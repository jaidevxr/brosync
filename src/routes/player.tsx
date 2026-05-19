import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import {
  ChevronDown,
  Heart,
  ListMusic,
  Loader2,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Repeat,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { useState, useCallback, useEffect } from "react";
import { usePlayer, type PlayerMode } from "@/components/player/PlayerProvider";
import { MobileFrame } from "@/components/MobileFrame";
import { CassetteLyrics } from "@/components/player/CassetteLyrics";
import { RelatedTracks } from "@/components/player/RelatedTracks";
import { fmt } from "@/lib/utils";
import { toast } from "sonner";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/player")({
  head: () => ({
    meta: [{ title: "BROSYNC — Now Playing" }],
  }),
  component: PlayerPage,
});

const modes: { id: PlayerMode; label: string }[] = [
  { id: "cassette", label: "Cassette" },
  { id: "lyrics", label: "Lyrics" },
  { id: "vinyl", label: "Vinyl" },
  { id: "walkman", label: "Walkman" },
  { id: "metal", label: "Metal" },
  { id: "minimal", label: "Minimal" },
];

function PlayerPage() {
  const p = usePlayer();
  const router = useRouter();
  const { user } = useAuth();
  const [liked, setLiked] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragPos, setDragPos] = useState(0);

  const displayPosition = isDragging ? dragPos : p.position;
  const displayPct = p.duration > 0 ? Math.min(100, (displayPosition / p.duration) * 100) : 0;

  // Share handler – uses native Web Share API on mobile, clipboard fallback on desktop
  const handleShare = useCallback(async () => {
    const shareData = {
      title: p.track.title,
      text: `🎵 Listening to "${p.track.title}" by ${p.track.artist} on BROSYNC`,
      url: window.location.origin,
    };
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareData.text);
        toast.success("Song info copied to clipboard!");
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        toast.error("Share failed");
      }
    }
  }, [p.track]);

  // Favorite toggle
  const handleLike = useCallback(async () => {
    const next = !liked;
    setLiked(next);
    
    if (user) {
      if (next) {
        const { error } = await supabase.from('liked_songs').insert({
          user_id: user.id,
          track_id: p.track.id,
          title: p.track.title,
          artist: p.track.artist,
          thumbnail: p.track.art,
          duration: p.track.duration
        } as any);
        if (error) console.error("Error adding to liked songs:", error);
      } else {
        const { error } = await supabase.from('liked_songs').delete()
          .eq('user_id', user.id).eq('track_id', p.track.id);
        if (error) console.error("Error removing from liked songs:", error);
      }
    } else if (typeof window !== "undefined") {
      try {
        const stored = JSON.parse(localStorage.getItem("brosync_favorites") || "[]");
        if (next) {
          if (!stored.find((s: any) => s.id === p.track.id)) {
            stored.push({ id: p.track.id, title: p.track.title, artist: p.track.artist, art: p.track.art });
          }
        } else {
          const idx = stored.findIndex((s: any) => s.id === p.track.id);
          if (idx !== -1) stored.splice(idx, 1);
        }
        localStorage.setItem("brosync_favorites", JSON.stringify(stored));
      } catch { /* ignore */ }
    }
    toast.success(next ? "Added to favorites ❤️" : "Removed from favorites");
  }, [liked, p.track, user]);

  // Check if current track is liked on track change
  useEffect(() => {
    if (user) {
      supabase.from('liked_songs').select('track_id').eq('user_id', user.id).eq('track_id', p.track.id).single().then(({ data }) => {
        setLiked(!!data);
      });
    } else if (typeof window !== "undefined") {
      try {
        const stored = JSON.parse(localStorage.getItem("brosync_favorites") || "[]");
        setLiked(stored.some((s: any) => s.id === p.track.id));
      } catch { /* ignore */ }
    }
  }, [p.track.id, user]);

  return (
    <MobileFrame>
      <div
        className="absolute inset-0 -z-10"
        style={{ background: `radial-gradient(circle at 50% 20%, ${p.track.color}, var(--color-background) 65%)` }}
      />
      <div className="absolute inset-0 -z-10 noise" />

      {/* Top bar */}
      <header className="px-5 pt-6 pb-2 flex items-center justify-between">
        <button
          onClick={() => router.history.back()}
          className="h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
        <div className="text-center">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
            Playing from
          </p>
          <p className="text-xs font-semibold">Queue · {p.queue.length} tracks</p>
        </div>
        <button className="h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile">
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </header>

      {/* Mode switcher */}
      <div className="px-5 mt-3">
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide -mx-5 px-5 pb-1">
          {modes.map((m) => {
            const active = p.mode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => p.setMode(m.id as PlayerMode)}
                className={`px-3 h-7 rounded-full text-[11px] font-mono uppercase tracking-wider whitespace-nowrap tactile transition-colors ${
                  active
                    ? "bg-foreground text-background shadow-neu"
                    : "bg-surface-2 text-muted-foreground border border-border"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hardware visual */}
      <div className="flex-1 flex items-center justify-center px-5 py-4">
        {p.mode === "lyrics" && <CassetteLyrics artist={p.track.artist} title={p.track.title} color={p.track.color || "#ff5500"} position={p.position} spinning={p.isPlaying} />}
        {p.mode === "cassette" && <CassetteVisual color={p.track.color || "#ff5500"} spinning={p.isPlaying} />}
        {p.mode === "vinyl" && <VinylVisual color={p.track.color || "#ff5500"} spinning={p.isPlaying} />}
        {p.mode === "walkman" && <WalkmanVisual color={p.track.color || "#ff5500"} spinning={p.isPlaying} />}
        {p.mode === "metal" && <MetalVisual color={p.track.color || "#ff5500"} spinning={p.isPlaying} />}
        {p.mode === "minimal" && <MinimalVisual art={p.track.art || ""} spinning={p.isPlaying} />}
      </div>

      {/* Track info */}
      <div className="px-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold font-display truncate">{p.track.title}</h2>
            <p className="text-sm text-muted-foreground truncate mt-0.5">{p.track.artist}</p>
          </div>
          <button
            onClick={handleLike}
            className={`h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile transition-colors ${liked ? "text-red-500" : ""}`}
          >
            <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
          </button>
        </div>

        {/* Progress */}
        <div className="mt-5 relative h-6 flex items-center group touch-none"
             onPointerDown={(e) => {
               if (p.duration <= 0) return;
               const rect = e.currentTarget.getBoundingClientRect();
               const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
               const seekTo = (x / rect.width) * p.duration;
               setIsDragging(true);
               setDragPos(seekTo);
             }}
             onPointerMove={(e) => {
               if (!isDragging || p.duration <= 0) return;
               const rect = e.currentTarget.getBoundingClientRect();
               const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
               const seekTo = (x / rect.width) * p.duration;
               setDragPos(seekTo);
             }}
             onPointerUp={() => {
               if (isDragging) {
                 p.seek(dragPos);
                 setIsDragging(false);
               }
             }}
             onPointerLeave={() => {
               if (isDragging) {
                 p.seek(dragPos);
                 setIsDragging(false);
               }
             }}
        >
          <div className="w-full relative h-1.5 rounded-full bg-foreground/10 overflow-hidden shadow-neu-press pointer-events-none">
            <div
              className="absolute inset-y-0 left-0 bg-orange-grad rounded-full"
              style={{ width: `${displayPct}%`, transition: isDragging ? "none" : "width 0.1s linear" }}
            />
          </div>
          <div
            className="absolute top-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full bg-foreground shadow-knob pointer-events-none"
            style={{ left: `calc(${displayPct}% - 7px)`, transition: isDragging ? "none" : "left 0.1s linear" }}
          />
        </div>
        <div className="flex justify-between mt-1">
          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">{fmt(displayPosition)}</span>
          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
            -{fmt(Math.max(0, p.duration - displayPosition))}
          </span>
        </div>

        {/* Transport */}
        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={() => p.setShuffle(!p.shuffle)}
            className={`h-10 w-10 rounded-full flex items-center justify-center tactile ${p.shuffle ? "text-led-orange" : "text-muted-foreground"}`}
          >
            <Shuffle className="h-4 w-4" />
          </button>
          <button onClick={p.prev} className="h-12 w-12 rounded-full glass shadow-neu flex items-center justify-center tactile">
            <SkipBack className="h-5 w-5 fill-current" />
          </button>
          <button
            onClick={p.toggle}
            disabled={p.loading}
            className="h-16 w-16 rounded-full bg-foreground text-background flex items-center justify-center tactile shadow-knob disabled:opacity-60 transition-opacity"
            aria-label={p.isPlaying ? "Pause" : "Play"}
          >
            {p.loading ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : p.isPlaying ? (
              <Pause className="h-6 w-6 fill-current" />
            ) : (
              <Play className="h-6 w-6 fill-current ml-1" />
            )}
          </button>
          <button onClick={p.next} className="h-12 w-12 rounded-full glass shadow-neu flex items-center justify-center tactile">
            <SkipForward className="h-5 w-5 fill-current" />
          </button>
          <button
            onClick={() => p.setRepeat(!p.repeat)}
            className={`h-10 w-10 rounded-full flex items-center justify-center tactile ${p.repeat ? "text-led-orange" : "text-muted-foreground"}`}
          >
            <Repeat className="h-4 w-4" />
          </button>
        </div>

        {/* Footer actions */}
        <div className="mt-5 mb-6 flex items-center justify-between text-muted-foreground">
          <button onClick={handleShare} className="flex items-center gap-1.5 text-xs font-medium tactile">
            <Share2 className="h-4 w-4" />
            Share
          </button>
          <Link to="/rooms" className="flex items-center gap-1.5 text-xs font-medium tactile text-led-orange">
            <Music2 className="h-4 w-4" />
            Listen together
          </Link>
          <button onClick={() => setShowQueue(!showQueue)} className="flex items-center gap-1.5 text-xs font-medium tactile">
            <ListMusic className="h-4 w-4" />
            Queue ({p.queue.length})
          </button>
        </div>

        {/* Queue panel */}
        {showQueue && (
          <div className="mb-6 rounded-2xl glass shadow-neu p-3 max-h-48 overflow-y-auto scrollbar-hide animate-page-enter">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono mb-2">Up Next</p>
            {p.queue.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">Queue is empty. Search and play a song!</p>
            ) : (
              p.queue.map((t, i) => (
                <button
                  key={t.id}
                  onClick={() => p.setTrack(t)}
                  className={`w-full flex items-center gap-2 p-1.5 rounded-xl text-left tactile transition-colors ${t.id === p.track.id ? "bg-led-orange/10" : "hover:bg-surface-2"}`}
                >
                  <span className="text-[10px] font-mono text-muted-foreground w-5 text-center">{i + 1}</span>
                  <div className="h-8 w-8 rounded-lg overflow-hidden bg-surface-2 flex-shrink-0">
                    {t.art?.startsWith("http") ? (
                      <img src={t.art} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full" style={{ background: t.art }} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-semibold truncate ${t.id === p.track.id ? "text-led-orange" : ""}`}>{t.title}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{t.artist}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="px-6 border-t border-border/50 pt-2 mb-10">
        <RelatedTracks currentTrack={p.track} />
      </div>
    </MobileFrame>
  );
}

/* ============ Visuals ============ */

function CassetteVisual({ color, spinning }: { color: string; spinning: boolean }) {
  return (
    <div className="w-full max-w-[340px] aspect-[16/10] relative">
      <div
        className="absolute inset-0 rounded-2xl bg-cassette shadow-card-premium border border-border noise"
        style={{ backgroundImage: `linear-gradient(160deg, ${color}, oklch(0.1 0 0))` }}
      />
      <div className="absolute inset-x-6 top-5 h-12 rounded-md bg-cream/95 px-3 py-1.5 shadow-neu-press flex flex-col justify-center">
        <span className="text-[9px] font-mono text-graphite uppercase tracking-widest">BROSYNC · TYPE II</span>
        <span className="text-sm font-bold text-graphite font-display truncate">A-Side · 90 min</span>
      </div>
      <div className="absolute inset-x-4 bottom-4 h-[42%] rounded-xl bg-background/80 shadow-neu-press border border-border flex items-center justify-around overflow-hidden">
        <Reel spinning={spinning} />
        <div className="flex-1 mx-3 h-1 bg-cream/30 rounded-full" />
        <Reel spinning={spinning} />
      </div>
      <div className="absolute top-2 left-2 right-2 flex justify-between">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="h-1 w-1 rounded-full bg-foreground/20" />
        ))}
      </div>
    </div>
  );
}

function Reel({ spinning }: { spinning: boolean }) {
  return (
    <div className="relative h-16 w-16 rounded-full bg-metal shadow-knob flex items-center justify-center">
      <div className={`absolute inset-2 rounded-full border-2 border-dashed border-foreground/30 ${spinning ? "animate-reel" : ""}`} />
      <div className="h-3 w-3 rounded-full bg-foreground shadow-neu" />
      {Array.from({ length: 6 }).map((_, i) => (
        <span
          key={i}
          className={`absolute h-7 w-0.5 bg-foreground/30 ${spinning ? "animate-reel" : ""}`}
          style={{ transform: `rotate(${i * 60}deg)`, transformOrigin: "center" }}
        />
      ))}
    </div>
  );
}

function VinylVisual({ color, spinning }: { color: string; spinning: boolean }) {
  return (
    <div className="relative aspect-square w-full max-w-[320px]">
      <div className="absolute inset-0 rounded-full bg-vinyl shadow-card-premium">
        <div
          className={`absolute inset-0 rounded-full ${spinning ? "animate-spin-slow" : ""}`}
          style={{ background: "repeating-radial-gradient(circle at 50% 50%, oklch(0.12 0 0), oklch(0.12 0 0) 2px, oklch(0.08 0 0) 3px)" }}
        />
        <div className="absolute inset-[28%] rounded-full shadow-knob" style={{ background: `radial-gradient(circle at 50% 50%, ${color}, oklch(0.1 0 0))` }}>
          <div className="absolute inset-0 rounded-full flex items-center justify-center">
            <div className="h-3 w-3 rounded-full bg-background border-2 border-foreground/40" />
          </div>
        </div>
      </div>
      <div
        className="absolute top-2 right-2 h-1 w-32 bg-silver rounded-full origin-right shadow-knob"
        style={{ transform: spinning ? "rotate(-25deg)" : "rotate(-10deg)", transition: "transform 0.6s ease" }}
      />
    </div>
  );
}

function WalkmanVisual({ color, spinning }: { color: string; spinning: boolean }) {
  return (
    <div className="w-full max-w-[300px] aspect-[3/4] relative">
      <div className="absolute inset-0 rounded-3xl shadow-card-premium border border-border noise" style={{ background: `linear-gradient(160deg, oklch(0.25 0.005 80), oklch(0.12 0.005 80))` }} />
      <div className="absolute top-5 inset-x-5 h-14 rounded-xl bg-background/90 shadow-neu-press flex items-center justify-between px-3">
        <span className="font-mono text-xs text-led-orange tracking-widest">▶ PLAY</span>
        <span className="font-mono text-xs text-led-green">A-SIDE</span>
      </div>
      <div className="absolute inset-x-5 top-24 bottom-32 rounded-xl shadow-neu-press flex items-center justify-around p-3" style={{ background: `linear-gradient(160deg, ${color}, oklch(0.1 0 0))` }}>
        <Reel spinning={spinning} />
        <Reel spinning={spinning} />
      </div>
      <div className="absolute inset-x-5 bottom-5 flex justify-between gap-2">
        {["◀◀", "▶", "■", "▶▶"].map((s, i) => (
          <div key={i} className="flex-1 h-10 rounded-lg bg-metal shadow-knob flex items-center justify-center text-xs font-mono">{s}</div>
        ))}
      </div>
    </div>
  );
}

function MetalVisual({ color, spinning }: { color: string; spinning: boolean }) {
  return (
    <div className="w-full max-w-[320px] aspect-square relative rounded-3xl bg-metal shadow-card-premium border border-border noise overflow-hidden">
      <div className="absolute inset-6 rounded-2xl shadow-neu-press" style={{ background: `linear-gradient(135deg, ${color}, oklch(0.1 0 0))` }}>
        <div className="absolute inset-x-4 top-4 h-12 rounded-lg bg-background/70 shadow-neu-press flex items-end gap-[3px] p-2">
          {Array.from({ length: 20 }).map((_, i) => (
            <span
              key={i}
              className={`flex-1 rounded-sm ${i > 15 ? "bg-led-red" : i > 11 ? "bg-led-orange" : "bg-led-green"} ${spinning ? "animate-vu" : ""}`}
              style={{ height: `${30 + Math.abs(Math.sin(i)) * 70}%`, animationDelay: `${i * 40}ms` }}
            />
          ))}
        </div>
        <div className="absolute bottom-5 inset-x-5 flex justify-around">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 w-14 rounded-full bg-metal shadow-knob flex items-center justify-center">
              <span className="h-1 w-5 bg-led-orange rounded-full" style={{ transform: `rotate(${(i - 1) * 40}deg)` }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MinimalVisual({ art, spinning }: { art: string; spinning: boolean }) {
  return (
    <div
      className="aspect-square w-full max-w-[320px] rounded-3xl shadow-card-premium relative overflow-hidden noise"
      style={{ background: art.startsWith("http") ? undefined : art }}
    >
      {art.startsWith("http") && (
        <img src={art} alt="Album Art" className="absolute inset-0 w-full h-full object-cover" />
      )}
      <div className="absolute inset-0 bg-vinyl opacity-30" />
      <div className={`absolute inset-[10%] rounded-full border border-foreground/20 ${spinning ? "animate-spin-slow" : ""}`} />
      <div className={`absolute inset-[20%] rounded-full border border-foreground/15 ${spinning ? "animate-spin-slow" : ""}`} style={{ animationDuration: "12s" }} />
      <div className="absolute inset-[42%] rounded-full bg-foreground/80" />
    </div>
  );
}
