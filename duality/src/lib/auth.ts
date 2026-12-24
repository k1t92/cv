import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { adminSessions, adminUsers, db } from "@/db";
import { randomToken, sha256 } from "./crypto";

const COOKIE = "erik_admin";
const DAYS = 14;

export async function createSession(userId: string) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + DAYS * 86400_000);
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));
  await db.insert(adminSessions).values({ tokenHash: sha256(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: isHttps(), path: "/", expires: expiresAt,
  });
}

export const isHttps = () => (process.env.SITE_URL ?? "").startsWith("https://");

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(adminSessions).where(eq(adminSessions.tokenHash, sha256(token)));
  jar.delete(COOKIE);
}

export const getAdmin = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ id: adminUsers.id, email: adminUsers.email })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .where(and(eq(adminSessions.tokenHash, sha256(token)), gt(adminSessions.expiresAt, new Date())));
  return row ?? null;
});

/** Call first in every admin page and every admin action. */
export async function requireAdmin() {
  return (await getAdmin()) ?? redirect("/admin/login");
}
