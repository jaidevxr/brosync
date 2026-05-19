import { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "./AuthProvider";
import { usePlayer } from "./player/PlayerProvider";

export type Participant = {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
};

export type RoomMessage = {
  who: string;
  text: string;
  color: string;
};

type RoomContextType = {
  roomId: string | null;
  joinRoom: (id: string) => void;
  leaveRoom: () => void;
  participants: Participant[];
  connected: boolean;
  messages: RoomMessage[];
  sendMessage: (text: string) => void;
  isHost: boolean;
  hostId: string | null;
  roomName: string;
  setRoomName: (name: string) => void;
  allowAnyoneToPlay: boolean;
  setAllowAnyoneToPlay: (allow: boolean) => void;
  transferHost: (newHostId: string) => void;
  canControl: boolean; // true if user can control playback (host or permission granted)
};

const RoomContext = createContext<RoomContextType>({
  roomId: null,
  joinRoom: () => {},
  leaveRoom: () => {},
  participants: [],
  connected: false,
  messages: [],
  sendMessage: () => {},
  isHost: false,
  hostId: null,
  roomName: "",
  setRoomName: () => {},
  allowAnyoneToPlay: false,
  setAllowAnyoneToPlay: () => {},
  transferHost: () => {},
  canControl: true, // default true when not in a room
});

const MAX_MESSAGES = 100;

export function RoomProvider({ children }: { children: React.ReactNode }) {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [hostId, setHostId] = useState<string | null>(null);
  const [roomName, setRoomNameState] = useState("");
  const [allowAnyoneToPlay, setAllowAnyoneToPlayState] = useState(false);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const { user } = useAuth();
  const { track, isPlaying, position, setTrack, seek } = usePlayer();

  const userId = useMemo(
    () => user?.id || `guest-${Math.random().toString(36).substring(2, 9)}`,
    [user?.id]
  );
  const username = useMemo(() => {
    if (user?.user_metadata?.full_name) return user.user_metadata.full_name;
    if (typeof window !== "undefined") {
      try { return localStorage.getItem("brosync_username") || "Guest " + Math.floor(Math.random() * 1000); }
      catch { /* SSR */ }
    }
    return "Guest " + Math.floor(Math.random() * 1000);
  }, [user?.user_metadata?.full_name]);
  const userColor = useMemo(() => `oklch(0.7 0.15 ${Math.floor(Math.random() * 360)})`, []);

  const isHost = hostId === userId || (hostId === null && participants.length === 1);

  // Set room name when room is created
  const setRoomName = useCallback((name: string) => {
    setRoomNameState(name);
    if (channelRef.current && isHost) {
      channelRef.current.send({
        type: "broadcast",
        event: "room_name_changed",
        payload: { name },
      });
    }
  }, [isHost]);

  const setAllowAnyoneToPlay = useCallback((allow: boolean) => {
    if (!isHost) return;
    setAllowAnyoneToPlayState(allow);
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "allow_anyone_to_play_changed",
        payload: { allow },
      });
    }
  }, [isHost]);

  const transferHost = useCallback((newHostId: string) => {
    if (!isHost) return;
    setHostId(newHostId);
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "host_transferred",
        payload: { newHostId },
      });
      toast.success("Host transferred");
    }
  }, [isHost]);

  // ── Channel lifecycle ──
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!roomId) {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      setConnected(false);
      setParticipants([]);
      setMessages([]);
      setHostId(null);
      setRoomNameState("");
      setAllowAnyoneToPlayState(false);
      return;
    }

    setRoomNameState(`Room ${roomId.replace('room-', '').toUpperCase()}`);

    const channel = supabase.channel(`room:${roomId}`, {
      config: { presence: { key: userId } },
    });
    channelRef.current = channel;

    // Presence sync
    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const list: Participant[] = [];
      let oldest: Participant | null = null;
      let oldestTime = Infinity;

      for (const [key, presences] of Object.entries(state)) {
        if (presences.length > 0) {
          const p = presences[0] as any;
          const entry: Participant = { id: key, name: p.name, color: p.color, isHost: false };
          list.push(entry);
          if (p.joinedAt < oldestTime) {
            oldestTime = p.joinedAt;
            oldest = entry;
          }
        }
      }
      
      // If we don't have a manual host set (or the host left), default to oldest
      setHostId((currentHost) => {
        const hostStillHere = list.find(p => p.id === currentHost);
        if (hostStillHere) {
          hostStillHere.isHost = true;
          return currentHost;
        }
        if (oldest) {
          oldest.isHost = true;
          return oldest.id;
        }
        return null;
      });
      
      setParticipants(list);
    });

    channel.on("presence", { event: "join" }, ({ key, newPresences }) => {
      if (key !== userId) toast.success(`${newPresences[0].name} joined the room`);
    });
    channel.on("presence", { event: "leave" }, ({ key, leftPresences }) => {
      if (key !== userId) toast.info(`${leftPresences[0].name} left the room`);
    });

    // Chat
    channel.on("broadcast", { event: "chat" }, ({ payload }) => {
      setMessages((m) => [...m.slice(-MAX_MESSAGES), payload]);
    });

    // Room name changes
    channel.on("broadcast", { event: "room_name_changed" }, ({ payload }) => {
      setRoomNameState(payload.name);
    });

    // Permissions changes
    channel.on("broadcast", { event: "allow_anyone_to_play_changed" }, ({ payload }) => {
      setAllowAnyoneToPlayState(payload.allow);
      toast.info(`Anyone can play is now ${payload.allow ? 'enabled' : 'disabled'}`);
    });

    // Host transfer
    channel.on("broadcast", { event: "host_transferred" }, ({ payload }) => {
      setHostId(payload.newHostId);
      if (payload.newHostId === userId) {
        toast.success("You are now the host!");
      }
      setParticipants(prev => prev.map(p => ({
        ...p,
        isHost: p.id === payload.newHostId
      })));
    });

    // Playback sync (listener side) — instant track changes
    channel.on("broadcast", { event: "sync_playback" }, ({ payload }) => {
      if (payload.senderId !== userId) {
        // Always sync track changes from other users
        setTrack(payload.track);
        // Sync position if drift > 3 seconds
        if (payload.position !== undefined && Math.abs(position - payload.position) > 3) {
          seek(payload.position);
        }
      }
    });

    // Dedicated track change event for instant sync
    channel.on("broadcast", { event: "track_changed" }, ({ payload }) => {
      if (payload.senderId !== userId) {
        setTrack(payload.track);
      }
    });

    // Subscribe
    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        setConnected(true);
        await channel.track({ name: username, color: userColor, joinedAt: Date.now() });
      } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
        setConnected(false);
        setTimeout(() => {
          if (channelRef.current) {
            channel.subscribe();
          }
        }, 3000);
      }
    });

    return () => {
      // We DO NOT call leaveRoom here so the room persists globally!
      // The room is only left when leaveRoom() is manually called.
    };
  }, [roomId, userId, username, userColor, setTrack, seek]);

  // ── Broadcast track changes INSTANTLY when song changes ──
  const lastBroadcastedTrackId = useRef<string>("");
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!channelRef.current || track.id === "default") return;
    if (!(isHost || allowAnyoneToPlay)) return;
    
    // Only broadcast if the track actually changed (not just play/pause)
    if (track.id !== lastBroadcastedTrackId.current) {
      lastBroadcastedTrackId.current = track.id;
      channelRef.current.send({
        type: "broadcast",
        event: "track_changed",
        payload: { track, senderId: userId },
      });
    }
  }, [track.id, isHost, allowAnyoneToPlay, userId]);

  // ── Broadcast play/pause state changes ──
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ((isHost || allowAnyoneToPlay) && channelRef.current && track.id !== "default") {
      channelRef.current.send({
        type: "broadcast",
        event: "sync_playback",
        payload: { track, isPlaying, position, senderId: userId },
      });
    }
  }, [isPlaying, isHost, allowAnyoneToPlay, userId]); // Only on play/pause changes

  // Periodically sync position (Host ONLY) — use ref for position to avoid re-creating interval
  const positionRef = useRef(position);
  positionRef.current = position;
  useEffect(() => {
    if (!isHost || !channelRef.current || track.id === "default") return;
    const interval = setInterval(() => {
      if (channelRef.current && isPlaying) {
        channelRef.current.send({
          type: "broadcast",
          event: "sync_playback",
          payload: { track, isPlaying, position: positionRef.current, senderId: userId },
        });
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [isHost, track.id, isPlaying, userId]);

  const joinRoom = useCallback((id: string) => setRoomId(id), []);
  
  // Explicitly close connection when leaving
  const leaveRoom = useCallback(() => {
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    setRoomId(null);
    setConnected(false);
    setParticipants([]);
    setMessages([]);
    setHostId(null);
    setRoomNameState("");
    setAllowAnyoneToPlayState(false);
  }, []);

  const sendMessage = useCallback(
    (text: string) => {
      if (!text.trim() || !channelRef.current) return;
      const payload: RoomMessage = { who: username, text, color: userColor };
      channelRef.current.send({ type: "broadcast", event: "chat", payload });
      setMessages((m) => [...m.slice(-MAX_MESSAGES), payload]);
    },
    [username, userColor]
  );

  // canControl: true when NOT in a room, OR is host, OR allowAnyoneToPlay
  const canControl = !roomId || isHost || allowAnyoneToPlay;

  const value = useMemo(
    () => ({
      roomId,
      joinRoom,
      leaveRoom,
      participants,
      connected,
      messages,
      sendMessage,
      isHost,
      hostId,
      roomName,
      setRoomName,
      allowAnyoneToPlay,
      setAllowAnyoneToPlay,
      transferHost,
      canControl,
    }),
    [roomId, joinRoom, leaveRoom, participants, connected, messages, sendMessage, isHost, hostId, roomName, setRoomName, allowAnyoneToPlay, setAllowAnyoneToPlay, transferHost, canControl]
  );

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoom() {
  return useContext(RoomContext);
}
