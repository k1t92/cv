import { photoAccess } from "@/lib/access";
import { recordEvent } from "@/lib/events";
import { EXT } from "@/lib/images";
import { allow } from "@/lib/rate-limit";
import { clientKey } from "@/lib/request";
import { getSettings } from "@/lib/settings";
import { downloadName } from "@/lib/slug";
import { storage } from "@/lib/storage";

/** Hands out the untouched original file, byte for byte. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const text = (t: string, status: number) => new Response(t, { status, headers: { "Cache-Control": "no-store" } });
  if (!/^[0-9a-f-]{36}$/.test(id)) return text("Not found", 404);
  const a = await photoAccess(id);
  if (!a?.view) return text("Not found", 404);
  if (!a.download) return text("Downloads are not available for this photo.", 403);
  if (!(await allow(`dl:${clientKey(req.headers)}`, 200, 3600))) return text("Too many downloads, please try again later.", 429);

  const s = await getSettings();
  const name = downloadName([s.name, a.artistName, a.album.title, a.photo.title || a.photo.id.slice(0, 6)], EXT[a.photo.mime] ?? "jpg");
  await recordEvent({ type: "download", photoId: id });
  const direct = await storage().downloadUrl(a.photo.originalKey, name);
  if (direct) return new Response(null, { status: 302, headers: { Location: direct, "Cache-Control": "no-store" } });
  const file = await storage().stream(a.photo.originalKey);
  if (!file) return text("Not found", 404);
  return new Response(file.body, {
    headers: {
      "Content-Type": a.photo.mime, "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store",
      ...(file.size ? { "Content-Length": String(file.size) } : {}),
    },
  });
}
