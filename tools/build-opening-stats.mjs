// Собирает chess-opening-stats.json: как отвечают реальные игроки в позициях курса + примеры партий.
// node tools/build-opening-stats.mjs <sample.jsonl> <examples.json...>
// sample.jsonl — строки [средний рейтинг, итог 1/0/-1, "SAN SAN …"] из публичного API Chess.com (без имён);
// examples.json — партии игроков с рейтингом 2500+ с датой и ссылкой на Chess.com.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), load = f => import('data:text/javascript;base64,' + fs.readFileSync(path.join(ROOT, f)).toString('base64'));
const { Chess } = await load('chess-lib.js'), { OPENINGS } = await load('chess-repertoire.js');
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const posKey = fen => hash(fen.split(' ').slice(0, 4).join(' '));
const course = new Set();
for (const o of OPENINGS) for (const l of o.lines) { const c = new Chess(); course.add(posKey(c.fen())); for (const m of l.moves.replace(/\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean)) { c.move(m); course.add(posKey(c.fen())); } }
const MAX = 600, pos = new Map(), ratings = []; let n = 0;
for (const line of fs.readFileSync(process.argv[2], 'utf8').split('\n')) {
  let g; try { g = JSON.parse(line); } catch { continue; }
  if (g[0] > MAX) continue; n++; ratings.push(g[0]);
  const c = new Chess();
  for (const s of g[2].split(' ')) {
    const k = posKey(c.fen()); let m; try { m = c.move(s); } catch { break; }
    if (course.has(k)) { const e = pos.get(k) || pos.set(k, new Map()).get(k), x = e.get(m.san) || e.set(m.san, [m.san, 0, 0, 0]).get(m.san); x[1]++; if (g[1] === 1) x[2]++; if (g[1] === 0) x[3]++; } else if (c.history().length > 8) break;
  }
}
const out = {};
for (const [k, e] of pos) { const a = [...e.values()].sort((x, y) => y[1] - x[1]), all = a.reduce((s, x) => s + x[1], 0); if (all < 30) continue; const top = a.filter((x, i) => i < 8 && x[1] / all >= .01), rest = all - top.reduce((s, x) => s + x[1], 0); if (rest) top.push(['…', rest, 0, 0]); out[k] = top; }
const ex = {}, seen = new Set();
const pool = process.argv.slice(3).flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8'))).filter(x => { const c = new Chess(); try { for (const s of x.m.split(' ')) c.move(s); } catch { return false; } return true; });
for (const o of OPENINGS) {
  const list = pool.filter(x => x.o === o.id && !seen.has(x.url)).sort((a, b) => b.k - a.k || b.lo - a.lo), got = [];
  for (const x of list) { if (got.length === 3) break; if (seen.has(x.url) || got.some(y => y.l === x.l)) continue; seen.add(x.url); got.push(x); }
  for (const x of list) { if (got.length >= 2) break; if (!seen.has(x.url)) { seen.add(x.url); got.push(x); } }
  ex[o.id] = got.map(({ w, b, wr, br, r, d, url, m }) => ({ w, b, wr, br, r, d, url, m }));
}
ratings.sort((a, b) => a - b);
fs.writeFileSync(path.join(ROOT, 'chess-opening-stats.json'), JSON.stringify({ n, band: `до ${MAX}`, median: ratings[n >> 1], pos: out, ex }));
console.log('партий', n, 'позиций', Object.keys(out).length, 'из', course.size, '· примеры', Object.entries(ex).map(([k, v]) => k + ':' + v.length).join(' '));
