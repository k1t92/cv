import { getSettings } from "@/lib/settings";
import { downloadName } from "@/lib/slug";
import { storage } from "@/lib/storage";

export async function GET() {
  const s = await getSettings();
  if (!s.mediaKit) return new Response("Not found", { status: 404 });
  const name = downloadName([s.name, s.surname, "media-kit"], "pdf");
  const direct = await storage().downloadUrl(s.mediaKit.key, name);
  if (direct) return new Response(null, { status: 302, headers: { Location: direct, "Cache-Control": "no-store" } });
  const file = await storage().stream(s.mediaKit.key);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(file.body, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}
