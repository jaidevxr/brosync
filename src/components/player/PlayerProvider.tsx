import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { resolveFullStream, getCachedStream } from "@/lib/music-engine";
import { recordPlay } from "@/lib/recommendation-engine";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../AuthProvider";

export type PlayerMode = "cassette" | "lyrics" | "vinyl" | "walkman" | "minimal" | "metal";

export type Track = {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  art: string;
  color: string;
  audioUrl?: string;
  videoId?: string;
};

const defaultTrack: Track = {
  id: "default",
  title: "No track selected",
  artist: "Search for a song to play",
  album: "",
  duration: 0,
  art: "linear-gradient(135deg, oklch(0.2 0.05 280), oklch(0.1 0 0))",
  color: "oklch(0.4 0.1 280)",
};

type PlayerState = {
  track: Track;
  isPlaying: boolean;
  position: number;
  duration: number; // actual audio duration (from audio element, not API)
  mode: PlayerMode;
  queue: Track[];
  shuffle: boolean;
  repeat: boolean;
  loading: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (s: number) => void;
  setTrack: (t: Track) => void;
  setQueueAndPlay: (tracks: Track[], index: number) => void;
  setMode: (m: PlayerMode) => void;
  setShuffle: (v: boolean) => void;
  setRepeat: (v: boolean) => void;
  addToQueue: (t: Track) => void;
};

const PlayerCtx = createContext<PlayerState | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [track, setTrackState] = useState<Track>(defaultTrack);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0); // real audio duration
  const [mode, setMode] = useState<PlayerMode>("cassette");
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [queue, setQueue] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadIdRef = useRef(0);
  const isSeeking = useRef(false);
  const streamCacheRef = useRef<Record<string, string>>({});

  // The duration to use for UI — prefer actual audio duration, fall back to API duration
  const effectiveDuration = audioDuration > 0 ? audioDuration : track.duration;

  // Create audio element once
  useEffect(() => {
    const audio = new Audio();
    audio.volume = 0.8;
    audio.preload = "auto";
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
  }, []);

  // Sync position and events from audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      if (!isSeeking.current) {
        setPosition(audio.currentTime);
      }
    };

    const onEnded = () => {
      if (repeat) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        // Auto-advance to next in queue
        setTrackState((currentTrack) => {
          const idx = queue.findIndex((x) => x.id === currentTrack.id);
          if (idx >= 0 && idx < queue.length - 1) {
            const nextTrack = queue[idx + 1];
            setPosition(0);
            setAudioDuration(0);
            return nextTrack;
          }
          setIsPlaying(false);
          return currentTrack;
        });
      }
    };

    const onLoadedMetadata = () => {
      if (audio.duration && isFinite(audio.duration)) {
        setAudioDuration(audio.duration);
      }
    };

    const onDurationChange = () => {
      if (audio.duration && isFinite(audio.duration)) {
        setAudioDuration(audio.duration);
      }
    };

    const onError = (e: Event) => {
      console.warn("Audio playback error:", (e as any)?.target?.error?.message);
      setLoading(false);
    };

    const onWaiting = () => setLoading(true);
    const onPlaying = () => setLoading(false);
    const onCanPlay = () => setLoading(false);

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("durationchange", onDurationChange);
    audio.addEventListener("error", onError);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("canplay", onCanPlay);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("canplay", onCanPlay);
    };
  }, [repeat, queue]);

  // When track changes, resolve full-length stream and play
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || track.id === "default") return;

    const thisLoadId = ++loadIdRef.current;

    const loadAudio = async () => {
      setLoading(true);
      setAudioDuration(0);
      setPosition(0);
      setIsPlaying(false);
      
      // Pause instantly to stop the previous track from playing during the loading gap
      if (audio.src) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }

      try {
        // Check caches: 1) local ref cache, 2) global stream cache, 3) resolve fresh
        let streamUrl = streamCacheRef.current[track.id];
        
        if (!streamUrl && track.videoId) {
          streamUrl = getCachedStream(track.videoId) || '';
        }
        
        if (!streamUrl) {
          streamUrl = await resolveFullStream({
            id: track.id,
            title: track.title,
            artist: track.artist,
            thumbnail: track.art,
            duration: track.duration,
            audioUrl: track.audioUrl,
            videoId: track.videoId,
          });
        }

        // Abort if a newer track was selected
        if (thisLoadId !== loadIdRef.current) return;

        if (streamUrl) {
          audio.src = streamUrl;
          audio.currentTime = 0;
          setPosition(0);
          await audio.play().catch(() => {});
          setIsPlaying(true);
        } else {
          console.warn("No stream URL found for", track.title);
          setLoading(false);
        }
      } catch (err) {
        if (thisLoadId !== loadIdRef.current) return;
        console.warn("Failed to load audio stream for", track.title, err);
        setLoading(false);
      }
    };

    loadAudio();
  }, [track.id]);

  // Pre-fetch next track stream URL when current track is playing
  useEffect(() => {
    if (!isPlaying || track.id === "default" || queue.length === 0) return;
    
    const idx = queue.findIndex((x) => x.id === track.id);
    let nextTrack: Track | undefined;
    
    if (shuffle) {
      // Just pick a random one that isn't the current one (if possible)
      const possible = queue.filter(x => x.id !== track.id);
      if (possible.length > 0) nextTrack = possible[0]; 
    } else if (idx >= 0 && idx < queue.length - 1) {
      nextTrack = queue[idx + 1];
    } else if (idx === queue.length - 1 && repeat) {
      nextTrack = queue[0];
    }

    if (nextTrack && !streamCacheRef.current[nextTrack.id]) {
      // Pre-resolve silently
      resolveFullStream({
        id: nextTrack.id,
        title: nextTrack.title,
        artist: nextTrack.artist,
        thumbnail: nextTrack.art,
        duration: nextTrack.duration,
        audioUrl: nextTrack.audioUrl,
        videoId: nextTrack.videoId,
      }).then(url => {
        if (url) {
          streamCacheRef.current[nextTrack!.id] = url;
        }
      }).catch(err => {
        console.warn("Failed to pre-fetch next track:", err);
      });
    }
  }, [track.id, queue, isPlaying, shuffle, repeat]);

  // Sync play/pause state with audio
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;

    if (isPlaying) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [isPlaying]);

  const play = useCallback(() => setIsPlaying(true), []);
  const pause = useCallback(() => setIsPlaying(false), []);
  const toggle = useCallback(() => setIsPlaying((p) => !p), []);

  const next = useCallback(() => {
    if (queue.length === 0) return;
    setTrackState((current) => {
      const idx = queue.findIndex((x) => x.id === current.id);
      const nxt = shuffle
        ? queue[Math.floor(Math.random() * queue.length)]
        : queue[(idx + 1) % queue.length];
      setPosition(0);
      setAudioDuration(0);
      return nxt;
    });
  }, [shuffle, queue]);

  const prev = useCallback(() => {
    const audio = audioRef.current;
    // If we're more than 4 seconds in, restart the current track
    if (position > 4) {
      setPosition(0);
      if (audio?.src) audio.currentTime = 0;
      return;
    }
    if (queue.length === 0) return;
    setTrackState((current) => {
      const idx = queue.findIndex((x) => x.id === current.id);
      const p = queue[(idx - 1 + queue.length) % queue.length];
      setPosition(0);
      setAudioDuration(0);
      return p;
    });
  }, [position, queue]);

  const seek = useCallback((s: number) => {
    isSeeking.current = false;
    setPosition(s);
    const audio = audioRef.current;
    if (audio?.src) {
      audio.currentTime = s;
      // Resume playback if it was playing before seek
      if (!audio.paused) return;
      // If audio was paused due to seeking, resume
    }
  }, []);

  const setTrack = useCallback((t: Track) => {
    setTrackState(t);
    setPosition(0);
    setAudioDuration(0);
    setIsPlaying(true);
    // Add to queue if not already there
    setQueue((prev) => {
      if (prev.find((x) => x.id === t.id)) return prev;
      return [...prev, t];
    });

    // Record to recommendation engine (powers Quick Picks, Listen Again, etc.)
    if (t.id !== "default") {
      recordPlay({
        id: t.id,
        title: t.title,
        artist: t.artist,
        thumbnail: t.art,
        duration: t.duration,
        videoId: t.videoId,
        audioUrl: t.audioUrl,
      });
    }

    // Record to Supabase too (if logged in)
    if (user && t.id !== "default") {
      supabase.from('listening_history').insert({
        user_id: user.id,
        track_id: t.id,
        title: t.title,
        artist: t.artist,
        thumbnail: t.art,
        duration: t.duration
      } as any).then(({ error }: any) => {
        if (error) console.error("Failed to save listening history", error);
      });
    }
  }, [user]);

  const setQueueAndPlay = useCallback((tracks: Track[], index: number) => {
    if (tracks.length === 0 || index < 0 || index >= tracks.length) return;
    setQueue(tracks);
    setTrackState(tracks[index]);
    setPosition(0);
    setAudioDuration(0);
    setIsPlaying(true);
  }, []);

  const addToQueue = useCallback((t: Track) => {
    setQueue((prev) => {
      if (prev.find((x) => x.id === t.id)) return prev;
      return [...prev, t];
    });
  }, []);

  const value = useMemo<PlayerState>(
    () => ({
      track,
      isPlaying,
      position,
      duration: effectiveDuration,
      mode,
      queue,
      shuffle,
      repeat,
      loading,
      play,
      pause,
      toggle,
      next,
      prev,
      seek,
      setTrack,
      setQueueAndPlay,
      setMode,
      setShuffle,
      setRepeat,
      addToQueue,
    }),
    [track, isPlaying, position, effectiveDuration, mode, queue, shuffle, repeat, loading, play, pause, toggle, next, prev, seek, setTrack, setQueueAndPlay, addToQueue]
  );

  return <PlayerCtx.Provider value={value}>{children}</PlayerCtx.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerCtx);
  if (!ctx) throw new Error("usePlayer must be inside PlayerProvider");
  return ctx;
}
