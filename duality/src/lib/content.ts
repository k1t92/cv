import "server-only";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { albums, artists, db, photos } from "@/db";
import { getSettings } from "./settings";
import { MODEL_KINDS, PHOTO_KINDS, type Album, type Artist, type ArtistCard, type Photo, type World } from "./types";

const live = and(
  eq(photos.published, true),
  eq(albums.published, true),
  sql`${albums.kind} <> 'private'`,
  or(sql`${albums.artistId} is null`, eq(artists.published, true)),
)!;
const kindsOf = (w: World) => inArray(albums.kind, w === "photography" ? PHOTO_KINDS : MODEL_KINDS);

export const FEATURED_LIMIT = 24;

type Row = Omit<Photo, "world" | "downloadable"> & { allowDownload: boolean; albumAllowDownload: boolean };

export async function selectPhotos(where: SQL, order: SQL[] = [asc(photos.position), asc(photos.createdAt)], limit = 5000): Promise<Row[]> {
  return db
    .select({
      id: photos.id, title: photos.title, description: photos.description, alt: photos.alt,
      date: sql<string | null>`coalesce(${photos.date}, ${albums.date})::text`,
      place: sql<string>`coalesce(nullif(${photos.place}, ''), ${albums.place})`,
      width: photos.width, height: photos.height, version: photos.version, widths: photos.widths, blur: photos.blur,
      likes: photos.likes, allowDownload: photos.allowDownload, albumAllowDownload: albums.allowDownload,
      albumId: albums.id, albumTitle: albums.title, albumSlug: albums.slug, albumKind: albums.kind, category: albums.category,
      artistName: artists.name, artistSlug: artists.slug,
    })
    .from(photos)
    .innerJoin(albums, eq(albums.id, photos.albumId))
    .leftJoin(artists, eq(artists.id, albums.artistId))
    .where(where)
    .orderBy(...order)
    .limit(limit);
}

export async function present(rows: Row[]): Promise<Photo[]> {
  const { downloads } = await getSettings();
  return rows.map(({ allowDownload, albumAllowDownload, ...p }) => ({
    ...p,
    world: MODEL_KINDS.includes(p.albumKind) ? "modeling" : "photography",
    downloadable:
      p.albumKind === "private" ? albumAllowDownload : downloads === "all" || (downloads === "selected" && allowDownload),
  }));
}
const publicPhotos = async (where: SQL, order?: SQL[], limit?: number) => present(await selectPhotos(and(live, where)!, order, limit));

/** Cached until something changes in the admin panel (tag "content"); the TTL only refreshes like counts. */
const cached = <A extends unknown[], R>(name: string, fn: (...a: A) => Promise<R>) =>
  unstable_cache(fn, [name], { tags: ["content"], revalidate: 120 });

function group(list: (typeof albums.$inferSelect)[], all: Photo[]): Album[] {
  return list.map((a) => {
    const own = all.filter((p) => p.albumId === a.id);
    return {
      id: a.id, slug: a.slug, kind: a.kind, title: a.title, category: a.category, description: a.description,
      date: a.date, place: a.place, photos: own, cover: own.find((p) => p.id === a.coverPhotoId) ?? own[0] ?? null,
    };
  });
}

export const getArtists = cached("artists", async (): Promise<ArtistCard[]> => {
  const [list, all] = await Promise.all([
    db.select().from(artists).where(eq(artists.published, true)).orderBy(asc(artists.position), asc(artists.name)),
    publicPhotos(eq(albums.kind, "event"), [asc(albums.position), asc(photos.position)]),
  ]);
  return list.map((a) => {
    const own = all.filter((p) => p.artistSlug === a.slug);
    return {
      id: a.id, slug: a.slug, name: a.name, category: a.category, photoCount: own.length,
      albumCount: new Set(own.map((p) => p.albumId)).size, cover: own.find((p) => p.id === a.coverPhotoId) ?? own[0] ?? null,
    };
  });
});

export const getArtist = cached("artist", async (slug: string): Promise<Artist | null> => {
  const [a] = await db.select().from(artists).where(and(eq(artists.slug, slug), eq(artists.published, true)));
  if (!a) return null;
  const [list, all] = await Promise.all([
    db.select().from(albums).where(and(eq(albums.artistId, a.id), eq(albums.published, true))).orderBy(asc(albums.position), desc(albums.date)),
    publicPhotos(eq(albums.artistId, a.id)),
  ]);
  return {
    id: a.id, slug: a.slug, name: a.name, category: a.category, description: a.description,
    cover: all.find((p) => p.id === a.coverPhotoId) ?? all[0] ?? null,
    albums: group(list, all).filter((x) => x.photos.length),
  };
});

export const getAlbums = cached("albums", async (kind: "work" | "modeling" | "digitals"): Promise<Album[]> => {
  const [list, all] = await Promise.all([
    db.select().from(albums).where(and(eq(albums.kind, kind), eq(albums.published, true))).orderBy(asc(albums.position), desc(albums.date)),
    publicPhotos(eq(albums.kind, kind)),
  ]);
  return group(list, all).filter((x) => x.photos.length);
});

export const getAlbum = cached("album", async (kind: "work" | "modeling", slug: string): Promise<Album | null> => {
  const list = await db.select().from(albums).where(and(eq(albums.kind, kind), eq(albums.slug, slug), eq(albums.published, true)));
  return list[0] ? group(list, await publicPhotos(eq(albums.id, list[0].id)))[0] : null;
});

export const getFeatured = cached("featured", (world: World) =>
  publicPhotos(and(kindsOf(world), eq(photos.featured, true))!, [asc(photos.featuredPosition), asc(albums.position), asc(photos.position), asc(photos.id)], FEATURED_LIMIT));

/** Chosen hero photo, or the first featured / first available one. */
export const getHero = cached("hero", async (world: World, id: string | null): Promise<Photo | null> => {
  if (id) {
    const [chosen] = await publicPhotos(eq(photos.id, id));
    if (chosen) return chosen;
  }
  return (await publicPhotos(kindsOf(world), [desc(photos.featured), asc(photos.featuredPosition), asc(photos.position)], 1))[0] ?? null;
});

/** Keeps the order of `ids` and silently drops anything hidden or deleted. */
export async function getPhotosByIds(ids: string[]): Promise<Photo[]> {
  if (!ids.length) return [];
  const found = new Map((await publicPhotos(inArray(photos.id, ids))).map((p) => [p.id, p]));
  return ids.flatMap((id) => found.get(id) ?? []);
}

export type SearchParams = { q: string; world: World | null; category: string; from: string; to: string };
export async function searchPhotos({ q, world, category, from, to }: SearchParams) {
  const when = sql`coalesce(${photos.date}, ${albums.date})`;
  const words = q.split(/\s+/).filter(Boolean).slice(0, 6);
  const where = and(
    ...words.map((w) => {
      const like = `%${w.replace(/[\\%_]/g, "\\$&")}%`;
      return or(
        ilike(artists.name, like), ilike(artists.category, like), ilike(albums.title, like), ilike(albums.category, like),
        ilike(albums.place, like), ilike(photos.place, like), ilike(photos.title, like), sql`${when}::text like ${like}`,
      );
    }),
    world ? kindsOf(world) : undefined,
    category ? or(eq(albums.category, category), eq(artists.category, category)) : undefined,
    from ? sql`${when} >= ${from}::date` : undefined,
    to ? sql`${when} <= ${to}::date` : undefined,
  );
  return publicPhotos(where ?? sql`true`, [sql`${when} desc nulls last`, asc(photos.position)], 200);
}

export const getCategories = cached("categories", async () => {
  const [a, b] = await Promise.all([
    db.selectDistinct({ c: albums.category }).from(albums).where(and(eq(albums.published, true), sql`${albums.kind} <> 'private'`)),
    db.selectDistinct({ c: artists.category }).from(artists).where(eq(artists.published, true)),
  ]);
  return [...new Set([...a, ...b].map((x) => x.c).filter(Boolean))].sort();
});
