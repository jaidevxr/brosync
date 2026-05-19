import { useEffect, useState, useRef } from "react";
import { fetchLyrics, type LyricLine } from "@/lib/lyrics-engine";
import { Loader2 } from "lucide-react";

export function CassetteLyrics({
  artist,
  title,
  color,
  position,
  spinning,
}: {
  artist: string;
  title: string;
  color: string;
  position: number; // in seconds
  spinning: boolean;
}) {
  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLyrics([]);

    fetchLyrics(artist, title).then((data) => {
      if (active) {
        setLyrics(data);
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [artist, title]);

  const isStatic = lyrics.length > 0 && lyrics.every(l => l.timeMs === 0);

  // Determine active line index based on player position (seconds)
  const posMs = position * 1000;
  let activeIndex = -1;

  if (!isStatic) {
    // We find the last line that has a timeMs <= current posMs
    for (let i = 0; i < lyrics.length; i++) {
      if (lyrics[i].timeMs <= posMs) {
        activeIndex = i;
      } else {
        break;
      }
    }
  }

  // Auto-scroll to active line
  useEffect(() => {
    if (!isStatic && activeIndex >= 0 && activeRef.current && containerRef.current) {
      const container = containerRef.current;
      const element = activeRef.current;
      const offsetTop = element.offsetTop;
      const containerHeight = container.clientHeight;
      
      container.scrollTo({
        top: offsetTop - containerHeight / 2 + element.clientHeight / 2,
        behavior: "smooth",
      });
    }
  }, [activeIndex, isStatic]);

  return (
    <div className="w-full max-w-[340px] aspect-[4/5] relative rounded-3xl overflow-hidden shadow-card-premium border border-border/50 bg-background/80 backdrop-blur-xl noise flex flex-col">
      {/* Background ambient glow */}
      <div 
        className="absolute -top-32 -inset-x-10 h-64 rounded-full mix-blend-screen opacity-30 blur-[60px] transition-colors duration-1000"
        style={{ background: color }}
      />
      
      {/* Header / Mini Cassette */}
      <div className="h-16 shrink-0 border-b border-border/30 flex items-center justify-between px-5 relative z-10">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">LYRICS SYNC</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={`h-1.5 w-1.5 rounded-full ${loading ? "bg-led-orange animate-pulse" : lyrics.length > 0 && !isStatic ? "bg-led-green animate-led" : "bg-foreground/50"}`} />
            <span className="text-xs font-semibold text-foreground/80">
              {loading ? "Searching..." : lyrics.length > 0 ? (!isStatic ? "Live" : "Static") : "Unavailable"}
            </span>
          </div>
        </div>
        
        {/* Mini spinning reel */}
        <div className="h-8 w-8 rounded-full border border-foreground/20 flex items-center justify-center relative overflow-hidden bg-surface-2 shadow-neu">
           <div className={`absolute inset-0 border-[3px] border-dashed border-foreground/30 rounded-full ${spinning ? "animate-reel" : ""}`} />
           <div className="h-2 w-2 bg-foreground rounded-full shadow-knob" />
        </div>
      </div>

      {/* Lyrics Scroller */}
      <div 
        ref={containerRef}
        className="flex-1 overflow-y-auto scrollbar-hide px-6 py-[40%] relative z-10 mask-vertical"
      >
        {loading ? (
          <div className="absolute inset-0 flex items-center justify-center opacity-60">
             <Loader2 className="h-6 w-6 animate-spin" style={{ color }} />
          </div>
        ) : lyrics.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 gap-2">
             <p className="text-sm font-mono text-muted-foreground uppercase tracking-wider">Lyrics unavailable</p>
             <p className="text-xs text-muted-foreground/60 max-w-[200px]">Could not find lyrics for this track on the current network.</p>
          </div>
        ) : (
          <div className={`space-y-6 ${isStatic ? "py-4 text-center" : ""}`}>
            {lyrics.map((line, i) => {
              const isActive = i === activeIndex;
              const isPassed = i < activeIndex;
              
              let textClasses = "text-xl font-bold font-display leading-tight transition-all duration-500 ";
              if (isStatic) {
                textClasses += "text-foreground/90 py-1";
              } else if (isActive) {
                textClasses += "text-foreground scale-105";
              } else if (isPassed) {
                textClasses += "text-foreground/40";
              } else {
                textClasses += "text-foreground/20";
              }

              return (
                <p
                  key={i}
                  ref={isActive ? activeRef : null}
                  className={textClasses}
                  style={isActive && !isStatic ? {
                    textShadow: `0 0 20px ${color}80, 0 0 40px ${color}40`
                  } : undefined}
                >
                  {line.text || "♪"}
                </p>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
