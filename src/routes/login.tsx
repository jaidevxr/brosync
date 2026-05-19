import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MobileFrame } from "@/components/MobileFrame";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [{ title: "BROSYNC — Sign in" }],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/" });
  }, [user, loading, navigate]);

  const signIn = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) {
        toast.error("Sign-in failed", { description: error.message });
        setBusy(false);
      }
    } catch (e) {
      toast.error("Sign-in failed");
      setBusy(false);
    }
  };

  return (
    <MobileFrame>
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, oklch(0.32 0.16 50), oklch(0.06 0 0) 65%)",
        }}
      />
      <div className="absolute inset-0 -z-10 noise" />

      <div className="flex-1 flex flex-col px-7 pt-20">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <div className="h-10 w-10 rounded-2xl bg-orange-grad shadow-knob flex items-center justify-center">
              <span className="font-display font-black text-primary-foreground">
                B
              </span>
            </div>
            <span className="font-display font-bold text-lg tracking-tight">
              BROSYNC
            </span>
          </div>

          <h1 className="mt-16 text-4xl font-bold font-display leading-[1.05]">
            Music feels better{" "}
            <span className="bg-orange-grad bg-clip-text text-transparent">
              together.
            </span>
          </h1>
          <p className="mt-4 text-sm text-muted-foreground leading-relaxed max-w-xs">
            Stream, import your playlists, and listen in sync with friends.
            Cassette and vinyl modes included.
          </p>

          {/* Floating cassette preview */}
          <div className="mt-12 relative h-44">
            <div
              className="absolute left-1/2 -translate-x-1/2 w-72 aspect-[16/10] rounded-2xl bg-cassette shadow-card-premium border border-border noise rotate-[-4deg]"
              style={{
                backgroundImage:
                  "linear-gradient(160deg, oklch(0.32 0.14 55), oklch(0.1 0 0))",
              }}
            >
              <div className="absolute inset-x-5 top-4 h-10 rounded bg-cream/95 flex items-center px-3 shadow-neu-press">
                <span className="text-[10px] font-mono uppercase tracking-widest text-graphite">
                  BROSYNC · MIX 01
                </span>
              </div>
              <div className="absolute inset-x-4 bottom-4 h-[40%] rounded-xl bg-background/80 shadow-neu-press flex items-center justify-around">
                <div className="relative h-12 w-12 rounded-full bg-metal shadow-knob animate-reel">
                  <div className="absolute inset-0 rounded-full border-2 border-dashed border-foreground/30" />
                </div>
                <div className="flex-1 mx-3 h-1 bg-cream/30 rounded-full" />
                <div className="relative h-12 w-12 rounded-full bg-metal shadow-knob animate-reel">
                  <div className="absolute inset-0 rounded-full border-2 border-dashed border-foreground/30" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="pb-10 space-y-3">
          <button
            disabled={busy}
            onClick={signIn}
            className="w-full h-14 rounded-2xl bg-foreground text-background font-semibold flex items-center justify-center gap-3 tactile shadow-knob disabled:opacity-60"
          >
            <GoogleMark />
            {busy ? "Connecting…" : "Continue with Google"}
          </button>
          <button
            onClick={() => {
              sessionStorage.setItem("brosync_guest", "true");
              navigate({ to: "/" });
            }}
            className="w-full h-12 rounded-2xl text-sm font-medium text-muted-foreground tactile"
          >
            Explore as guest
          </button>
          <p className="text-[11px] text-center text-muted-foreground mt-2 leading-relaxed">
            By continuing you agree to the Terms & Privacy policy.
          </p>
        </div>
      </div>
    </MobileFrame>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.8 32.4 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.7 1.1 7.8 3l5.7-5.7C33.9 6 29.2 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3 0 5.7 1.1 7.8 3l5.7-5.7C33.9 6 29.2 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.4-4.5 2.4-7.2 2.4-5.2 0-9.7-3.6-11.3-8.5l-6.5 5C9.6 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l6.2 5.2C41.4 35.6 44 30.3 44 24c0-1.3-.1-2.3-.4-3.5z"/>
    </svg>
  );
}
