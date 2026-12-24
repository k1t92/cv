import { describe, expect, it } from "vitest";
import { bookingSchema } from "@/lib/booking";
import { hashPassword, sign, unsign, verifyPassword } from "@/lib/crypto";
import { masonry } from "@/lib/masonry";
import { embeddedJpeg, isTiff } from "@/lib/raw";
import { sameOrigin } from "@/lib/request";
import { settingsSchema, withoutPlaceholders } from "@/lib/settings-schema";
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

describe("masonry", () => {
  const land = { width: 3000, height: 2000 }, port = { width: 2000, height: 3000 };
  const cells = (slot: { column: string; row: string }) => [slot.column, slot.row].map((v) => { const [a, , , n] = v.split(" "); return [+a, +a + +n]; });
  it("never lets photos overlap or leave the grid", () => {
    for (const cols of [[2], [2, 3], [3]])
      for (let n = 1; n < 30; n++) {
        const slots = masonry(Array.from({ length: n }, (_, i) => ((i * 7) % 5 < 2 ? port : land)), cols).map(cells);
        expect(slots).toHaveLength(n);
        slots.forEach(([c, r], i) => {
          expect(c[1]).toBeLessThanOrEqual(7);
          for (const [c2, r2] of slots.slice(i + 1)) expect(c[0] < c2[1] && c2[0] < c[1] && r[0] < r2[1] && r2[0] < r[1]).toBe(false);
        });
      }
  });
  it("fills the width when there are only two portraits", () => {
    expect(masonry([port, port], [2]).map((s) => s.column)).toEqual(["1 / span 3", "4 / span 3"]);
  });
});

describe("placeholders", () => {
  it("hides unfilled fields from visitors and keeps real text", () => {
    const s = withoutPlaceholders(settingsSchema.parse({ agency: "Agency [Paris]", photoIntro: "Shows. Replace this line in the admin panel." }));
    expect([s.surname, s.height, s.agency, s.photoIntro, s.name]).toEqual(["", "", "Agency [Paris]", "Shows.", "Erik"]);
  });
});

describe("camera RAW", () => {
  const jpeg = (w: number, h: number, sof = 0xc0, parts = 3) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, sof, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, parts, ...Array(12).fill(0)]);
  it("finds the largest ordinary JPEG and ignores sensor data", () => {
    const file = Buffer.concat([Buffer.from("49492a0008000000", "hex"), jpeg(640, 424), jpeg(9000, 9000, 0xc3), jpeg(5568, 3712), jpeg(1620, 1080), jpeg(8000, 8000, 0xc0, 1)]);
    expect(isTiff(file)).toBe(true);
    expect(embeddedJpeg(file)).toMatchObject({ width: 5568, height: 3712 });
    expect(embeddedJpeg(Buffer.from("49492a0008000000", "hex"))).toBeNull();
  });
});
