import "server-only";
import { asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { albums, artists, db, photos, type AlbumKind } from "@/db";
import type { FeaturedItem } from "@/components/admin/featured";
import type { Item } from "@/components/admin/list";
import { formatDate } from "./format";

const thumb = (p?: { id: string; version: string }) => (p ? `/media/${p.id}/${p.version}-480.webp` : null);
export const plural = (n: number) => `${n} фото`;

async function covers(where = sql`true`) {
  return db.select({ id: photos.id, version: photos.version, albumId: photos.albumId, artistId: albums.artistId })
    .from(photos).innerJoin(albums, eq(albums.id, photos.albumId)).where(where).orderBy(asc(albums.position), asc(photos.position));
}
export async function artistItems(): Promise<Item[]> {
  const [list, all] = await Promise.all([db.select().from(artists).orderBy(asc(artists.position), asc(artists.name)), covers(eq(albums.kind, "event"))]);
  return list.map((a) => {
    const own = all.filter((p) => p.artistId === a.id);
    return { id: a.id, href: `/admin/artists/${a.id}`, title: a.name, note: [a.category, plural(own.length)].filter(Boolean).join(" · "), image: thumb(own.find((p) => p.id === a.coverPhotoId) ?? own[0]), published: a.published };
  });
}
export async function albumItems(where: { kind: AlbumKind } | { artistId: string }): Promise<Item[]> {
  const cond = "kind" in where ? eq(albums.kind, where.kind) : eq(albums.artistId, where.artistId);
  const list = await db.select().from(albums).where(cond).orderBy(asc(albums.position), desc(albums.date));
  const all = list.length ? await covers(inArray(albums.id, list.map((a) => a.id))) : [];
  return list.map((a) => {
    const own = all.filter((p) => p.albumId === a.id);
    return { id: a.id, href: `/admin/albums/${a.id}`, title: a.title, note: [plural(own.length), formatDate(a.date), a.place].filter(Boolean).join(" · "), image: thumb(own.find((p) => p.id === a.coverPhotoId) ?? own[0]), published: a.published };
  });
}
export async function allCategories() {
  const [a, b] = await Promise.all([db.selectDistinct({ c: albums.category }).from(albums), db.selectDistinct({ c: artists.category }).from(artists)]);
  return [...new Set([...a, ...b].map((x) => x.c).filter(Boolean))].sort();
}
const GROUP: Record<AlbumKind, string> = { event: "", work: "Другие работы", modeling: "Моделинг", digitals: "Digitals", private: "Закрытые" };
export async function albumOptions() {
  const rows = await db.select({ id: albums.id, title: albums.title, kind: albums.kind, artist: artists.name }).from(albums).leftJoin(artists, eq(artists.id, albums.artistId)).orderBy(albums.kind, artists.position, albums.position);
  return rows.map((r) => ({ id: r.id, label: `${r.artist ?? GROUP[r.kind]} / ${r.title}` }));
}

/** Every photo that may appear in Selected Works; hidden ones are marked so it is clear why they do not show. */
export async function featuredItems() {
  const rows = await db.select({
    id: photos.id, version: photos.version, title: photos.title, name: photos.originalName, kind: albums.kind, albumId: albums.id, album: albums.title, artist: artists.name,
    featured: photos.featured, shown: sql<boolean>`${photos.published} and ${albums.published} and coalesce(${artists.published}, true)`,
  }).from(photos).innerJoin(albums, eq(albums.id, photos.albumId)).leftJoin(artists, eq(artists.id, albums.artistId))
    .where(ne(albums.kind, "private")).orderBy(asc(photos.featuredPosition), asc(albums.position), asc(photos.position), asc(photos.id));
  return rows.map((r) => ({
    model: r.kind === "modeling" || r.kind === "digitals", featured: r.featured,
    item: { id: r.id, title: r.title || r.name, owner: r.artist ? `${r.artist} / ${r.album}` : r.album, href: `/admin/albums/${r.albumId}`, image: thumb(r)!, shown: r.shown } satisfies FeaturedItem,
  }));
}
