import { and, eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, photoLikes, photos } from "@/db";
import { photoAccess } from "@/lib/access";
import { isHttps } from "@/lib/auth";
import { hmac, randomToken } from "@/lib/crypto";
import { recordEvent } from "@/lib/events";
import { allow } from "@/lib/rate-limit";
import { clientKey, fail, json, sameOrigin } from "@/lib/request";

/**
 * One like per browser (random cookie, set only when someone likes something) plus a cap of
 * 3 likes per photo and 120 per hour from one network, so clearing cookies gets you almost nowhere.
 */
async function handle(req: Request, id: string, on: boolean) {
  if (!sameOrigin(req)) return fail("forbidden", 403);
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("not_found", 404);
  const ip = clientKey(req.headers);
  if (!(await allow(`like:${ip}`, 120, 3600))) return fail("slow_down", 429);
  if (!(await photoAccess(id))?.view) return fail("not_found", 404);

  const jar = await cookies();
  let token = jar.get("erik_like")?.value;
  if (!token) {
    if (!on) return fail("not_liked", 409);
    token = randomToken(16);
    jar.set("erik_like", token, { httpOnly: true, sameSite: "lax", secure: isHttps(), path: "/", maxAge: 365 * 86400 });
  }
  const visitorHash = hmac(`like:${token}`);
  const mine = and(eq(photoLikes.photoId, id), eq(photoLikes.visitorHash, visitorHash));
  if (on && !(await db.select({ x: photoLikes.photoId }).from(photoLikes).where(mine)).length && !(await allow(`like:${ip}:${id}`, 3, 86400)))
    return fail("slow_down", 429);

  const { likes, changed } = await db.transaction(async (tx) => {
    const rows = on
      ? await tx.insert(photoLikes).values({ photoId: id, visitorHash }).onConflictDoNothing().returning()
      : await tx.delete(photoLikes).where(mine).returning();
    const delta = rows.length ? (on ? 1 : -1) : 0;
    const [p] = await tx.update(photos).set({ likes: sql`greatest(0, ${photos.likes} + ${delta})` }).where(eq(photos.id, id)).returning({ likes: photos.likes });
    return { likes: p.likes, changed: delta };
  });
  if (changed > 0) await recordEvent({ type: "like", photoId: id });
  return json({ likes });
}
type Ctx = { params: Promise<{ id: string }> };
export const PUT = async (req: Request, { params }: Ctx) => handle(req, (await params).id, true);
export const DELETE = async (req: Request, { params }: Ctx) => handle(req, (await params).id, false);
