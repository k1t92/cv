import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { db, photos } from "@/db";
import { getAdmin } from "@/lib/auth";
import { processOriginal, variantKeys } from "@/lib/images";
import { fail, json, sameOrigin } from "@/lib/request";
import { storage } from "@/lib/storage";

export const maxDuration = 60;

/** Builds the previews again from the stored original. Titles, likes and order stay as they are. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req) || !(await getAdmin())) return fail("Нужно войти в админку", 403);
  const { id } = await params;
  const [old] = /^[0-9a-f-]{36}$/.test(id) ? await db.select().from(photos).where(eq(photos.id, id)) : [];
  if (!old) return fail("Фото не найдено", 404);
  try {
    const { date, ...info } = await processOriginal(id, await storage().read(old.originalKey));
    await db.update(photos).set({ ...info, date: old.date ?? date }).where(eq(photos.id, id));
  } catch (e) {
    console.error("[rebuild]", e);
    return fail("Не получилось пересобрать превью", 500);
  }
  revalidateTag("content", { expire: 0 });
  await storage().remove(variantKeys(old)).catch((e) => console.error("[rebuild] cleanup", e));
  return json({ id });
}
