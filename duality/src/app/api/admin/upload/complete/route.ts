import { eq, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { db, photos } from "@/db";
import { getAdmin } from "@/lib/auth";
import { unsign } from "@/lib/crypto";
import { processOriginal, variantKeys } from "@/lib/images";
import { fail, json, sameOrigin } from "@/lib/request";
import { saveSettings } from "@/lib/save-settings";
import { getSettings } from "@/lib/settings";
import { maxUploadBytes, storage } from "@/lib/storage";
import type { UploadToken } from "../route";

export const maxDuration = 60;

/** Step 3: verify what actually arrived, build the previews, create the record. */
export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await getAdmin())) return fail("Нужно войти в админку", 403);
  const t = unsign<UploadToken>("upload", (await req.json().catch(() => null))?.token)?.payload;
  if (!t) return fail("Ссылка для загрузки устарела");
  // A repeated call must not delete the original of a photo that already exists.
  if ((await db.select({ id: photos.id }).from(photos).where(eq(photos.originalKey, t.key))).length) return json({ id: t.id });
  let data: Buffer;
  try { data = await storage().read(t.key); } catch { return fail("Файл не дошёл до хранилища", 404); }
  const reject = async (message: string, status = 415) => { await storage().remove([t.key]); return fail(message, status); };
  if (data.length > maxUploadBytes()) return reject("Файл слишком большой", 413);

  if (t.kind === "kit") {
    if (data.subarray(0, 5).toString("latin1") !== "%PDF-") return reject("Это не PDF");
    const old = (await getSettings()).mediaKit;
    await saveSettings({ mediaKit: { key: t.key, name: t.name.slice(0, 200), bytes: data.length } });
    if (old && old.key !== t.key) await storage().remove([old.key]);
    revalidateTag("content", { expire: 0 });
    return json({ id: t.id });
  }

  let info: Awaited<ReturnType<typeof processOriginal>>;
  try { info = await processOriginal(t.id, data); } catch (e) {
    console.error("[upload]", e);
    return reject((e as Error).message === "raw_without_preview" ? "Внутри RAW нет большого снимка. Экспортируй его в JPG" : "Файл повреждён или это не изображение");
  }
  const { date, ...rest } = info;
  const common = { ...rest, originalKey: t.key, originalName: t.name.slice(0, 200) };
  if (t.kind === "replace") {
    const [old] = await db.select().from(photos).where(eq(photos.id, t.id));
    if (!old) return reject("Фото уже удалено", 404);
    await db.update(photos).set({ ...common, demo: false, ...(old.demo ? { title: "", alt: "" } : {}) }).where(eq(photos.id, t.id));
    await storage().remove([old.originalKey, ...variantKeys(old)]);
  } else {
    await db.insert(photos).values({
      id: t.id, albumId: t.albumId!, date, ...common,
      position: sql`(select coalesce(max(${photos.position}), -1) + 1 from ${photos} where ${photos.albumId} = ${t.albumId!})` as unknown as number,
    });
  }
  revalidateTag("content", { expire: 0 });
  return json({ id: t.id, hasGps: rest.hasGps });
}
