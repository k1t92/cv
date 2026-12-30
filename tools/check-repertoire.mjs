// Проверка chess-repertoire.js: легальность, пояснения, ECO-ключ; с ключом --engine — оценка каждого вашего хода.
// node tools/check-repertoire.mjs [--engine [глубина]]
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = f => import('data:text/javascript;base64,' + fs.readFileSync(path.join(ROOT, f)).toString('base64'));
const { Chess } = await load('chess-lib.js'), { OPENINGS } = await load('chess-repertoire.js');
let bad = 0; const err = m => { bad++; console.log('ОШИБКА ' + m); };
export const tokens = s => [...s.matchAll(/([^\s{}]+)|\{([^}]*)\}/g)];
const nodes = new Map(), ids = new Set(); let lines = 0;
for (const o of OPENINGS) {
  const notes = new Map(), pos = new Set();
  for (const l of o.lines) {
    lines++; if (ids.has(o.id + l.id)) err('повтор id ' + o.id + '/' + l.id); ids.add(o.id + l.id);
    const c = new Chess(); let last = null;
    for (const t of tokens(l.moves)) {
      if (t[2] !== undefined) { if (last && !notes.has(last)) notes.set(last, t[2]); continue; }
      const fen = c.fen(), turn = c.turn(); let m; try { m = c.move(t[1]); } catch { err(`${o.id}/${l.id}: нелегальный ход ${t[1]} после ${c.history().join(' ')}`); break; }
      if (m.san !== t[1]) err(`${o.id}/${l.id}: запись ${t[1]} вместо ${m.san}`);
      last = fen + m.san; pos.add(c.fen());
      if (turn === o.side && l.kind !== 'avoid') nodes.set(o.id + last, { o: o.id, l: l.id, fen, san: m.san, uci: m.from + m.to + (m.promotion || ''), key: last, hist: c.history().join(' ') });
    }
  }
  for (const n of nodes.values()) if (n.o === o.id && !notes.has(n.key)) err(`${o.id}/${n.l}: нет пояснения к ${n.hist}`);
  const k = new Chess(); for (const s of o.key.split(' ')) k.move(s); if (!pos.has(k.fen())) err(o.id + ': ключевая позиция не входит в линии');
}
console.log(`дебютов ${OPENINGS.length}, линий ${lines}, ваших ходов ${nodes.size}, ошибок ${bad}`);
if (process.argv.includes('--engine') && !bad) {
  const depth = +process.argv[process.argv.indexOf('--engine') + 1] || 16, list = [...nodes.values()], win = v => 100 / (1 + Math.exp(-0.368208 * Math.max(-10, Math.min(10, v))));
  let i = 0; const out = [];
  const worker = async () => {
    const p = spawn('node', [path.join(ROOT, 'stockfish/stockfish-18-lite-single.js')]); let buf = '', cb = () => {};
    p.stdout.on('data', d => { buf += d; let k; while ((k = buf.indexOf('\n')) >= 0) { cb(buf.slice(0, k)); buf = buf.slice(k + 1); } });
    const go = (fen, extra = '') => new Promise(r => { let v = null, best; cb = s => { const m = / score (cp|mate) (-?\d+)/.exec(s); if (m && !s.includes('bound')) v = m[1] === 'cp' ? +m[2] / 100 : (+m[2] > 0 ? 10 : -10); if (s.startsWith('bestmove')) { best = s.split(' ')[1]; r({ v, best }); } }; p.stdin.write(`position fen ${fen}\ngo depth ${depth}${extra}\n`); });
    while (i < list.length) { const n = list[i++]; const a = await go(n.fen), b = a.best === n.uci ? a : await go(n.fen, ' searchmoves ' + n.uci); out.push({ ...n, v: b.v, best: a.best, bv: a.v, drop: win(a.v) - win(b.v) }); }
    p.kill();
  };
  await Promise.all([1, 2, 3].map(worker));
  out.sort((a, b) => b.drop - a.drop);
  console.log('средняя потеря, % шансов:', (out.reduce((s, x) => s + Math.max(0, x.drop), 0) / out.length).toFixed(2), '· совпало с первым выбором движка:', out.filter(x => x.best === x.uci).length + '/' + out.length);
  for (const x of out.filter(x => x.drop > 3 || x.v < -0.9)) console.log(`${x.drop.toFixed(1)}%  ${x.o}/${x.l}  ${x.hist}  (${x.v}; движок ${x.best} ${x.bv})`);
}
process.exit(bad ? 1 : 0);
