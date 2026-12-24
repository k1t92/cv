"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { albums, db } from "@/db";
import { isExpired, unlockGallery } from "@/lib/access";
import { verifyPassword } from "@/lib/crypto";
import { allow } from "@/lib/rate-limit";
import { currentClientKey } from "@/lib/request";

export async function openGallery(slug: string, _: string, form: FormData): Promise<string> {
  if (!(await allow(`gallery:${await currentClientKey()}`, 10, 600))) return "Too many attempts. Please try again in ten minutes.";
  const [album] = await db.select().from(albums).where(and(eq(albums.slug, slug), eq(albums.kind, "private"), eq(albums.published, true)));
  const ok = album?.passwordHash && !isExpired(album.expiresAt) && (await verifyPassword(String(form.get("password") ?? "").slice(0, 200), album.passwordHash));
  if (!ok) return "That password does not open this gallery.";
  await unlockGallery(album);
  redirect(`/g/${slug}`);
}
