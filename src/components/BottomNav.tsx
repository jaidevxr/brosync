import { Link, useLocation } from "@tanstack/react-router";
import { Home, Search, Library, Radio, User } from "lucide-react";

const items = [
  { to: "/", label: "Home", Icon: Home },
  { to: "/search", label: "Search", Icon: Search },
  { to: "/library", label: "Library", Icon: Library },
  { to: "/rooms", label: "Rooms", Icon: Radio },
  { to: "/profile", label: "You", Icon: User },
] as const;

export function BottomNav() {
  const loc = useLocation();
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-40 px-3 pb-3 pt-2 glass-top border-t border-border/50">
      <ul className="flex items-center justify-between gap-1">
        {items.map(({ to, label, Icon }) => {
          const active =
            to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(to);
          return (
            <li key={to} className="flex-1">
              <Link
                to={to}
                className="relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl tactile group"
              >
                {active && (
                  <span className="absolute -top-1 h-1 w-6 rounded-full bg-orange-grad glow-orange transition-all duration-300" />
                )}
                <Icon
                  className={`h-5 w-5 transition-all duration-200 ${active ? "text-foreground scale-110" : "text-muted-foreground group-hover:text-foreground/70"}`}
                  strokeWidth={active ? 2.5 : 1.8}
                />
                <span
                  className={`text-[10px] font-medium tracking-wide transition-colors duration-200 ${active ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
