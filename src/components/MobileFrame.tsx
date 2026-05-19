import { type ReactNode } from "react";

/**
 * Constrains content to a mobile-first column.
 * The whole app is built mobile-first; on desktop we just center
 * a phone-width column so the design reads correctly in the preview.
 */
export function MobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full flex justify-center bg-background">
      <div className="relative w-full max-w-[480px] min-h-screen overflow-x-hidden flex flex-col">
        {children}
      </div>
    </div>
  );
}
