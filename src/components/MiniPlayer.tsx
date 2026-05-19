import { Link } from "@tanstack/react-router";
import { Loader2, Pause, Play, SkipForward, Lock } from "lucide-react";
import { usePlayer } from "./player/PlayerProvider";
import { useRoom } from "./RoomProvider";

export function MiniPlayer() {
  const { track, isPlaying, toggle, next, position, loading, duration } = usePlayer();
  const { canControl, roomId } = useRoom();
  const pct = duration > 0 ? Math.min(100, (position / duration) * 100) : 0;

  // Don't render if no track is selected
  if (track.id === "default") return null;

  const inRoomLocked = roomId && !canControl;

  return (
    <div className="fixed bottom-[68px] left-1/2 -translate-x-1/2 w-full max-w-[480px] px-3 z-30 pointer-events-none">
      <Link
        to="/player"
        className="pointer-events-auto block glass rounded-2xl shadow-card-premium overflow-hidden tactile transition-transform"
      >
        <div className="flex items-center gap-3 p-2 pr-3">
          <div
            className="relative w-12 h-12 rounded-xl flex-shrink-0 shadow-neu overflow-hidden"
            style={{ background: track.art.startsWith("http") ? undefined : track.art }}
          >
            {track.art.startsWith("http") && (
              <img src={track.art} alt={track.title} className="absolute inset-0 w-full h-full object-cover" />
            )}
            <div className="absolute inset-0 bg-black/20" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold truncate font-display">
              {track.title}
            </div>
            <div className="text-xs text-muted-foreground truncate">
              {loading ? "Loading stream…" : inRoomLocked ? "🔒 Host controls playback" : track.artist}
            </div>
          </div>
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!inRoomLocked) toggle();
            }}
            disabled={loading || !!inRoomLocked}
            className="h-10 w-10 rounded-full bg-foreground text-background flex items-center justify-center tactile shadow-neu disabled:opacity-40 transition-opacity"
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : inRoomLocked ? (
              <Lock className="h-4 w-4" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current ml-0.5" />
            )}
          </button>
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!inRoomLocked) next();
            }}
            disabled={!!inRoomLocked}
            className="h-10 w-10 rounded-full flex items-center justify-center text-muted-foreground tactile disabled:opacity-30"
            aria-label="Next"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>
        <div className="h-0.5 w-full bg-foreground/5">
          <div
            className="h-full bg-orange-grad rounded-full"
            style={{
              width: `${pct}%`,
              transition: "width 1s linear",
            }}
          />
        </div>
      </Link>
    </div>
  );
}
