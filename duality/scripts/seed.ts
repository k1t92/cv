// Demo content: abstract placeholders only. Remove it from the admin panel or with `npm run db:clear-demo`.
import "./env";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { albums, artists, db, photos, settings } from "../src/db";
import { hashPassword } from "../src/lib/crypto";
import { processOriginal } from "../src/lib/images";
import { storage } from "../src/lib/storage";
import { placeholder } from "./placeholders";

if ((await db.select().from(photos).limit(1)).length) {
  console.log("There are photos in the database already, nothing seeded.");
  process.exit(0);
}

type Job = { albumId: string; world: "hell" | "heaven"; seed: number; shape: string; position: number; featured: boolean; prefix: string };
const SHAPES: Record<string, [number, number]> = { p: [1600, 2000], l: [2100, 1400], t: [1300, 1950], s: [1600, 1600], w: [2400, 1350] };
const jobs: Job[] = [];
let hell = 0, heaven = 0;

async function album(v: typeof albums.$inferInsert, shapes: string, featured: number[] = []) {
  const [a] = await db.insert(albums).values({ demo: true, ...v }).onConflictDoUpdate({ target: albums.slug, set: { title: v.title } }).returning();
  const dark = v.kind === "event" || v.kind === "work" || v.kind === "private";
  [...shapes].forEach((shape, i) => jobs.push({
    albumId: a.id, world: dark ? "hell" : "heaven", seed: dark ? ++hell : ++heaven, shape, position: i,
    featured: featured.includes(i), prefix: "Placeholder",
  }));
}
const artist = async (n: string, position: number, category: string) =>
  (await db.insert(artists).values({
    slug: `artist-${n}`, name: `Artist ${n}`, category, position, demo: true,
    description: "Demo artist. Rename it, write a few words about working together, or delete it in the admin panel.",
  }).returning())[0].id;

const a1 = await artist("01", 0, "Rock"), a2 = await artist("02", 1, "Electronic"), a3 = await artist("03", 2, "Indie");
const at = { place: "[Venue, City]" };
await album({ slug: "artist-01-concert-2026", kind: "event", artistId: a1, title: "Concert 2026", category: "Concert", date: "2026-05-16", position: 0, ...at }, "wptlps", [0, 2]);
await album({ slug: "artist-01-backstage", kind: "event", artistId: a1, title: "Backstage", category: "Backstage", date: "2026-05-16", position: 1, ...at }, "lps");
await album({ slug: "artist-01-portraits", kind: "event", artistId: a1, title: "Portraits", category: "Portrait", date: "2026-05-17", position: 2, ...at }, "pt", [1]);
await album({ slug: "artist-02-concert-2026", kind: "event", artistId: a2, title: "Concert 2026", category: "Concert", date: "2026-03-07", position: 0, ...at }, "lptp", [0]);
await album({ slug: "artist-02-backstage", kind: "event", artistId: a2, title: "Backstage", category: "Backstage", date: "2026-03-07", position: 1, ...at }, "ps");
await album({ slug: "artist-03-concert-2025", kind: "event", artistId: a3, title: "Concert 2025", category: "Concert", date: "2025-11-21", position: 0, ...at }, "tlpl", [0]);
await album({ slug: "festival-notes", kind: "work", title: "Festival notes", category: "Festival", date: "2025-08-02", position: 0, ...at }, "lpsl", [1]);
await album({ slug: "editorial", kind: "modeling", title: "Editorial", category: "Editorial", position: 0 }, "ptlps", [0, 2]);
await album({ slug: "fashion", kind: "modeling", title: "Fashion", category: "Fashion", position: 1 }, "tpps", [0, 1]);
await album({ slug: "commercial", kind: "modeling", title: "Commercial", category: "Commercial", position: 2 }, "lpp", [0, 1]);
await album({ slug: "digitals", kind: "digitals", title: "Digitals", demo: false }, "pppp");
await album({ slug: "client-preview", kind: "private", title: "Client preview", description: "Demo private gallery.", passwordHash: await hashPassword("demo-gallery") }, "lps");

const ext = "jpg";
let done = 0;
async function worker() {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const id = randomUUID();
    const [w, h] = SHAPES[j.shape];
    const file = await placeholder(j.world, j.seed, w, h);
    const key = `originals/${id}/placeholder.${ext}`;
    await storage().put(key, file, "image/jpeg");
    const { date: _date, ...info } = await processOriginal(id, file);
    const n = String(j.seed).padStart(2, "0");
    await db.insert(photos).values({
      id, albumId: j.albumId, position: j.position, featured: j.featured, allowDownload: true, demo: true, originalKey: key,
      originalName: `placeholder-${n}.${ext}`, title: `${j.prefix} ${n}`,
      alt: j.world === "hell" ? "Abstract placeholder: stage light in smoke" : "Abstract placeholder: studio light on pale surfaces", ...info,
    });
    process.stdout.write(`\r${++done} images`);
  }
}
await Promise.all(Array.from({ length: 6 }, worker));

const pick = async (slug: string, position: number) =>
  (await db.select({ id: photos.id }).from(photos).innerJoin(albums, eq(albums.id, photos.albumId))
    .where(sql`${albums.slug} = ${slug} and ${photos.position} = ${position}`))[0]?.id ?? null;
const data = {
  photoHero: await pick("artist-01-concert-2026", 0), modelHero: await pick("editorial", 0),
  pressPhotos: [await pick("editorial", 1), await pick("fashion", 1), await pick("artist-02-concert-2026", 1)],
  socials: [{ label: "Instagram", url: "https://www.instagram.com/" }, { label: "TikTok", url: "https://www.tiktok.com/" }],
};
await db.insert(settings).values({ id: 1, data }).onConflictDoUpdate({ target: settings.id, set: { data: sql`${settings.data} || ${JSON.stringify(data)}::jsonb` } });
console.log('\n✓ Demo content added. Private gallery: /g/client-preview, password "demo-gallery"');
process.exit(0);
