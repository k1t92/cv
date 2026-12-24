import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { albums, db, photos } from "@/db";
import { getAdmin } from "@/lib/auth";
import { sign } from "@/lib/crypto";
import { EXT } from "@/lib/images";
import { fail, json, sameOrigin } from "@/lib/request";
import { maxUploadBytes, storage } from "@/lib/storage";

export type UploadToken = { kind: "photo" | "replace" | "kit"; id: string; key: string; type: string; name: string; albumId?: string };
const schema = z.object({
  kind: z.enum(["photo", "replace", "kit"]), target: z.uuid().optional(), name: z.string().min(1).max(300), type: z.string().max(100), size: z.number().positive(),
});

/** Step 1: check the request and tell the browser where to send the original. */
export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await getAdmin())) return fail("Нужно войти в админку", 403);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Некорректный запрос");
  const { kind, target, name, type, size } = p.data;
  if (size > maxUploadBytes()) return fail(`Файл больше ${maxUploadBytes() / 1048576} МБ`, 413);
  const ext = kind === "kit" ? (type === "application/pdf" ? "pdf" : null) : (/\.(nef|arw|cr2|dng)$/i.exec(name)?.[1].toLowerCase() ?? EXT[type]);
  if (!ext) return fail(kind === "kit" ? "Нужен файл PDF" : "Подходят JPG, PNG, WebP, TIFF, AVIF и RAW: NEF, ARW, CR2, DNG. Другие форматы сначала экспортируй в JPG", 415);
  if (kind === "photo" && !(target && (await db.select({ id: albums.id }).from(albums).where(eq(albums.id, target))).length)) return fail("Альбом не найден", 404);
  if (kind === "replace" && !(target && (await db.select({ id: photos.id }).from(photos).where(eq(photos.id, target))).length)) return fail("Фото не найдено", 404);

  const id = kind === "replace" ? target! : randomUUID();
  const key = kind === "kit" ? `press/${id}.pdf` : `originals/${id}/${randomUUID()}.${ext}`;
  const payload: UploadToken = { kind, id, key, type, name, albumId: kind === "photo" ? target : undefined };
  const token = sign("upload", payload, 3600);
  return json({ token, ...(await storage().uploadTarget(key, type, token)) });
}
