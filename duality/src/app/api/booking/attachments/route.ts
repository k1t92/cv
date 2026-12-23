import { and, isNull, lt } from "drizzle-orm";
import sharp from "sharp";
import { bookingAttachments, db } from "@/db";
import { MAX_FILE_BYTES } from "@/lib/booking";
import { randomToken, sign } from "@/lib/crypto";
import { EXT, FORMATS } from "@/lib/images";
import { allow } from "@/lib/rate-limit";
import { clientKey, fail, json, sameOrigin } from "@/lib/request";
import { storage } from "@/lib/storage";

/** One reference file per request (serverless hosts cap request bodies at about 4.5 MB). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("forbidden", 403);
  if (Number(req.headers.get("content-length") ?? Infinity) > MAX_FILE_BYTES) return fail("Files can be up to 4 MB each.", 413);
  if (!(await allow(`attach:${clientKey(req.headers)}`, 20, 3600))) return fail("Too many files for now. Please try again in an hour.", 429);
  const data = Buffer.from(await req.arrayBuffer());
  if (!data.length || data.length > MAX_FILE_BYTES) return fail("Files can be up to 4 MB each.", 413);

  // The type comes from the content, never from the name or header.
  let mime: string | undefined = data.subarray(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : undefined;
  if (!mime) {
    const meta = await sharp(data, { limitInputPixels: 100_000_000 }).metadata().catch(() => null);
    mime = meta && ["jpeg", "png", "webp"].includes(meta.format ?? "") ? FORMATS[meta.format as "jpeg"] : undefined;
  }
  if (!mime) return fail("Please attach JPG, PNG, WebP or PDF files.", 415);

  const name = decodeURIComponent(req.headers.get("x-file-name") ?? "reference").replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 120) || "reference";
  const key = `bookings/${randomToken(18)}.${EXT[mime] ?? "pdf"}`;
  await storage().put(key, data, mime);
  const [row] = await db.insert(bookingAttachments).values({ key, name, mime, bytes: data.length }).returning();

  const stale = await db.delete(bookingAttachments)
    .where(and(isNull(bookingAttachments.bookingId), lt(bookingAttachments.createdAt, new Date(Date.now() - 86400_000)))).returning();
  if (stale.length) await storage().remove(stale.map((s) => s.key));
  return json({ token: sign("attachment", row.id, 86400), name });
}
