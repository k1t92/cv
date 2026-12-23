import { getAdmin } from "@/lib/auth";
import { unsign } from "@/lib/crypto";
import { fail, json, sameOrigin } from "@/lib/request";
import { writeLocalStream } from "@/lib/storage";
import type { UploadToken } from "../route";

/** Step 2 with STORAGE_DRIVER=local. With Supabase the browser talks to the storage directly. */
export async function PUT(req: Request) {
  if (process.env.STORAGE_DRIVER === "supabase") return fail("not_found", 404);
  if (!sameOrigin(req) || !(await getAdmin())) return fail("Нужно войти в админку", 403);
  const t = unsign<UploadToken>("upload", new URL(req.url).searchParams.get("token"));
  if (!t || !req.body) return fail("Ссылка для загрузки устарела", 400);
  try {
    await writeLocalStream(t.payload.key, req.body);
  } catch (e) {
    return e instanceof Error && e.message === "too_large" ? fail("Файл слишком большой", 413) : fail("Не удалось сохранить файл", 500);
  }
  return json({ ok: true });
}
