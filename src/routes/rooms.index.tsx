import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Radio } from "lucide-react";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { toast } from "sonner";

export const Route = createFileRoute("/rooms/")({
  head: () => ({
    meta: [
      { title: "BROSYNC — Listen Together" },
      { name: "description", content: "Live listening rooms. Sync music in real time with friends." },
    ],
  }),
  component: RoomsPage,
});

function RoomsPage() {
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState("");

  const createRoom = () => {
    // Generate a short readable random ID
    const randomChars = Math.random().toString(36).substring(2, 8);
    const roomId = `room-${randomChars}`;
    navigate({ to: "/rooms/$roomId", params: { roomId } });
    toast.success(`Created room!`);
  };

  const joinRoom = () => {
    if (!joinCode.trim()) return;
    // Accept full URLs or just room IDs
    const id = joinCode.includes("/rooms/") 
      ? joinCode.split("/rooms/").pop()! 
      : joinCode.trim();
    navigate({ to: "/rooms/$roomId", params: { roomId: id } });
  };

  return (
    <AppShell>
      <header className="sticky top-0 z-20 glass-top px-5 pt-6 pb-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-[0.18em] font-medium">
              Listen together
            </p>
            <h1 className="text-2xl font-bold font-display mt-0.5">Rooms</h1>
          </div>
        </div>
      </header>

      <div className="px-5 mt-3 flex flex-col gap-8 h-full animate-page-enter">
        {/* Create Room Main Action */}
        <section className="flex flex-col items-center justify-center py-10 bg-surface-2 rounded-3xl border border-border/50 text-center px-6">
          <div className="w-16 h-16 rounded-full bg-orange-grad flex items-center justify-center shadow-knob mb-4">
            <Radio className="h-8 w-8 text-primary-foreground" />
          </div>
          <h2 className="text-xl font-bold font-display mb-2">Start a Live Room</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Listen to music synchronously with friends.
          </p>
          <button 
            onClick={createRoom}
            className="h-12 px-8 rounded-full bg-foreground text-background font-semibold text-sm flex items-center gap-2 tactile shadow-knob premium-hover"
          >
            <Plus className="h-5 w-5" />
            Create Room
          </button>
        </section>

        {/* Join a room */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 px-1">
            Or Join a room
          </h2>
          <div className="flex gap-2">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && joinRoom()}
              placeholder="Paste room link or ID..."
              className="flex-1 h-12 px-4 rounded-2xl bg-surface-2 border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-neu-press transition-all"
            />
            <button
              onClick={joinRoom}
              className="h-12 px-5 rounded-2xl bg-muted text-foreground font-semibold text-sm tactile hover:bg-muted/80 transition-colors"
            >
              Join
            </button>
          </div>
        </section>

        <div className="h-24" />
      </div>
    </AppShell>
  );
}
