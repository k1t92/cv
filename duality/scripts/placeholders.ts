import sharp from "sharp";

/** Deterministic, clearly abstract placeholder images. No people, no real work imitated. */
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function noise(seed: number) {
  const h = (x: number, y: number) => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1103515245);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const at = (x: number, y: number) => {
    const X = Math.floor(x), Y = Math.floor(y), u = smooth(0, 1, x - X), v = smooth(0, 1, y - Y);
    return mix(mix(h(X, Y), h(X + 1, Y), u), mix(h(X, Y + 1), h(X + 1, Y + 1), u), v);
  };
  return (x: number, y: number, oct = 5) => {
    let s = 0, a = 0.5;
    for (let i = 0; i < oct; i++) { s += a * at(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5; }
    return s;
  };
}
function random(seed: number) {
  let s = seed * 7919 + 13;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917 | 0) >>> 0) / 4294967296;
}
type RGB = [number, number, number];

function hell(seed: number, asp: number): (x: number, y: number) => RGB {
  const n = noise(seed), r = random(seed);
  const palette: RGB[] = [[1, 0.09, 0.05], [0.95, 0.04, 0.09], [1, 0.82, 0.72], [0.62, 0.02, 0.1]];
  const count = 3 + Math.floor(r() * 5);
  const fromBelow = seed % 4 === 3;
  const beams = Array.from({ length: count }, (_, i) => ({
    x: ((i + 0.5) / count + (r() - 0.5) * 0.12) * asp, y: fromBelow ? 1.05 : -0.08 - r() * 0.1,
    a: (r() - 0.5) * 1.15, w: 0.035 + r() * 0.11, c: palette[i % 3 === 1 && seed % 2 ? 2 : Math.floor(r() * 4)], p: 0.5 + r() * 0.8,
  }));
  const heads = Array.from({ length: 46 }, () => ({ x: r() * asp, y: 0.9 + r() * 0.1, s: 0.022 + r() * 0.026 }));
  const crowd = seed % 3 !== 1;
  return (x, y) => {
    const X = x * asp;
    const smoke = Math.pow(n(X * 2.6 + n(X * 3, y * 3, 3) * 1.4, y * 3.1 + seed, 5), 1.5) * 2.1;
    const c: RGB = [0.018 + smoke * 0.03, 0.012 + smoke * 0.006, 0.015 + smoke * 0.01];
    for (const b of beams) {
      const dx = X - b.x, dy = (y - b.y) * (fromBelow ? -1 : 1);
      if (dy <= 0) continue;
      const off = Math.abs(dx - Math.tan(b.a) * dy), wide = b.w * (0.25 + dy * 1.25);
      const v = Math.exp(-Math.pow(off / wide, 2) * 1.6) * b.p * (0.22 + smoke) * Math.exp(-dy * 0.95) * 1.25;
      const core = Math.exp(-(dx * dx + dy * dy) * 55) * 0.9;
      for (let k = 0; k < 3; k++) c[k] += b.c[k] * v + (b.c[k] * 0.6 + 0.4) * core * b.p;
    }
    if (crowd) {
      let d = smooth(0.955, 0.985, y + (n(X * 9, 3, 3) - 0.5) * 0.05);
      for (const h of heads) {
        const q = Math.hypot(X - h.x, (y - h.y) * 0.84) / h.s;
        d = Math.max(d, 1 - smooth(0.88, 1.12, q), smooth(h.y + h.s, h.y + h.s * 1.5, y) * (1 - smooth(1.7, 2.2, Math.abs(X - h.x) / h.s)));
      }
      for (let k = 0; k < 3; k++) c[k] *= 1 - d * 0.96;
    }
    return c.map((v) => 1 - Math.exp(-v * 1.5)) as RGB;
  };
}

function heaven(seed: number, asp: number): (x: number, y: number) => RGB {
  const n = noise(seed + 900), r = random(seed + 50);
  const warm = r(), a = -0.7 + r() * 1.4, f = 2.2 + r() * 2.4, kind = seed % 3;
  const tint = (v: number): RGB => [v * mix(0.985, 1, warm), v * 0.988, v * mix(1, 0.965, warm)];
  if (kind === 0) {
    // draped cloth
    const height = (x: number, y: number) => {
      const u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a);
      const warp = n(u * 1.3 + 4, v * 0.8, 4) * 3.4;
      return Math.sin(u * f * 3 + warp * 2.6 + v * 1.1) * 0.5 + Math.sin(u * f * 6.7 - warp * 3.1) * 0.16 + n(u * 3, v * 1.2, 3) * 0.7;
    };
    return (x, y) => {
      const X = x * asp, e = 0.006, h = height(X, y);
      const gx = (height(X + e, y) - h) / e, gy = (height(X, y + e) - h) / e;
      const len = Math.hypot(gx, gy, 5.5);
      const l = clamp((-gx * 0.55 - gy * 0.5 + 5.5 * 0.68) / len);
      return tint(mix(0.52, 0.97, Math.pow(l, 0.9)) + Math.pow(l, 14) * 0.08);
    };
  }
  if (kind === 1) {
    // window light on a studio wall
    const cols = 2 + Math.floor(r() * 2), skew = -0.35 + r() * 0.2, ox = 0.18 + r() * 0.2;
    return (x, y) => {
      const X = x * asp;
      const soft = 0.012 + y * 0.03;
      const u = (X - ox * asp - (y - 0.5) * skew) / (asp * 0.55), v = (y - 0.12 - X * 0.12) / 0.66;
      const pane = (t: number, k: number) => { const q = (t * k) % 1; return smooth(0.05 - soft, 0.05 + soft, q) * (1 - smooth(0.95 - soft, 0.95 + soft, q)); };
      const inside = smooth(-soft, soft, u) * (1 - smooth(1 - soft, 1 + soft, u)) * smooth(-soft, soft, v) * (1 - smooth(1 - soft, 1 + soft, v));
      const leaf = smooth(0.36, 0.58, n(X * 3.2 + 2, y * 3.2 - X * 1.5, 4));
      const light = inside * pane(clamp(u) * 0.9999, cols) * pane(clamp(v) * 0.9999, 3) * mix(0.5, 1, leaf);
      return tint(mix(0.7, 0.8, 1 - y) + light * 0.2 + n(X * 30, y * 30, 2) * 0.012);
    };
  }
  // paper sweep with a sphere of light
  const cx = (0.35 + r() * 0.3) * asp, cy = 0.42 + r() * 0.12, R = 0.2 + r() * 0.1, floor = 0.72;
  return (x, y) => {
    const X = x * asp, d = Math.hypot(X - cx, y - cy);
    const wall = mix(0.93, 0.8, smooth(0, 1.1, Math.hypot(X - cx + 0.3, y - 0.2)));
    let v = mix(wall, 0.9, smooth(floor - 0.12, floor + 0.14, y));
    const sh = Math.hypot((X - cx - 0.1) / (R * 1.5), (y - (cy + R + 0.03)) / (R * 0.24));
    v *= 1 - 0.34 * Math.exp(-sh * sh * 1.1);
    if (d < R + 0.003) {
      const nx = (X - cx) / R, ny = (y - cy) / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const l = clamp(-nx * 0.5 - ny * 0.55 + nz * 0.62);
      const s = mix(0.5, 0.99, Math.pow(l, 0.8)) + smooth(0.4, 1, ny) * 0.12;
      v = mix(s, v, smooth(R - 0.003, R + 0.003, d));
    }
    return tint(v);
  };
}

export async function placeholder(world: "hell" | "heaven", seed: number, w: number, h: number) {
  const W = Math.round(w / 2), H = Math.round(h / 2);
  const shade = (world === "hell" ? hell : heaven)(seed, w / h);
  const px = Buffer.alloc(W * H * 3);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++) for (const v of shade(x / W, y / H)) px[i++] = clamp(v) * 255;
  const grain = await sharp({ create: { width: w, height: h, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: world === "hell" ? 20 : 7 } } })
    .greyscale().toColourspace("srgb").png().toBuffer();
  const ink = world === "hell" ? "#ffffff" : "#17181b";
  const label = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><text x="${w / 2}" y="${h - 26}" text-anchor="middle" font-family="sans-serif" font-size="17" letter-spacing="5" fill="${ink}" fill-opacity=".55">PLACEHOLDER</text></svg>`);
  return sharp(px, { raw: { width: W, height: H, channels: 3 } }).resize(w, h, { kernel: "cubic" })
    .composite([{ input: grain, blend: "soft-light" }, { input: label }]).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toBuffer();
}
