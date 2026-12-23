import type { World as W } from "@/lib/types";

export function World({ world, children }: { world: W; children: React.ReactNode }) {
  return (
    <div data-world={world === "photography" ? "hell" : "heaven"} data-cursor-zone className="relative flex min-h-dvh flex-col [&>main]:grow">
      <a href="#main" className="sr-only z-50 bg-fg p-3 text-bg focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      {children}
    </div>
  );
}
