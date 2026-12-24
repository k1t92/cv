import { photoAccess } from "@/lib/access";
import { variantKey } from "@/lib/images";
import { storage } from "@/lib/storage";

const UUID = /^[0-9a-f-]{36}$/;

export async function GET(_: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await params;
  const m = file.match(/^(\w+)-(\d+)\.(webp|avif)$/);
  if (!m || !UUID.test(id)) return new Response("Not found", { status: 404 });
  const access = await photoAccess(id);
  const [, version, width, fmt] = m;
  if (!access?.view || access.photo.version !== version || !access.photo.widths.includes(Number(width)))
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const found = await storage().stream(variantKey(id, version, Number(width), fmt));
  if (!found) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(found.body, {
    headers: {
      "Content-Type": `image/${fmt}`,
      ...(found.size ? { "Content-Length": String(found.size) } : {}),
      // An hour at the edge, so hiding a photo takes effect soon; private work is never cached in shared caches.
      "Cache-Control": access.isPublic ? "public, max-age=86400, s-maxage=3600" : "private, no-store",
      "X-Robots-Tag": access.isPublic ? "all" : "noindex",
    },
  });
}
