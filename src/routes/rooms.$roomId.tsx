import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft, MessageCircle, Send, UserPlus, Copy, CheckCircle2 } from "lucide-react";
import { useEffect, useState, useRef, useCallback } from "react";
import { MobileFrame } from "@/components/MobileFrame";
import { toast } from "sonner";
import { useAuth } from "@/components/AuthProvider";
import { usePlayer } from "@/components/player/PlayerProvider";
import { useRoom } from "@/components/RoomProvider";

export const Route = createFileRoute("/rooms/$roomId")({
  loader: ({ params }) => ({ roomId: params.roomId }),
  component: RoomDetail,
});

// Reactions can be sent manually by participants via chat

function RoomDetail() {
  const { roomId } = Route.useLoaderData();
  const router = useRouter();
  const { user } = useAuth();
  const { track, isPlaying } = usePlayer();
  const {
    joinRoom,
    leaveRoom,
    participants,
    connected,
    messages,
    sendMessage,
    isHost,
    roomName,
    setRoomName,
    allowAnyoneToPlay,
    setAllowAnyoneToPlay,
    transferHost,
  } = useRoom();

  const userId = user?.id || "guest";

  const [msg, setMsg] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [floats, setFloats] = useState<{ id: number; emoji: string; x: number }[]>([]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Join room on mount (only if not already in this room)
  const { roomId: currentRoomId } = useRoom();
  useEffect(() => {
    if (roomId && roomId !== currentRoomId) joinRoom(roomId);
  }, [roomId, currentRoomId, joinRoom]);

  const handleLeaveRoom = () => {
    leaveRoom();
    router.navigate({ to: "/rooms" });
  };

  const handleSendMessage = useCallback(() => {
    if (!msg.trim()) return;
    sendMessage(msg);
    setMsg("");
  }, [msg, sendMessage]);

  // Emoji reactions sent manually by participants (no fake auto-floaters)

  const removeFloat = useCallback((id: number) => {
    setFloats((arr) => arr.filter((x) => x.id !== id));
  }, []);

  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
    }
    setCopiedLink(true);
    toast.success("Invite link copied!");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCode = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(roomId);
    }
    setCopiedCode(true);
    toast.success("Room code copied!");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const hostAvatarColor = participants.find((p) => p.isHost)?.color || "oklch(0.6 0.18 30)";
  const myUsername = participants.find((p) => p.id === userId)?.name;

  return (
    <MobileFrame>
      <div
        className="absolute inset-0 -z-10 opacity-80"
        style={{ background: `radial-gradient(circle at 50% 0%, ${hostAvatarColor}, oklch(0.06 0.005 80) 70%)` }}
      />

      <header className="px-5 pt-6 pb-3 flex items-center justify-between">
        <button
          onClick={() => router.history.back()}
          className="h-10 w-10 rounded-full glass shadow-neu flex items-center justify-center tactile"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="text-center flex-1 mx-2">
          <div className="flex items-center justify-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${connected ? "bg-led-green animate-led" : "bg-led-orange animate-pulse"}`} />
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
              {connected ? "Live sync" : "Connecting…"}
            </p>
          </div>
          <p className="text-xs font-semibold mt-0.5 text-foreground/80">
            {participants.length} listening
          </p>
        </div>
        <button
          onClick={handleLeaveRoom}
          className="h-10 px-3 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center tactile text-red-500 shadow-neu hover:bg-red-500 hover:text-white transition-colors text-xs font-bold font-mono uppercase"
        >
          Leave
        </button>
      </header>

      {/* Room title & code */}
      <div className="px-5 mt-2 flex justify-between items-start">
        <div>
          {isHost ? (
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="text-2xl font-bold font-display bg-transparent border-none outline-none focus:border-b-2 focus:border-led-orange w-full"
              placeholder="Name your room…"
              maxLength={30}
            />
          ) : (
            <h1 className="text-2xl font-bold font-display">{roomName}</h1>
          )}
          <p className="text-sm text-muted-foreground mt-1">
            Hosted by {isHost ? "You" : participants.find((p) => p.isHost)?.name || "Remote Host"}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleCopyLink}
            className="bg-led-green/20 border border-led-green/30 text-led-green px-3 py-1.5 rounded-full flex items-center gap-2 tactile hover:bg-led-green hover:text-background transition-colors"
          >
            <span className="text-xs font-mono font-bold">INVITE</span>
            <UserPlus className="h-3 w-3" />
          </button>
          <button
            onClick={handleCopyCode}
            className="bg-surface-2 border border-border px-3 py-1.5 rounded-full flex items-center gap-2 tactile hover:bg-surface-2/80"
          >
            <span className="text-xs font-mono font-bold">{roomId}</span>
            {copiedCode ? <CheckCircle2 className="h-3 w-3 text-led-green" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
          </button>
        </div>
      </div>

      {isHost && (
        <div className="px-5 mt-4 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Allow anyone to control playback</p>
          <button
            onClick={() => setAllowAnyoneToPlay(!allowAnyoneToPlay)}
            className={`w-10 h-5 rounded-full relative transition-colors ${allowAnyoneToPlay ? 'bg-led-green' : 'bg-surface-2 border border-border'}`}
          >
            <div className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${allowAnyoneToPlay ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>
      )}

      {/* Now playing card */}
      <div className="px-5 mt-5">
        <div className="rounded-3xl glass shadow-card-premium p-5 relative overflow-hidden noise">
          <div className="flex items-center gap-4">
            <div
              className="h-20 w-20 rounded-2xl shadow-neu relative overflow-hidden flex-shrink-0"
              style={{ background: track.art && track.art.startsWith("http") ? undefined : `linear-gradient(135deg, ${hostAvatarColor}, oklch(0.1 0 0))` }}
            >
              {track.art && track.art.startsWith("http") && (
                <img src={track.art} alt="art" className="absolute inset-0 w-full h-full object-cover" />
              )}
              <div className={`absolute inset-3 rounded-full border border-foreground/20 ${isPlaying ? "animate-spin-slow" : ""}`} />
              <div className="absolute inset-[40%] rounded-full bg-led-orange/80 animate-led" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">Now spinning</p>
              <p className="text-base font-bold font-display truncate">
                {track.id !== "default" ? track.title : "Waiting for music..."}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {track.id !== "default" ? track.artist : "Queue a song to start"}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-end gap-[2px] h-10 opacity-70">
            {Array.from({ length: 40 }).map((_, i) => (
              <span
                key={i}
                className={`flex-1 rounded-full ${isPlaying ? "bg-led-orange animate-vu" : "bg-foreground/20"}`}
                style={
                  isPlaying
                    ? { height: `${20 + Math.abs(Math.sin(i * 0.6)) * 80}%`, animationDelay: `${i * 40}ms`, animationDuration: `${600 + (i % 4) * 200}ms` }
                    : { height: "20%" }
                }
              />
            ))}
          </div>
        </div>
      </div>

      {/* Participants */}
      <div className="px-5 mt-5">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono mb-2">
          In the room ({participants.length})
        </p>
        <div className="flex gap-3 overflow-x-auto scrollbar-hide -mx-5 px-5 pb-2">
          {participants.length === 0 ? (
            <div className="h-12 w-12 rounded-full border-2 border-background flex items-center justify-center font-bold text-sm bg-surface-2 animate-pulse" />
          ) : (
            participants.map((p) => (
              <div key={p.id} className="flex flex-col items-center gap-1 shrink-0">
                <div
                  className="h-12 w-12 rounded-full border-2 border-background flex items-center justify-center font-bold text-sm relative shadow-neu"
                  style={{ background: p.color }}
                >
                  {p.name?.[0]?.toUpperCase() || "?"}
                  {p.isHost && (
                    <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-led-orange flex items-center justify-center text-[8px] font-mono text-black font-bold border border-background">
                      ★
                    </span>
                  )}
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-muted-foreground max-w-[60px] truncate text-center">
                    {p.name?.split(" ")[0]} {p.id === userId && "(You)"}
                  </span>
                  {isHost && p.id !== userId && (
                    <button 
                      onClick={() => transferHost(p.id)}
                      className="text-[8px] uppercase font-bold bg-surface-2 px-2 py-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-surface-3"
                    >
                      Make Host
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat */}
      <div className="flex-1 px-5 mt-3 pb-32 relative overflow-y-auto scrollbar-hide">
        <div className="space-y-2.5">
          {messages.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8 opacity-60">
              No messages yet. Say something!
            </p>
          )}
          {messages.map((m, i) => (
            <div key={i} className="flex items-start gap-2 animate-page-enter">
              <div
                className="h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0 shadow-neu"
                style={{ background: m.color }}
              >
                {m.who[0]?.toUpperCase() || "?"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold text-muted-foreground">
                  {m.who === myUsername ? "You" : m.who}
                </p>
                <p className="text-sm leading-snug">{m.text}</p>
              </div>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {floats.map((f) => (
            <span
              key={f.id}
              className="absolute bottom-0 text-2xl animate-float-up"
              style={{ left: `${f.x}%`, animationDuration: "3s" }}
              onAnimationEnd={() => removeFloat(f.id)}
            >
              {f.emoji}
            </span>
          ))}
        </div>
      </div>

      {/* Composer */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] px-3 pb-4 pt-2 glass-top z-30">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <MessageCircle className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && msg.trim()) handleSendMessage();
              }}
              placeholder="Say something…"
              className="w-full h-11 pl-10 pr-12 rounded-full bg-surface-2 border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring shadow-neu-press transition-all"
            />
            <button
              onClick={handleSendMessage}
              disabled={!msg.trim()}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-orange-grad flex items-center justify-center tactile shadow-knob disabled:opacity-40 transition-opacity"
            >
              <Send className="h-3.5 w-3.5 text-primary-foreground" />
            </button>
          </div>
        </div>
      </div>
    </MobileFrame>
  );
}
