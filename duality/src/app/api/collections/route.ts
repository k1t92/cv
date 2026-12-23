import { z } from "zod";
import { db, favoriteCollectionItems, favoriteCollections } from "@/db";
import { getPhotosByIds } from "@/lib/content";
import { randomToken } from "@/lib/crypto";
import { allow } from "@/lib/rate-limit";
import { clientKey, fail, json, sameOrigin } from "@/lib/request";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("forbidden", 403);
  if (!(await allow(`share:${clientKey(req.headers)}`, 20, 3600))) return fail("slow_down", 429);
  const body = z.object({ ids: z.array(z.uuid()).min(1).max(200) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("invalid");
  const found = await getPhotosByIds([...new Set(body.data.ids)]);
  if (!found.length) return fail("empty");
  const id = randomToken(9);
  await db.transaction(async (tx) => {
    await tx.insert(favoriteCollections).values({ id });
    await tx.insert(favoriteCollectionItems).values(found.map((p, position) => ({ collectionId: id, photoId: p.id, position })));
  });
  return json({ id });
}
