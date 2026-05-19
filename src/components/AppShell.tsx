import { type ReactNode } from "react";
import { BottomNav } from "./BottomNav";
import { MiniPlayer } from "./MiniPlayer";
import { MobileFrame } from "./MobileFrame";
import { useRoom } from "./RoomProvider";
import { Link } from "@tanstack/react-router";
import { Radio } from "lucide-react";

export function AppShell({
  children,
  hideMini,
}: {
  children: ReactNode;
  hideMini?: boolean;
}) {
  const { roomId, connected, participants, roomName } = useRoom();

  return (
    <MobileFrame>
      <div className="flex-1 pb-[140px] relative">{children}</div>
      {/* Room connection banner — shows on all pages when in a room */}
      {roomId && connected && (
        <Link
          to="/rooms/$roomId"
          params={{ roomId }}
          className="fixed bottom-[132px] left-1/2 -translate-x-1/2 w-full max-w-[480px] px-3 z-30 pointer-events-none"
        >
          <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-led-green/10 border border-led-green/30 backdrop-blur-md shadow-card-premium tactile transition-transform">
            <span className="h-2 w-2 rounded-full bg-led-green animate-led flex-shrink-0" />
            <Radio className="h-4 w-4 text-led-green flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate text-led-green">{roomName || "Live Room"}</p>
              <p className="text-[10px] text-muted-foreground">{participants.length} listening · Tap to return</p>
            </div>
          </div>
        </Link>
      )}
      {!hideMini && <MiniPlayer />}
      <BottomNav />
    </MobileFrame>
  );
}
