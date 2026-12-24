/**
 * Camera RAW files (NEF, ARW, CR2, DNG) are TIFF containers. Their first picture is a tiny thumbnail;
 * the full-size picture is a JPEG that the camera stored further inside. This finds the largest one.
 */
export const isTiff = (b: Buffer) => b.length > 8 && ["49492a00", "4d4d002a"].includes(b.toString("hex", 0, 4));

export function embeddedJpeg(file: Buffer): { data: Buffer; width: number; height: number } | null {
  let best: { at: number; width: number; height: number } | null = null;
  const mark = Buffer.from([0xff, 0xd8, 0xff]);
  for (let at = file.indexOf(mark); at >= 0; at = file.indexOf(mark, at + 3)) {
    const size = jpegSize(file, at);
    if (size && (!best || size.width * size.height > best.width * best.height)) best = { at, ...size };
  }
  return best && { data: file.subarray(best.at), width: best.width, height: best.height };
}

/** Reads the frame header. Only ordinary 8-bit colour JPEGs count: sensor data in RAW files is lossless JPEG. */
function jpegSize(b: Buffer, at: number) {
  for (let i = at + 2, n = 0; n < 100 && i + 10 < b.length && b[i] === 0xff; n++) {
    const type = b[i + 1], length = b.readUInt16BE(i + 2);
    if (type >= 0xc0 && type <= 0xc2) {
      const height = b.readUInt16BE(i + 5), width = b.readUInt16BE(i + 7);
      return b[i + 4] === 8 && b[i + 9] === 3 && width && height ? { width, height } : null;
    }
    if (type < 0xc3 || type === 0xd9 || type === 0xda || length < 2) return null;
    i += 2 + length;
  }
  return null;
}

/** Previews made from the thumbnail by an earlier version of the site: a big TIFF or RAW that came out tiny. */
export const looksLikeThumbnail = (p: { mime: string; width: number; height: number; bytes: number }) =>
  p.mime === "image/tiff" && Math.max(p.width, p.height) < 1000 && p.bytes > 2_000_000;
