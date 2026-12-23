import "server-only";
import { lt, sql } from "drizzle-orm";
import { db, rateLimits } from "@/db";

/** Fixed window stored in Postgres, so it holds across serverless instances. Returns false when over the limit. */
export async function allow(key: string, limit: number, windowSeconds: number) {
  const reset = sql`now() + make_interval(secs => ${windowSeconds})`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt: reset as unknown as Date })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} < now() then ${reset} else ${rateLimits.resetAt} end`,
      },
    })
    .returning({ count: rateLimits.count });
  if (Math.random() < 0.01) await db.delete(rateLimits).where(lt(rateLimits.resetAt, sql`now()`));
  return row.count <= limit;
}
