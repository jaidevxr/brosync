import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { ThemeProvider } from "@/components/ThemeProvider";
import appCss from "../styles.css?url";
import { PlayerProvider } from "@/components/player/PlayerProvider";
import { RoomProvider } from "@/components/RoomProvider";
import { AuthProvider, useAuth } from "@/components/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground font-display">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          Track not found
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for is off the record.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-orange-grad px-6 py-2.5 text-sm font-semibold text-primary-foreground tactile shadow-knob"
          >
            Back to BROSYNC
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong. Try again.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="rounded-full bg-orange-grad px-5 py-2 text-sm font-semibold text-primary-foreground tactile shadow-knob"
          >
            Try again
          </button>
          <a
            href="/"
            className="rounded-full border border-border px-5 py-2 text-sm font-medium tactile"
          >
            Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        {
          name: "viewport",
          content:
            "width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no",
        },
        { name: "theme-color", content: "#0a0a09" },
        { title: "BROSYNC — Listen Together" },
        {
          name: "description",
          content:
            "Premium retro-futuristic social music player. Sync rooms, cassette & vinyl modes, vibe with friends.",
        },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        {
          rel: "preconnect",
          href: "https://fonts.gstatic.com",
          crossOrigin: "anonymous",
        },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap",
        },
      ],
    }),
    shellComponent: RootShell,
    component: RootComponent,
    notFoundComponent: NotFoundComponent,
    errorComponent: ErrorComponent,
  },
);

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      router.invalidate();
    });
    return () => subscription.unsubscribe();
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark">
        <AuthProvider>
          <PlayerProvider>
            <RoomProvider>
              <AuthGate />
              <Toaster position="top-center" />
            </RoomProvider>
          </PlayerProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function AuthGate() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const location = useRouterState({ select: (s) => s.location });
  const isLoginPage = location.pathname === "/login";
  const isCallbackPage = location.pathname === "/callback";
  const isGuest = typeof window !== "undefined" && sessionStorage.getItem("brosync_guest") === "true";

  useEffect(() => {
    if (!loading && !user && !isGuest && !isLoginPage && !isCallbackPage) {
      router.navigate({ to: "/login" });
    }
  }, [user, loading, isGuest, isLoginPage, isCallbackPage, router]);

  // Show nothing while checking auth (prevents flash)
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-led-orange border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <Outlet />;
}

