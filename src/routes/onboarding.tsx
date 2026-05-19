import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { MobileFrame } from "@/components/MobileFrame";
import { Check, Music } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingPage,
});

const genres = [
  { id: "pop", label: "Pop Hits", emoji: "✨" },
  { id: "lofi", label: "Lo-Fi Beats", emoji: "🌙" },
  { id: "bollywood", label: "Bollywood", emoji: "🎬" },
  { id: "hiphop", label: "Hip-Hop", emoji: "🔥" },
  { id: "indie", label: "Indie Rock", emoji: "🎸" },
  { id: "edm", label: "EDM/Dance", emoji: "⚡" },
  { id: "rnb", label: "R&B", emoji: "🍷" },
  { id: "classical", label: "Classical", emoji: "🎻" },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string[]>([]);
  const [step, setStep] = useState(1);

  const toggleGenre = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const { user } = useAuth();

  const handleFinish = async () => {
    if (typeof window !== "undefined") {
      localStorage.setItem("brosync_onboarding_complete", "true");
      if (selected.length > 0) {
        localStorage.setItem("brosync_preferred_genres", JSON.stringify(selected));
      }
    }
    
    // Save to Supabase if logged in
    if (user && selected.length > 0) {
      import("@/integrations/supabase/client").then(({ supabase }) => {
        supabase.from('profiles').update({
          // Using a json column if available, or just keeping in localStorage is fine for now
          // We will rely on localStorage for the demo to avoid schema changes
        }).eq('id', user.id).then(() => {});
      });
    }

    navigate({ to: "/" });
  };

  return (
    <MobileFrame>
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-led-orange/20 via-background to-background" />
      
      <div className="flex-1 flex flex-col px-6 pt-16 pb-8">
        <div className="w-16 h-16 rounded-3xl bg-orange-grad flex items-center justify-center shadow-knob mb-8 animate-float-up">
          <Music className="h-8 w-8 text-background" />
        </div>
        
        <h1 className="text-3xl font-bold font-display mb-2 animate-float-up" style={{ animationDelay: "100ms" }}>
          Let's tune your vibes.
        </h1>
        <p className="text-muted-foreground mb-10 animate-float-up" style={{ animationDelay: "200ms" }}>
          Pick 3 or more genres you love, and we'll build your personal mixes.
        </p>

        <div className="flex-1 overflow-y-auto scrollbar-hide -mx-2 px-2 pb-10">
          <div className="grid grid-cols-2 gap-3">
            {genres.map((g, i) => {
              const isSelected = selected.includes(g.id);
              return (
                <button
                  key={g.id}
                  onClick={() => toggleGenre(g.id)}
                  className={`relative aspect-[4/3] rounded-2xl p-4 text-left tactile transition-all animate-float-up ${
                    isSelected
                      ? "bg-foreground text-background shadow-knob scale-[0.98]"
                      : "glass shadow-neu text-foreground hover:bg-surface-2"
                  }`}
                  style={{ animationDelay: `${300 + i * 50}ms` }}
                >
                  <span className="text-3xl block mb-2">{g.emoji}</span>
                  <span className="font-bold">{g.label}</span>
                  
                  {isSelected && (
                    <div className="absolute top-3 right-3 h-6 w-6 rounded-full bg-led-green flex items-center justify-center shadow-neu text-background">
                      <Check className="h-4 w-4" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 mt-auto">
          <button
            onClick={handleFinish}
            disabled={selected.length < 3}
            className="w-full h-14 rounded-full bg-orange-grad font-bold shadow-knob disabled:opacity-50 disabled:grayscale transition-all tactile"
          >
            {selected.length < 3 ? `Pick ${3 - selected.length} more` : "Start Listening"}
          </button>
        </div>
      </div>
    </MobileFrame>
  );
}
