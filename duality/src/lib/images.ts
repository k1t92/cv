import "server-only";
import exifr from "exifr";
import sharp from "sharp";
import { randomToken } from "./crypto";
import { storage } from "./storage";

export const WIDTHS = [480, 960, 1600, 2400];
export const FORMATS = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", tiff: "image/tiff", avif: "image/avif" } as const;
export const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/tiff": "tif", "image/avif": "avif",
};

export const variantKey = (id: string, version: string, width: number, fmt: string) => `photos/${id}/${version}/${width}.${fmt}`;
export const variantKeys = (p: { id: string; version: string; widths: number[] }) =>
  p.widths.flatMap((w) => ["avif", "webp"].map((f) => variantKey(p.id, p.version, w, f)));

/**
 * Decodes the original (which also proves it really is an image, whatever its name or MIME type claims)
 * and writes the previews. The original itself is never touched.
 */
export async function processOriginal(id: string, original: Buffer) {
  const opts = { limitInputPixels: 150_000_000, failOn: "error" as const };
  const meta = await sharp(original, opts).metadata();
  const format = meta.format === "heif" && meta.compression === "av1" ? "avif" : meta.format;
  const mime = FORMATS[format as keyof typeof FORMATS];
  if (!mime) throw new Error("unsupported_format");

  const { width, height } = meta.autoOrient;
  const version = randomToken(6).replace(/[-_]/g, "x");
  const widths = WIDTHS.filter((w, i) => i === 0 || w <= width);
  const base = await sharp(original, opts).autoOrient().toColorspace("srgb")
    .resize({ width: WIDTHS.at(-1), withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  const raw = () => sharp(base.data);

  await Promise.all(
    widths.map(async (w) => {
      const resized = await raw().resize({ width: w, withoutEnlargement: true }).toColorspace("srgb").raw().toBuffer({ resolveWithObject: true });
      const from = () => sharp(resized.data, { raw: resized.info });
      const [webp, avif] = await Promise.all([
        from().webp({ quality: 82 }).toBuffer(),
        from().avif({ quality: 60, effort: 2 }).toBuffer(),
      ]);
      await storage().put(variantKey(id, version, w, "webp"), webp, "image/webp");
      await storage().put(variantKey(id, version, w, "avif"), avif, "image/avif");
    }),
  );
  const tiny = await raw().resize(16, 16, { fit: "inside" }).webp({ quality: 40 }).toBuffer();
  const exif = await exifr.parse(original, { gps: true, pick: ["DateTimeOriginal", "GPSLatitude", "GPSLongitude"] }).catch(() => null);
  const shot = exif?.DateTimeOriginal instanceof Date && !isNaN(+exif.DateTimeOriginal) ? exif.DateTimeOriginal : null;

  return {
    mime, width, height, version, widths,
    bytes: original.length,
    blur: `data:image/webp;base64,${tiny.toString("base64")}`,
    hasGps: exif?.GPSLatitude != null || exif?.latitude != null,
    date: shot ? `${shot.getFullYear()}-${String(shot.getMonth() + 1).padStart(2, "0")}-${String(shot.getDate()).padStart(2, "0")}` : null,
  };
}
