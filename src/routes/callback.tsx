import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/callback")({
  component: CallbackPage,
});

function CallbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Spotify implicit grant returns tokens in the URL hash like #access_token=123&...
    const hash = window.location.hash;
    if (hash) {
      const params = new URLSearchParams(hash.substring(1));
      const accessToken = params.get("access_token");
      if (accessToken) {
        localStorage.setItem("spotify_access_token", accessToken);
        // Clean the URL and go to library
        navigate({ to: "/library", replace: true });
      }
    } else {
      navigate({ to: "/settings", replace: true });
    }
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-4 border-spotify border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground font-mono uppercase tracking-widest text-sm">Authenticating Spotify...</p>
      </div>
    </div>
  );
}
