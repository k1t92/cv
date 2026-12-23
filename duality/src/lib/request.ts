import "server-only";
import { headers } from "next/headers";
import { hmac } from "./crypto";

/** The address is only ever used as a salted hash that changes daily; it is never stored in clear. */
export function clientKey(h: Headers) {
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  return hmac(`ip:${new Date().toISOString().slice(0, 10)}:${ip}`).slice(0, 24);
}
export const currentClientKey = async () => clientKey(await headers());

/** CSRF guard for route handlers (Server Actions already have one built in). */
export function sameOrigin(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return !!origin && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const fail = (error: string, status = 400) => json({ error }, status);
