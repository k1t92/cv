/** Places photos in columns without cropping, in the order set in the admin panel. */
export type Slot = { column: string; row: string; share: number };
type Size = { width: number; height: number };
/** Grid tracks: 6 columns (so 2 and 3 fit evenly), rows of 1/300 of the container width. */
const TRACKS = 6, UNIT = 300;

function place(sizes: Size[], cols: number, wide: (i: number) => boolean) {
  const heights = new Array<number>(cols).fill(0);
  let waste = 0;
  const slots = sizes.map((s, i): Slot => {
    const w = wide(i) ? 2 : 1;
    const rows = Math.max(20, Math.round((UNIT * w * s.height) / (cols * s.width)));
    let at = 0, top = Infinity;
    for (let c = 0; c + w <= cols; c++) {
      const t = Math.max(...heights.slice(c, c + w));
      if (t < top) { top = t; at = c; }
    }
    for (let c = at; c < at + w; c++) { waste += top - heights[c]; heights[c] = top + rows; }
    const k = TRACKS / cols;
    return { column: `${at * k + 1} / span ${w * k}`, row: `${top + 1} / span ${rows}`, share: w / cols };
  });
  const bottom = Math.max(...heights);
  waste += heights.reduce((sum, h) => sum + bottom - h, 0);
  return { slots, waste: bottom ? waste / (bottom * cols) : 0 };
}

/**
 * Tries several ways of enlarging landscape photos and keeps the one that leaves the fewest holes.
 * `columns` lists the column counts that may be used.
 */
export function masonry(sizes: Size[], columns: number[]): Slot[] {
  const land = sizes.flatMap((s, i) => (s.width / s.height > 1.2 ? [i] : []));
  const patterns: Set<number>[] = [new Set()];
  if (land.length <= 7) for (let m = 1; m < 1 << land.length; m++) patterns.push(new Set(land.filter((_, b) => m & (1 << b))));
  else for (const step of [3, 4, 5, 7]) for (let o = 0; o < step; o++) patterns.push(new Set(land.filter((i) => i % step === o)));
  let best: { slots: Slot[]; score: number } | null = null;
  for (const cols of columns)
    for (const p of patterns) {
      const { slots, waste } = place(sizes, cols, (i) => p.has(i));
      // A little empty space is worth it for a change of scale; nothing but large photos is not.
      const share = p.size / sizes.length;
      const score = waste + (land.length && !p.size ? 0.06 : 0) + (sizes.length > 2 ? Math.max(0, share - 0.34) * 0.3 : 0);
      if (!best || score < best.score - 1e-9) best = { slots, score };
    }
  return best!.slots;
}
export const desktopColumns = (n: number) => (n < 3 ? [2] : n < 5 ? [2, 3] : [3]);
