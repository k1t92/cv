import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { albums, artists, db, photos } from "@/db";
import { getAdmin } from "./auth";
import { sign, unsign } from "./crypto";
import { isHttps } from "./auth";
import { getSettings } from "./settings";

const cookieName = (albumId: string) => `g_${albumId.slice(0, 8)}`;

/** The password hash is part of the token, so changing the password locks everyone out again. */
export async function unlockGallery(album: { id: string; passwordHash: string | null }) {
  (await cookies()).set(cookieName(album.id), sign("gallery", `${album.id}:${album.passwordHash}`, 7 * 86400), {
    httpOnly: true, sameSite: "lax", secure: isHttps(), path: "/", maxAge: 7 * 86400,
  });
}

export async function hasGalleryAccess(album: { id: string; passwordHash: string | null; expiresAt: string | null; published: boolean }) {
  if (!album.published || isExpired(album.expiresAt)) return false;
  const token = unsign<string>("gallery", (await cookies()).get(cookieName(album.id))?.value);
  return token?.payload === `${album.id}:${album.passwordHash}`;
}
export const isExpired = (d: string | null) => !!d && d < new Date().toISOString().slice(0, 10);

/** The single place that decides who may see or download a photo. */
export async function photoAccess(id: string) {
  const [row] = await db
    .select({ photo: photos, album: albums, artistPublished: artists.published, artistName: artists.name, artistId: artists.id })
    .from(photos)
    .innerJoin(albums, eq(albums.id, photos.albumId))
    .leftJoin(artists, eq(artists.id, albums.artistId))
    .where(eq(photos.id, id));
  if (!row) return null;
  const { photo, album } = row;
  const isPublic = photo.published && album.published && album.kind !== "private" && row.artistPublished !== false;
  let view = isPublic;
  if (!view && album.kind === "private" && photo.published) view = await hasGalleryAccess(album);
  const admin = !view && !!(await getAdmin());
  let download = admin;
  if (view) {
    if (album.kind === "private") download = album.allowDownload;
    else {
      const mode = (await getSettings()).downloads;
      download = mode === "all" || (mode === "selected" && photo.allowDownload);
    }
    download ||= !!(await getAdmin());
  }
  return { ...row, isPublic, view: view || admin, download };
}
