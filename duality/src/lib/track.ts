import type { EventType } from "@/db/schema";

export const CONSENT_COOKIE = "erik_consent";
/** all: with visitor id · anon: counters without any id · off: nothing · null: not asked yet (treated as anon) */
export type Consent = "all" | "anon" | "off" | null;

export function readConsent(): Consent {
  const v = document.cookie.match(/(?:^|; )erik_consent=(\w+)/)?.[1];
  return v === "all" || v === "anon" || v === "off" ? v : null;
}
const optedOut = () =>
  readConsent() === "off" || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true || navigator.doNotTrack === "1";

export function track(type: Exclude<EventType, "like" | "download">, data: { path?: string; photoId?: string; seconds?: number; ref?: string } = {}) {
  if (optedOut()) return;
  const body = JSON.stringify({ type, path: data.path ?? location.pathname, ...data });
  if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" })))
    fetch("/api/events", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
}
