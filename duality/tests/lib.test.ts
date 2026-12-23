import { describe, expect, it } from "vitest";
import { bookingSchema } from "@/lib/booking";
import { hashPassword, sign, unsign, verifyPassword } from "@/lib/crypto";
import { sameOrigin } from "@/lib/request";
import { settingsSchema } from "@/lib/settings-schema";
import { downloadName, slugify } from "@/lib/slug";

describe("slugs and file names", () => {
  it("transliterates Cyrillic and Polish", () => {
    expect(slugify("Группа «Ночь»")).toBe("gruppa-noch");
    expect(slugify("Żółć Łódź")).toBe("zolc-lodz");
    expect(slugify("!!!")).toBe("untitled");
  });
  it("names downloads readably", () => expect(downloadName(["Erik", null, "Concert 2026", "Фото 1"], "jpg")).toBe("erik-concert-2026-foto-1.jpg"));
});
describe("signed tokens", () => {
  it("round-trips, and rejects tampering, other purposes and expiry", () => {
    const t = sign("a", { x: 1 }, 60);
    expect(unsign<{ x: number }>("a", t)?.payload.x).toBe(1);
    expect(unsign("b", t)).toBeNull();
    expect(unsign("a", `x${t}`)).toBeNull();
    expect(unsign("a", sign("a", 1, -1))).toBeNull();
    expect(unsign("a", "garbage")).toBeNull();
  });
});
it("hashes passwords", async () => {
  const h = await hashPassword("correct horse battery");
  expect(await verifyPassword("correct horse battery", h)).toBe(true);
  expect(await verifyPassword("wrong", h)).toBe(false);
});
it("only accepts same-origin requests", () => {
  const r = (h: Record<string, string>) => sameOrigin(new Request("https://e.com/api", { headers: h }));
  expect(r({ "sec-fetch-site": "same-origin" })).toBe(true);
  expect(r({ "sec-fetch-site": "cross-site", origin: "https://e.com", host: "e.com" })).toBe(false);
  expect(r({ origin: "https://evil.com", host: "e.com" })).toBe(false);
  expect(r({ origin: "https://e.com", host: "e.com" })).toBe(true);
  expect(r({})).toBe(false);
});
it("validates bookings per role", () => {
  const base = { name: "A", company: "", email: "a@b.co", artist: "X", date: "", location: "Y", collaboration: "", budget: "", message: "Hello there, friend" };
  expect(bookingSchema("photographer").safeParse(base).success).toBe(true);
  expect(bookingSchema("photographer").safeParse({ ...base, artist: "" }).success).toBe(false);
  expect(bookingSchema("photographer").safeParse({ ...base, email: "nope" }).success).toBe(false);
  expect(bookingSchema("photographer").safeParse({ ...base, collaboration: "injected" }).success).toBe(false);
});
it("never lets a script URL into the social links", () => {
  expect(settingsSchema.parse({ socials: [{ label: "x", url: "javascript:alert(1)" }] }).socials).toEqual([]);
});
