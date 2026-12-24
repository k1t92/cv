import { eq, inArray, sql } from "drizzle-orm";
import { albums, artists, db, photos } from "@/db";
import { variantKeys } from "./images";
import { storage } from "./storage";

/** Deletes photo rows together with every file that belongs to them. */
export async function deletePhotos(ids: string[]) {
  if (!ids.length) return;
  const rows = await db.delete(photos).where(inArray(photos.id, ids)).returning();
  await storage().remove(rows.flatMap((p) => [p.originalKey, ...variantKeys(p)]));
}

/** Removes demo photos, then demo albums and artists that hold nothing of the owner's. */
export async function clearDemo() {
  const rows = await db.select({ id: photos.id }).from(photos).where(eq(photos.demo, true));
  await deletePhotos(rows.map((r) => r.id));
  await db.delete(albums).where(sql`${albums.demo} and not exists (select 1 from ${photos} where ${photos.albumId} = ${albums.id})`);
  await db.delete(artists).where(sql`${artists.demo} and not exists (select 1 from ${albums} where ${albums.artistId} = ${artists.id})`);
  return rows.length;
}
