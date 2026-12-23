import "server-only";
import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";
import { albums, analyticsEvents, db, photos, type EventType } from "@/db";
import { getAdmin, isHttps } from "./auth";
import { randomToken } from "./crypto";
import { clientKey } from "./request";
import { allow } from "./rate-limit";
import { MODEL_KINDS } from "./types";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl|wget|python|monitor/i;
export const parseBrowser = (ua: string) =>
  /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Instagram|FBAN|FBAV|TikTok|musical_ly/.test(ua) ? "In-app browser" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Other";
export const parseDevice = (ua: string) =>
  /iPad|Tablet|Android(?!.*Mobile)/.test(ua) ? "Tablet" : /Mobi|iPhone|Android/.test(ua) ? "Mobile" : "Desktop";
export function parseSource(ref: string | undefined) {
  const host = (ref ?? "").toLowerCase().replace(/^www\./, "").slice(0, 100);
  if (!host) return "Direct";
  const known: [RegExp, string][] = [[/instagram/, "Instagram"], [/tiktok/, "TikTok"], [/facebook|^fb\./, "Facebook"], [/google\./, "Google"], [/^t\.me|telegram/, "Telegram"], [/bing\./, "Bing"], [/duckduckgo/, "DuckDuckGo"], [/^t\.co$|twitter|^x\.com/, "X"], [/yandex/, "Yandex"], [/youtube/, "YouTube"], [/linkedin/, "LinkedIn"]];
  return known.find(([r]) => r.test(host))?.[1] ?? host;
}

type Input = { type: EventType; path?: string; photoId?: string; seconds?: number; ref?: string };

/** Records one event. Without consent the row has no identifier of any kind. */
export async function recordEvent(e: Input) {
  const h = await headers();
  const jar = await cookies();
  const ua = h.get("user-agent") ?? "";
  const consent = jar.get("erik_consent")?.value;
  if (!ua || BOT.test(ua) || consent === "off" || h.get("sec-gpc") === "1" || h.get("dnt") === "1") return;
  if (await getAdmin()) return; // the owner's own visits would skew the numbers
  if (!(await allow(`ev:${clientKey(h)}`, 600, 600))) return;

  let visitorId: string | null = null, sessionId: string | null = null;
  if (consent === "all") {
    visitorId = jar.get("erik_vid")?.value ?? null;
    sessionId = jar.get("erik_sid")?.value ?? null;
    if (!sessionId) sessionId = `${visitorId ? "r" : "n"}-${randomToken(12)}`; // r = has been here before
    visitorId ??= randomToken(16);
    const base = { httpOnly: true, sameSite: "lax" as const, secure: isHttps(), path: "/" };
    if (!jar.has("erik_vid")) jar.set("erik_vid", visitorId, { ...base, maxAge: 180 * 86400 });
    jar.set("erik_sid", sessionId, { ...base, maxAge: 30 * 60 });
  }
  const path = (e.path ?? "").split("?")[0].slice(0, 200);
  let world: "photography" | "modeling" | "other" = path.startsWith("/photography") ? "photography" : path.startsWith("/modeling") ? "modeling" : "other";
  let ids: { photoId?: string; albumId?: string; artistId?: string | null } = {};
  if (e.photoId) {
    const [p] = await db.select({ albumId: albums.id, artistId: albums.artistId, kind: albums.kind })
      .from(photos).innerJoin(albums, eq(albums.id, photos.albumId)).where(eq(photos.id, e.photoId));
    if (!p) return;
    ids = { photoId: e.photoId, albumId: p.albumId, artistId: p.artistId };
    world = p.kind === "private" ? "other" : MODEL_KINDS.includes(p.kind) ? "modeling" : "photography";
  }
  await db.insert(analyticsEvents).values({
    type: e.type, path, world, ...ids, visitorId, sessionId, returning: !!sessionId?.startsWith("r-"), seconds: e.seconds,
    source: e.type === "pageview" && e.ref !== undefined ? parseSource(e.ref) : "",
    device: parseDevice(ua), browser: parseBrowser(ua),
    country: (h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry") ?? "").slice(0, 2),
  });
}
