import "server-only";
import exifr from "exifr";
import sharp from "sharp";
import { randomToken } from "./crypto";
import { embeddedJpeg, isTiff } from "./raw";
import { storage } from "./storage";

export const WIDTHS = [480, 960, 1600, 2400];
export const FORMATS = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", tiff: "image/tiff", avif: "image/avif" } as const;
export const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/tiff": "tif", "image/avif": "avif",
  "image/x-nikon-nef": "nef", "image/x-sony-arw": "arw", "image/x-canon-cr2": "cr2", "image/x-adobe-dng": "dng",
};
export const isRaw = (mime: string) => mime.startsWith("image/x-");
/** Visitors download this full-size JPEG instead of the RAW negative. */
export const fullKey = (p: { id: string; version: string }) => `photos/${p.id}/${p.version}/full.jpg`;

export const variantKey = (id: string, version: string, width: number, fmt: string) => `photos/${id}/${version}/${width}.${fmt}`;
export const variantKeys = (p: { id: string; version: string; widths: number[]; mime: string }) => [
  ...p.widths.flatMap((w) => ["avif", "webp"].map((f) => variantKey(p.id, p.version, w, f))),
  ...(isRaw(p.mime) ? [fullKey(p)] : []),
];

/** The picture inside a camera RAW file, or null when the file is an ordinary image. */
async function openRaw(file: Buffer) {
  if (!isTiff(file)) return null;
  const jpeg = embeddedJpeg(file);
  const page = await sharp(file).metadata().catch(() => null);
  const area = page ? page.width * page.height : 0;
  if (!jpeg || jpeg.width * jpeg.height <= area) {
    // A large file whose only readable picture is a thumbnail must not end up on the site as a stamp-sized photo.
    if (page && Math.max(page.width, page.height) < 1000 && file.length > 2_000_000) throw new Error("raw_without_preview");
    return null;
  }
  if (Math.max(jpeg.width, jpeg.height) < 1000) throw new Error("raw_without_preview");
  const exif = await exifr.parse(file, { pick: ["Make", "Orientation"], translateValues: false }).catch(() => null);
  const make = String(exif?.Make ?? "").toLowerCase();
  const angle = { 3: 180, 6: 90, 8: 270 }[Number(exif?.Orientation)] ?? 0;
  const mime = make.includes("nikon") ? "image/x-nikon-nef" : make.includes("sony") ? "image/x-sony-arw" : make.includes("canon") ? "image/x-canon-cr2" : "image/x-adobe-dng";
  const [width, height] = angle % 180 ? [jpeg.height, jpeg.width] : [jpeg.width, jpeg.height];
  return { data: jpeg.data, angle, mime, width, height };
}

/**
 * Decodes the original (which also proves it really is an image, whatever its name or MIME type claims)
 * and writes the previews. The original itself is never touched.
 */
export async function processOriginal(id: string, original: Buffer) {
  const opts = { limitInputPixels: 150_000_000, failOn: "error" as const };
  const raw = await openRaw(original);
  let mime: string, width: number, height: number;
  if (raw) ({ mime, width, height } = raw);
  else {
    const meta = await sharp(original, opts).metadata();
    const format = meta.format === "heif" && meta.compression === "av1" ? "avif" : meta.format;
    mime = FORMATS[format as keyof typeof FORMATS];
    if (!mime) throw new Error("unsupported_format");
    ({ width, height } = meta.autoOrient);
  }
  const open = () => (raw ? sharp(raw.data, opts).rotate(raw.angle) : sharp(original, opts).autoOrient());
  const version = randomToken(6).replace(/[-_]/g, "x");
  const widths = WIDTHS.filter((w, i) => i === 0 || w <= width);
  const base = await open().toColorspace("srgb")
    .resize({ width: WIDTHS.at(-1), withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  const pixels = () => sharp(base.data);

  await Promise.all(
    widths.map(async (w) => {
      const resized = await pixels().resize({ width: w, withoutEnlargement: true }).toColorspace("srgb").raw().toBuffer({ resolveWithObject: true });
      const from = () => sharp(resized.data, { raw: resized.info });
      const [webp, avif] = await Promise.all([
        from().webp({ quality: 82 }).toBuffer(),
        from().avif({ quality: 60, effort: 2 }).toBuffer(),
      ]);
      await storage().put(variantKey(id, version, w, "webp"), webp, "image/webp");
      await storage().put(variantKey(id, version, w, "avif"), avif, "image/avif");
    }),
  );
  if (raw) await storage().put(fullKey({ id, version }), await open().jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toBuffer(), "image/jpeg");
  const tiny = await pixels().resize(16, 16, { fit: "inside" }).webp({ quality: 40 }).toBuffer();
  const exif = await exifr.parse(original, { gps: true, pick: ["DateTimeOriginal", "GPSLatitude", "GPSLongitude"] }).catch(() => null);
  const shot = exif?.DateTimeOriginal instanceof Date && !isNaN(+exif.DateTimeOriginal) ? exif.DateTimeOriginal : null;

  return {
    mime, width, height, version, widths,
    bytes: original.length,
    blur: `data:image/webp;base64,${tiny.toString("base64")}`,
    // Visitors get a JPEG without metadata when the original is RAW.
    hasGps: !raw && (exif?.GPSLatitude != null || exif?.latitude != null),
    date: shot ? `${shot.getFullYear()}-${String(shot.getMonth() + 1).padStart(2, "0")}-${String(shot.getDate()).padStart(2, "0")}` : null,
  };
}
