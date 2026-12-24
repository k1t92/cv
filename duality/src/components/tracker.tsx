"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/track";

let first = true;

/** Page views and visible time per page. */
export function Tracker() {
  const path = usePathname();
  useEffect(() => {
    let ref: string | undefined = first ? "" : undefined;
    if (first && document.referrer && new URL(document.referrer).host !== location.host) ref = new URL(document.referrer).host;
    first = false;
    track("pageview", { path, ref });

    let since = document.hidden ? 0 : performance.now(), total = 0;
    const pause = () => { if (since) total += performance.now() - since; since = 0; };
    const flush = () => {
      pause();
      const seconds = Math.round(total / 1000);
      if (seconds > 0) track("leave", { path, seconds: Math.min(seconds, 3600) });
      total = 0;
    };
    const visibility = () => { if (document.hidden) flush(); else since = performance.now(); };
    document.addEventListener("visibilitychange", visibility);
    addEventListener("pagehide", flush);
    return () => { removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", visibility); flush(); };
  }, [path]);
  return null;
}
