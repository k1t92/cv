// Дебюты, интервальное повторение, прогресс и статистика. Подключается из chess.html: init(ctx) получает
// общие функции приложения (доска, движок, хранилище), чтобы не дублировать их.
import { OPENINGS } from './chess-repertoire.js?v=11';

const KEY = 'chess.openings.v1', DAY = 864e5;
const TOKENS = /([^\s{}]+)|\{([^}]*)\}/g;

export function init(ctx) {
  const { $, esc, plural, store, DB, Chess, toast, ru, moveLabel, posKey, S, tryMove } = ctx;
  const T = () => ctx.T();
  const load = () => Object.assign({ rep: {}, extra: {}, custom: [], notes: {}, cards: {}, learned: {}, log: {}, dev: {} }, store.get(KEY, {}));
  let D = load();
  const save = () => { if (!store.set(KEY, D)) toast('Не удалось сохранить: хранилище браузера переполнено'); };
  const today = () => new Date().toLocaleDateString('sv-SE');
  function log(kind, ok) { const d = D.log[today()] ||= {}; const a = d[kind] ||= [0, 0]; a[ok ? 0 : 1]++; save(); }
  // в курсе ходы записаны SAN-латиницей; показываем в той же русской нотации, что и на доске
  const RUL = { K: 'Кр', Q: 'Ф', R: 'Л', B: 'С', N: 'К' };
  const tx = t => t.replace(/(?<![A-Za-zА-Яа-я])([KQRBN])(?=[a-h]?[1-8]?x?[a-h][1-8])/g, (m, p) => RUL[p]);
  const COURSE = OPENINGS.map(o => ({ ...o, about: tx(o.about), plans: o.plans.map(tx), ideas: o.ideas.map(tx), motifs: o.motifs.map(tx), mistakes: o.mistakes.map(tx), lines: o.lines.map(l => ({ ...l, name: tx(l.name), moves: l.moves.replace(/\{[^}]*\}/g, tx) })) }));
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const sideWord = s => s === 'w' ? 'белых' : 'чёрных';

  // ---------- данные: статистика ответов по реальным партиям
  let STATS = { n: 0, pos: {}, ex: {} };
  const statsReady = fetch('chess-opening-stats.json?v=11').then(r => r.ok ? r.json() : null).then(j => { if (j) STATS = j; }).catch(() => {});
  // [san, партий, побед белых, ничьих] по убыванию частоты
  const replies = fen => STATS.pos[posKey(fen)] || [];

  // ---------- дерево дебюта
  const trees = new Map();
  function allOpenings() { return [...COURSE, ...D.custom]; }
  function opening(id) { return allOpenings().find(o => o.id === id); }
  const linesOf = o => [...o.lines, ...(o.custom ? [] : D.extra[o.id] || [])];
  function parseLine(text) {
    const out = [];
    for (const t of text.matchAll(TOKENS)) { if (t[2] !== undefined) { if (out.length) out.at(-1).note = t[2]; } else out.push({ san: t[1], note: '' }); }
    return out;
  }
  function tree(id) {
    if (trees.has(id)) return trees.get(id);
    const o = opening(id); if (!o) return null;
    const nodes = new Map(), at = fen => { const k = posKey(fen); if (!nodes.has(k)) nodes.set(k, { key: k, fen, turn: fen.split(' ')[1], kids: [], path: null }); return nodes.get(k); };
    const rootFen = new Chess().fen(), root = at(rootFen); root.path = [];
    for (const l of linesOf(o)) {
      const c = new Chess(); let n = root;
      for (const { san, note } of parseLine(l.moves)) {
        const m = c.move(san), next = at(c.fen());
        next.path ||= c.history();
        let kid = n.kids.find(k => k.san === m.san);
        if (!kid) n.kids.push(kid = { san: m.san, uci: m.from + m.to + (m.promotion || ''), note: '', lines: [], to: next });
        if (note && !kid.note) kid.note = note;
        kid.lines.push(l);
        n = next;
      }
    }
    const t = { o, nodes, root };
    trees.set(id, t);
    return t;
  }
  const dirty = id => trees.delete(id);
  const good = kid => kid.lines.some(l => l.kind !== 'avoid'); // ход не только из «ловушек для вас»
  const myKids = (t, n) => n && n.turn === t.o.side ? n.kids.filter(good) : [];
  const nodeOf = (t, fen) => t.nodes.get(posKey(fen));
  const cardId = (id, key) => id + '|' + key;
  const cardsOf = t => [...t.nodes.values()].filter(n => myKids(t, n).length).map(n => cardId(t.o.id, n.key));

  // ---------- интервальное повторение: правильный ответ растягивает интервал, ошибка возвращает карточку сегодня
  function level(c) { return !c || !c.reps ? 0 : c.iv >= 21 ? 1 : c.iv >= 7 ? .85 : c.iv >= 3 ? .6 : .35; }
  function grade(id, ok, { hint = false } = {}) {
    const c = D.cards[id] ||= { due: 0, iv: 0, ease: 2.2, reps: 0, lapses: 0, ok: 0, bad: 0, last: 0 };
    const now = Date.now();
    c.last = now;
    if (ok) {
      c.ok++; c.reps++;
      c.iv = c.reps === 1 ? 1 : c.reps === 2 ? 3 : Math.min(180, Math.round(c.iv * c.ease));
      c.ease = Math.min(2.8, c.ease + .05);
      c.due = now + c.iv * DAY - 2 * 36e5; // чтобы «завтра» было с утра, а не минута в минуту
    } else {
      if (!hint) c.bad++;
      c.reps = 0; c.iv = 0; c.lapses++;
      c.ease = Math.max(1.3, c.ease - .2);
      c.due = now + 10 * 60e3;
    }
    save();
  }
  function addCard(id, due = Date.now()) { if (!D.cards[id]) D.cards[id] = { due, iv: 0, ease: 2.2, reps: 0, lapses: 0, ok: 0, bad: 0, last: 0 }; else if (D.cards[id].due > due) { D.cards[id].due = due; D.cards[id].reps = 0; } }
  function validCard(id) { const [o, k] = id.split('|'), t = tree(o); return t && myKids(t, t.nodes.get(k)).length ? { t, n: t.nodes.get(k), id } : null; }
  // сначала то, где ошибались, затем недавно выученное, затем давно не повторявшееся
  function dueCards(only) {
    const now = Date.now();
    return Object.entries(D.cards).filter(([id, c]) => c.due <= now && (!only || id.startsWith(only + '|'))).map(([id, c]) => ({ v: validCard(id), c })).filter(x => x.v)
      .sort((a, b) => (b.c.reps === 0 && b.c.lapses > 0) - (a.c.reps === 0 && a.c.lapses > 0) || a.c.iv - b.c.iv || a.c.due - b.c.due).map(x => x.v);
  }
  const nextDue = () => { const a = Object.entries(D.cards).filter(([id]) => validCard(id)).map(([, c]) => c.due).filter(d => d > Date.now()); return a.length ? Math.min(...a) : 0; };
  function mastery(id) { const t = tree(id), ids = cardsOf(t); return ids.length ? Math.round(ids.reduce((s, c) => s + level(D.cards[c]), 0) / ids.length * 100) : 0; }
  const drill = o => linesOf(o).filter(l => l.kind !== 'avoid');
  const learnedCount = o => drill(o).filter(l => D.learned[o.id + '/' + l.id]).length;
  function accuracy(id) { let ok = 0, bad = 0; for (const [k, c] of Object.entries(D.cards)) if (!id || k.startsWith(id + '|')) { ok += c.ok; bad += c.bad; } return { ok, all: ok + bad }; }

  // ---------- вкладка «Дебюты»
  let side = store.get('chess.openings.side', 'w');
  const LEVELS = ['', 'простой', 'средний', 'сложный'];
  function opCard(o) {
    const m = mastery(o.id), L = drill(o).length;
    return `<button class="cat" data-o="${esc(o.id)}"><b>${esc(o.name)}${D.rep[o.id] ? '<i class="tag">в репертуаре</i>' : ''}</b>
      <span>${[o.eco, LEVELS[o.level], `изучено ${learnedCount(o)} из ${L} ${plural(L, ['варианта', 'вариантов', 'вариантов'])}`, m ? `освоено ${m}%` : ''].filter(Boolean).map(esc).join(' · ')}</span><i class="cbar"><i style="width:${m}%"></i></i></button>`;
  }
  function renderOpenings() {
    const due = dueCards().length, nx = nextDue();
    for (const b of $('opSide').children) b.classList.toggle('on', b.dataset.v === side);
    $('opReview').innerHTML = `<button class="cat${due ? ' hot' : ''}" data-act="review"><b>Повторение</b><span>${due ? `${due} ${plural(due, ['позиция ждёт', 'позиции ждут', 'позиций ждут'])} — начните с них`
      : Object.keys(D.cards).length ? `На сейчас всё повторено${nx ? ` · следующая: ${when(nx)}` : ''}` : 'Появится, когда вы изучите первый вариант'}</span></button>`;
    const list = allOpenings().filter(o => o.side === side), mine = list.filter(o => D.rep[o.id]), rest = list.filter(o => !D.rep[o.id]);
    $('opList').innerHTML = (mine.length ? `<h2 class="label">Мой репертуар за ${sideWord(side)}</h2><div class="cats">${mine.map(opCard).join('')}</div>` : '') +
      (rest.length ? `<h2 class="label">${mine.length ? 'Другие дебюты' : `Дебюты за ${sideWord(side)}`}</h2><div class="cats">${rest.map(opCard).join('')}</div>` : '') +
      `<button class="wide" data-act="new">Добавить свой дебют</button>`;
  }
  function when(t) { const d = (t - Date.now()) / 36e5; return d < 1 ? `через ${Math.max(1, Math.round(d * 60))} мин` : d < 24 ? `через ${Math.round(d)} ч` : `через ${Math.round(d / 24)} ${plural(Math.round(d / 24), ['день', 'дня', 'дней'])}`; }
  $('opSide').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (v) { side = v; store.set('chess.openings.side', v); renderOpenings(); } });
  $('openView').addEventListener('click', e => {
    const b = e.target.closest('[data-o],[data-act]'); if (!b) return;
    origin = '';
    if (b.dataset.o) browse(b.dataset.o);
    else if (b.dataset.act === 'review') review();
    else if (b.dataset.act === 'new') editor(null);
  });

  // ---------- общий экран
  function enter(state) { ctx.enterSolve({ kind: 'opening', ...state }); ctx.resetPieces(); }
  const tick = () => { ctx.drawBoard(); ctx.renderSolve(); };
  const alive = t => T() === t;
  function histStrip(cur) {
    const t = T(), h = t.hist, c = new Chess(); let s = '';
    h.forEach((san, i) => { const fen = c.fen(); c.move(san); if (i % 2 === 0) s += `<span class="n">${i / 2 + 1}.</span>`; s += `<span class="m${i + 1 === cur ? ' cur' : ''}" data-ply="${i + 1}">${esc(ru(san))}</span>`; });
    return `<div class="strip" id="opStrip">${s || '<span class="n">Начальная позиция</span>'}</div>`;
  }
  // пояснение к ходу: авторское, иначе — то, что ход реально делает в этой позиции
  function noteFor(o, n, kid) {
    if (kid.note) return esc(kid.note);
    const f = ctx.moveFacts(n.fen, kid.uci);
    return f.length ? esc(f.join('; ').replace(/^./, c => c.toUpperCase())) + '.' : '';
  }
  function freq(fen, san) {
    const r = replies(fen), all = r.reduce((s, x) => s + x[1], 0), x = r.find(x => x[0] === san);
    return all >= 30 ? { share: x ? Math.round(x[1] / all * 100) : 0, all, x } : null;
  }

  // ---------- изучение дерева: свободная доска + варианты
  let origin = ''; // откуда открыли дебют: из разбора партии возвращаемся в него же
  function browse(id, path = null) {
    const t = tree(id), o = t.o;
    const start = path || t.root.path;
    enter({ title: o.name, mode: 'browse', o, t, hist: [], full: [], toGame: origin === 'game', act: browseAct, onMove: browseMove, canMove: () => T().mode === 'browse', pick: browsePick });
    if (!path && o.key) { T().intro = true; setPath(o.key.split(' '), o.key.split(' ').length, true); T().intro = false; } else setPath(start, start.length, true);
  }
  // full — вся показанная линия, hist — до текущей позиции
  function setPath(full, ply, quiet) {
    const t = T();
    t.full = full; t.hist = full.slice(0, ply); t.ch = new Chess(); let m = null;
    for (const s of t.hist) m = t.ch.move(s);
    t.last = ctx.lastOf(m); t.best = null; t.marks = []; S.sel = null;
    if (quiet) S.orient = t.o.side;
    renderBrowse();
  }
  function browseMove(m) {
    const t = T(), next = [...t.hist, m.san];
    if (t.full[t.hist.length] === m.san) setPath(t.full, next.length); else setPath(next, next.length);
  }
  function renderBrowse() {
    const t = T(), { o } = t, c = new Chess();
    let n = t.t.root, kid = null, before = n, off = -1;
    t.hist.forEach((san, i) => { const cur = off < 0 ? t.t.nodes.get(posKey(c.fen())) : null; c.move(san); if (off >= 0) return; const k = cur && cur.kids.find(x => x.san === san); if (!k) off = i; else { before = cur; kid = k; n = k.to; } });
    t.node = off < 0 ? n : null;
    const ply = t.hist.length;
    let st;
    if (!ply || t.intro) st = `<span class="sub">${esc(o.about || 'Свой дебют. Листайте линию или ходите на доске.')}</span>`;
    else if (off >= 0) st = `<b>${esc(moveLabel(prevFen(t.hist), t.hist.at(-1)))}</b> <span class="sub">— этого хода нет в курсе.</span><div id="opWhy" class="why">${off === ply - 1 ? '<span class="sub">Считаю, насколько он хорош…</span>' : ''}</div>`;
    else {
      const bad = kid.lines.every(l => l.kind === 'avoid') && before.turn === o.side && before.kids.some(good);
      st = `<b>${esc(moveLabel(before.fen, kid.san))}</b>${bad ? ' <span class="bad">ошибка</span>' : ''}<div class="why">${noteFor(o, before, kid)}</div>`;
    }
    t.sub = `${o.eco || 'свой дебют'} · за ${sideWord(o.side)}`;
    t.status = st;
    t.btns = [['learn', 'Учить', true], ['quiz', 'Проверить'], ['play', 'Играть']];
    // варианты продолжения
    const kids = t.node ? t.node.kids : [], reps = off < 0 ? replies(t.ch.fen()) : [];
    const mine = t.ch.turn() === o.side;
    const rows = kids.map(k => {
      const f = freq(t.node.fen, k.san), kinds = new Set(k.lines.map(l => l.kind));
      const tag = !good(k) ? (mine ? '<i class="tag bad">ошибка</i>' : '') : kinds.size === 1 && kinds.has('trap') ? '<i class="tag gold">ловушка</i>' : kinds.has('main') ? '<i class="tag">основной</i>' : '';
      const names = [...new Set(k.lines.map(l => l.name))];
      return `<li data-san="${esc(k.san)}"><div class="top"><b>${esc(moveLabel(t.node.fen, k.san))}</b>${tag}<span class="ev">${f && f.x ? `${f.share}% партий` : ''}</span></div><div class="sub">${esc(names.length > 2 ? names.slice(0, 2).join(', ') + ` и ещё ${names.length - 2}` : names.join(', '))}${f && f.x && f.x[1] >= 30 ? ` · ${sideWord(o.side)} побеждают в ${winShare(f.x, o.side)}%` : ''}</div></li>`;
    });
    if (!mine) for (const r of reps) {
      const all = reps.reduce((s, x) => s + x[1], 0);
      if (r[0] !== '…' && all >= 30 && !kids.some(k => k.san === r[0]) && r[1] / all >= .07) rows.push(`<li data-san="${esc(r[0])}"><div class="top"><b>${esc(moveLabel(t.ch.fen(), r[0]))}</b><i class="tag">нет в курсе</i><span class="ev">${Math.round(r[1] / all * 100)}% партий</span></div><div class="sub">Встречается часто — посмотрите оценку движка</div></li>`);
    }
    const line = D.notes[cardId(o.id, posKey(t.ch.fen()))] || '';
    t.extra = `${histStrip(ply)}
      <div class="nav op4"><button data-a="first" aria-label="В начало"${ply ? '' : ' disabled'}>⏮</button><button data-a="prev" aria-label="Назад"${ply ? '' : ' disabled'}>◀</button><button data-a="next" aria-label="Вперёд"${t.full.length > ply || kids.length ? '' : ' disabled'}>▶</button><button data-a="last" aria-label="До конца линии"${t.full.length > ply ? '' : ' disabled'}>⏭</button></div>
      <h2 class="label">${rows.length ? (mine ? 'Ваш ход' : `Ответы ${sideWord(o.side === 'w' ? 'b' : 'w')}`) : 'Линия закончилась'}</h2>${rows.length ? `<ul class="rows" id="opKids">${rows.join('')}</ul>` : ''}
      ${rows.some(r => r.includes('% партий')) ? `<p class="fine">Частота — по ${STATS.n.toLocaleString('ru-RU')} партиям Chess.com с рейтингом ${STATS.band}.</p>` : ''}
      <h2 class="label">Варианты</h2><ul class="rows" id="opLines">${linesOf(o).map(l => { const done = D.learned[o.id + '/' + l.id]; return `<li data-line="${esc(l.id)}"><div class="top"><b>${esc(l.name)}</b>${l.kind === 'trap' ? '<i class="tag gold">ловушка</i>' : l.kind === 'avoid' ? '<i class="tag bad">чего избегать</i>' : ''}<span class="ev">${l.kind === 'avoid' ? '' : `<button class="chk${done ? ' on' : ''}" data-learned="${esc(l.id)}" aria-pressed="${!!done}">${done ? 'изучен' : 'не изучен'}</button>`}${l.mine ? `<button class="chk" data-edit="${esc(l.id)}">изменить</button>` : ''}</span></div></li>`; }).join('')}</ul>
      <div class="actions"><button data-a="rep">${D.rep[o.id] ? 'Убрать из репертуара' : 'В мой репертуар'}</button><button data-a="addline">Свой вариант</button></div>
      <h2 class="label">Моя заметка к этой позиции</h2><div class="pad"><textarea id="opNote" placeholder="Например: не забыть про h3">${esc(line)}</textarea></div>
      ${info('Планы', o.plans)}${info('Стратегические идеи', o.ideas)}${info('Тактические мотивы', o.motifs)}${info('Типичные ошибки', o.mistakes)}
      ${examples(o)}
      <div class="actions"><button data-a="pgn">Скопировать PGN курса</button>${o.custom ? '<button data-a="delop">Удалить дебют</button>' : ''}</div>`;
    tick();
    const strip = $('opStrip'), cur = strip?.querySelector('.cur'); if (cur) strip.scrollLeft = cur.offsetLeft - strip.clientWidth / 2;
    $('opNote').onchange = e => { const k = cardId(o.id, posKey(t.ch.fen())), v = e.target.value.trim(); if (v) D.notes[k] = v; else delete D.notes[k]; save(); toast('Заметка сохранена'); };
    if (off >= 0 && off === ply - 1) judge(prevFen(t.hist), lastUci(t.hist), t.t).then(h => { if (alive(t) && $('opWhy')) { t.status = t.status.replace(/<div id="opWhy".*$/s, `<div id="opWhy" class="why">${h.html}</div>`); $('opWhy').innerHTML = h.html; } });
  }
  const winShare = (x, s) => Math.round((s === 'w' ? x[2] : x[1] - x[2] - x[3]) / x[1] * 100);
  const info = (title, list) => list?.length ? `<h2 class="label">${title}</h2><ul class="plain">${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  function examples(o) {
    const ex = STATS.ex[o.id]; if (!ex?.length) return '';
    return `<h2 class="label">Примеры партий</h2><ul class="rows" id="opEx">${ex.map((x, i) => `<li data-ex="${i}"><div class="top"><b>${esc(x.w)} — ${esc(x.b)}</b><span class="ev">${x.r === 'w' ? '1–0' : '0–1'}</span></div><div class="sub">${x.wr} / ${x.br} · ${esc(x.d.split('-').reverse().join('.'))} · открыть с разбором</div></li>`).join('')}</ul>`;
  }
  const prevFen = h => { const c = new Chess(); for (const s of h.slice(0, -1)) c.move(s); return c.fen(); };
  const lastUci = h => { const c = new Chess(); let m; for (const s of h) m = c.move(s); return m.from + m.to + (m.promotion || ''); };
  function browsePick(e) {
    const t = T(), o = t.o;
    const l = e.target.closest('[data-learned]'), ed = e.target.closest('[data-edit]');
    if (l) { const k = o.id + '/' + l.dataset.learned; if (D.learned[k]) delete D.learned[k]; else { D.learned[k] = Date.now(); seed(t.t, lineById(o, l.dataset.learned), Date.now() + DAY / 2); } save(); renderBrowse(); return; }
    if (ed) { editor(o.id, ed.dataset.edit); return; }
    const li = e.target.closest('li,[data-ply]'); if (!li) return;
    if (li.dataset.ply) setPath(t.full, +li.dataset.ply);
    else if (li.dataset.san) { const next = [...t.hist, li.dataset.san]; setPath(t.full[t.hist.length] === li.dataset.san ? t.full : next, next.length); }
    else if (li.dataset.line) { const l = lineById(o, li.dataset.line), full = parseLine(l.moves).map(x => x.san); let k = 0; while (k < t.hist.length && t.hist[k] === full[k]) k++; t.line = l.id; setPath(full, Math.max(k, 0)); $('solveSlot').scrollIntoView({ behavior: 'smooth', block: 'center' }); toast(l.name); }
    else if (li.dataset.ex) { const x = STATS.ex[o.id][+li.dataset.ex]; ctx.openExample(x, o.side); }
  }
  const lineById = (o, id) => linesOf(o).find(l => l.id === id);
  function currentLine() { // вариант, к которому относится показанная позиция
    const t = T(); const all = linesOf(t.o).filter(l => l.kind !== 'avoid'), h = t.full.join(' ');
    return all.find(l => l.id === t.line && parseLine(l.moves).map(x => x.san).join(' ').startsWith(t.hist.join(' '))) || all.find(l => parseLine(l.moves).map(x => x.san).join(' ').startsWith(h)) || all.find(l => !D.learned[t.o.id + '/' + l.id]) || all[0];
  }
  function browseAct(a) {
    const t = T(), o = t.o, ply = t.hist.length;
    if (a === 'first') return setPath(t.full, 0);
    if (a === 'prev') return setPath(t.full, ply - 1);
    if (a === 'last') return setPath(t.full, t.full.length);
    if (a === 'next') { if (t.full.length > ply) return setPath(t.full, ply + 1); const k = t.node?.kids.find(good) || t.node?.kids[0]; if (k) setPath([...t.hist, k.san], ply + 1); return; }
    if (a === 'learn') return pickLine('learn');
    if (a === 'quiz') return pickLine('quiz');
    if (a === 'play') return play(o.id);
    if (a === 'rep') { if (D.rep[o.id]) delete D.rep[o.id]; else D.rep[o.id] = Date.now(); save(); toast(D.rep[o.id] ? 'Добавлено в репертуар' : 'Убрано из репертуара'); return renderBrowse(); }
    if (a === 'addline') return editor(o.id);
    if (a === 'pgn') return copy(toPgn(o), 'PGN курса скопирован');
    if (a === 'delop' && confirm(`Удалить «${o.name}» со всеми вариантами и прогрессом?`)) { D.custom = D.custom.filter(x => x.id !== o.id); delete D.rep[o.id]; for (const k of Object.keys(D.cards)) if (k.startsWith(o.id + '|')) delete D.cards[k]; dirty(o.id); save(); ctx.leaveSolve(); }
  }
  async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg); } catch { prompt('Скопируйте текст:', text); } }
  function toPgn(o) {
    return linesOf(o).map(l => {
      const c = new Chess(); let s = '';
      parseLine(l.moves).forEach((x, i) => { s += (i % 2 ? (parseLine(l.moves)[i - 1].note ? `${(i + 1) / 2}... ` : '') : `${i / 2 + 1}. `) + x.san + ' ' + (x.note ? `{${x.note}} ` : ''); c.move(x.san); });
      return `[Event "${o.name}: ${l.name}"]\n[Site "?"]\n[Date "????.??.??"]\n[Round "?"]\n[White "?"]\n[Black "?"]\n[Result "*"]\n\n${s}*`;
    }).join('\n\n');
  }

  // выбор варианта для обучения/проверки
  function pickLine(mode) {
    const t = T(), o = t.o, L = drill(o);
    if (L.length === 1) return mode === 'learn' ? learn(o.id, L[0].id) : quiz(o.id, [L[0]]);
    const cur = currentLine();
    t.mode = 'pick'; t.status = `<b>${mode === 'learn' ? 'Какой вариант учим?' : 'Что проверяем?'}</b>`;
    t.btns = [['cancel', 'Назад']];
    t.extra = `<ul class="rows" id="opPick">${mode === 'quiz' ? '<li data-pick="*"><div class="top"><b>Все изученные варианты</b></div></li>' : ''}${[cur, ...L.filter(l => l !== cur)].map(l => `<li data-pick="${esc(l.id)}"><div class="top"><b>${esc(l.name)}</b><span class="ev">${D.learned[o.id + '/' + l.id] ? 'изучен' : ''}</span></div></li>`).join('')}</ul>`;
    t.act = () => { t.mode = 'browse'; t.act = browseAct; t.pick = browsePick; renderBrowse(); };
    t.pick = e => {
      const id = e.target.closest('[data-pick]')?.dataset.pick; if (!id) return;
      if (mode === 'learn') return learn(o.id, id);
      const ls = id === '*' ? L.filter(l => D.learned[o.id + '/' + l.id]) : [lineById(o, id)];
      if (!ls.length) { toast('Сначала изучите хотя бы один вариант'); return; }
      quiz(o.id, ls);
    };
    ctx.renderSolve();
  }
  function seed(t, l, due) { // карточки для всех ваших ходов линии
    const c = new Chess();
    for (const { san } of parseLine(l.moves)) { if (c.turn() === t.o.side) { const n = nodeOf(t, c.fen()); if (myKids(t, n).length && !D.cards[cardId(t.o.id, n.key)]) addCard(cardId(t.o.id, n.key), due); } c.move(san); }
  }

  // ---------- прохождение линии: «изучение» (со стрелкой) и «проверка» (по памяти)
  function run(state) {
    enter({ ...state, canMove: () => T().wait, onMove: runMove, act: runAct, pick: null });
    startLine(0);
  }
  function learn(id, lineId) { const t = tree(id); run({ title: t.o.name, mode: 'learn', o: t.o, t, lines: [lineById(t.o, lineId)], back: () => browse(id) }); }
  function quiz(id, lines) { const t = tree(id); run({ title: t.o.name, mode: 'quiz', o: t.o, t, lines, back: () => browse(id) }); }
  function startLine(i) {
    const t = T();
    Object.assign(t, { li: i, line: t.lines[i], seq: parseLine(t.lines[i].moves), k: 0, hist: [], ch: new Chess(), last: null, best: null, wait: false, missed: false, ok: t.ok || 0, bad: t.bad || 0 });
    S.orient = t.o.side; ctx.resetPieces();
    t.sub = `${esc(t.line.name)}${t.lines.length > 1 ? ` · ${i + 1} из ${t.lines.length}` : ''}`;
    t.msg = ''; step();
  }
  const kidAt = t => nodeOf(t.t, t.ch.fen())?.kids.find(k => k.san === t.seq[t.k].san);
  function step() {
    const t = T(); t.best = null; t.marks = [];
    if (t.k >= t.seq.length) return lineDone();
    const n = nodeOf(t.t, t.ch.fen()), kid = kidAt(t);
    if (t.ch.turn() !== t.o.side) {
      t.wait = false; runView(t.msg);
      ctx.later(() => { if (!alive(t)) return; const m = t.ch.move(t.seq[t.k].san); t.hist.push(m.san); t.last = ctx.lastOf(m); t.k++; t.msg = `<span class="sub">Соперник: <b>${esc(moveLabel(n.fen, m.san))}</b>${kid.note ? ' — ' + esc(kid.note) : ''}</span>`; step(); }, 650);
      return;
    }
    t.wait = true; t.missed = false;
    if (t.mode === 'learn') { t.best = kid.uci; runView(`${t.msg ? `<div>${t.msg}</div>` : ''}<b>${esc(moveLabel(n.fen, kid.san))}</b><div class="why">${noteFor(t.o, n, kid)}</div><span class="sub">Сделайте этот ход на доске</span>`); }
    else runView(`${t.msg ? `<div>${t.msg}</div>` : ''}<b>Ваш ход?</b>`);
  }
  function runView(html) {
    const t = T();
    t.status = html;
    t.btns = t.mode === 'learn' ? [['do', 'Сделать ход'], ['exit', 'Закончить']] : [['hint', 'Подсказка'], ['show', 'Показать'], ['exit', 'Закончить']];
    if (t.wrong) t.btns = [['again', 'Повторить позицию', true]];
    const done = t.seq.filter((x, i) => i < t.k && (i % 2 === 0) === (t.o.side === 'w')).length, all = t.seq.filter((x, i) => (i % 2 === 0) === (t.o.side === 'w')).length;
    t.extra = `<div class="pad"><i class="cbar"><i style="width:${pct(done, all)}%"></i></i></div>${histStrip(t.hist.length)}`;
    tick();
  }
  async function runMove(m) {
    const t = T(), n = nodeOf(t.t, new Chess(m.before).fen()), kid = kidAt2(t, n), id = cardId(t.o.id, n.key);
    t.wait = false; t.last = ctx.lastOf(m);
    if (m.san === kid.san) {
      t.hist.push(m.san); t.k++;
      if (t.mode === 'quiz') { if (!t.missed) { t.ok++; grade(id, true); log('op', true); } }
      t.msg = `<span class="ok">Верно.</span> ${t.mode === 'quiz' ? noteFor(t.o, n, kid) : ''}`; step(); return;
    }
    // другой ход из этого же курса — не ошибка, просто не эта линия
    if (myKids(t.t, n).some(k => k.san === m.san)) {
      t.ch.undo(); t.last = lastHist(t); t.wait = true;
      runView(`<b>${esc(ru(m.san))}</b> тоже есть в курсе, но в другом варианте. Здесь нужен ход линии «${esc(t.line.name)}».`); return;
    }
    await wrong(t, n, kid, m, id);
  }
  const kidAt2 = (t, n) => t.mode === 'review' ? myKids(t.t, n)[0] : n.kids.find(k => k.san === t.seq[t.k].san);
  function lastHist(t) { const h = t.ch.history({ verbose: true }); return h.length ? ctx.lastOf(h.at(-1)) : t.prevLast || null; }
  async function wrong(t, n, kid, m, id) {
    const first = !t.missed; t.missed = true; t.wrong = true;
    if (t.mode !== 'learn' && first) { t.bad = (t.bad || 0) + 1; grade(id, false); log('op', false); }
    const head = `<span class="bad">${esc(moveLabel(n.fen, m.san))}</span> — не то. По курсу: <b>${esc(moveLabel(n.fen, kid.san))}</b><div class="why">${noteFor(t.o, n, kid)}</div>`;
    const show = extra => t.mode === 'review' ? reviewView(head + extra) : runView(head + extra);
    show('<div class="why sub">Сравниваю ходы…</div>');
    const j = await judge(n.fen, m.from + m.to + (m.promotion || ''), t.t);
    if (!alive(t) || !t.wrong) return;
    t.ch.undo(); t.last = lastHist(t); t.best = kid.uci;
    show(`<div class="why">${j.html}</div>`);
  }
  function runAct(a) {
    const t = T();
    if (a === 'exit') return ctx.leaveSolve();
    if (a === 'again') { t.wrong = false; t.best = null; if (t.ch.fen() !== undefined && t.ch.turn() !== t.o.side) { t.ch.undo(); t.last = lastHist(t); } t.wait = true; return runView(t.mode === 'learn' ? `<b>${esc(moveLabel(t.ch.fen(), kidAt(t).san))}</b><div class="why">${noteFor(t.o, nodeOf(t.t, t.ch.fen()), kidAt(t))}</div>` : '<b>Ещё раз: ваш ход?</b>'); }
    if (a === 'do' && t.wait) { const m = t.ch.move(kidAt(t).san); return runMove(m); }
    if ((a === 'hint' || a === 'show') && t.wait) {
      const kid = kidAt(t), n = nodeOf(t.t, t.ch.fen());
      if (!t.missed) { t.missed = true; t.bad++; grade(cardId(t.o.id, n.key), false, { hint: true }); log('op', false); }
      if (a === 'hint') { t.marks = [{ sq: kid.uci.slice(0, 2), cls: 'mk-sel' }]; return ctx.drawBoard(); }
      t.best = kid.uci; return runView(`<b>${esc(moveLabel(n.fen, kid.san))}</b><div class="why">${noteFor(t.o, n, kid)}</div><span class="sub">Сделайте этот ход</span>`);
    }
    if (a === 'nextline') return startLine(t.li + 1);
    if (a === 'retry') { t.ok = t.bad = 0; return startLine(0); }
    if (a === 'toquiz') return quiz(t.o.id, t.lines);
    if (a === 'toplay') return play(t.o.id);
  }
  function lineDone() {
    const t = T(); t.wait = false;
    if (t.mode === 'learn') { D.learned[t.o.id + '/' + t.line.id] = Date.now(); if (!D.rep[t.o.id]) D.rep[t.o.id] = Date.now(); seed(t.t, t.line, Date.now()); save(); }
    if (t.mode === 'quiz' && t.li < t.lines.length - 1) { t.msg = ''; t.status = `<span class="ok">Линия пройдена.</span>`; t.btns = [['nextline', 'Следующий вариант', true], ['exit', 'Закончить']]; tick(); return; }
    t.status = t.mode === 'learn' ? `<span class="ok">Вариант пройден.</span> <span class="sub">Теперь проверьте себя без подсказок: так ходы запомнятся.</span>`
      : `<b>${t.bad ? `Верно ${t.ok} из ${t.ok + t.bad}` : 'Без ошибок!'}</b> <span class="sub">${t.bad ? 'Ошибочные позиции вернутся в повторении через 10 минут.' : 'Следующее повторение — завтра.'}</span>`;
    t.btns = t.mode === 'learn' ? [['toquiz', 'Проверить себя', true], ['exit', 'К дебюту']] : [['retry', 'Ещё раз'], ['toplay', 'Сыграть', true], ['exit', 'К дебюту']];
    t.extra = histStrip(t.hist.length); tick();
  }

  // ---------- повторение карточек
  function review(only) {
    const q = dueCards(only); if (!q.length) { toast(Object.keys(D.cards).length ? 'Сейчас повторять нечего' : 'Сначала изучите вариант любого дебюта'); return; }
    enter({ title: 'Повторение', mode: 'review', q, i: 0, ok: 0, bad: 0, canMove: () => T().wait, onMove: reviewMove, act: reviewAct });
    reviewNext();
  }
  function reviewNext() {
    const t = T(), x = t.q[t.i];
    if (!x) {
      const nx = nextDue();
      Object.assign(t, { ch: null, last: null, best: null, wait: false, sub: '', extra: '', status: `<b>Повторено: ${t.ok} верно${t.bad ? `, ${t.bad} с ошибкой` : ''}</b>${nx ? `<div class="sub">Следующая позиция ${when(nx)}</div>` : ''}`, btns: [['exit', 'Готово', true]] });
      ctx.resetPieces(); return tick();
    }
    const path = x.n.path; const c = new Chess(); let m = null; for (const s of path.slice(0, -1)) m = c.move(s);
    Object.assign(t, { o: x.t.o, t: x.t, n: x.n, ch: c, hist: path, last: ctx.lastOf(m), prevLast: null, best: null, marks: [], wait: false, wrong: false, missed: false });
    S.orient = x.t.o.side; t.sub = `${esc(x.t.o.name)} · ${t.i + 1} из ${t.q.length}`;
    ctx.resetPieces(); reviewView('<span class="sub">Смотрите ход соперника…</span>');
    ctx.later(() => { if (!alive(t) || t.q[t.i] !== x) return; if (path.length) t.last = ctx.lastOf(t.ch.move(path.at(-1))); t.wait = true; reviewView('<b>Ваш ход по репертуару?</b>'); }, path.length ? 450 : 0);
  }
  function reviewView(html) {
    const t = T(); t.status = html;
    t.btns = t.wrong ? [['again', 'Повторить позицию', true], ['next', 'Дальше']] : t.solved ? [['next', 'Дальше', true]] : [['show', 'Показать'], ['exit', 'Закончить']];
    t.extra = histStrip(t.hist.length); tick();
  }
  function reviewAct(a) {
    const t = T(), n = t.n, kid = n && myKids(t.t, n)[0];
    if (a === 'exit') return ctx.leaveSolve();
    if (a === 'next') { if (t.missed && !t.q[t.i].back) { t.q.push({ ...t.q[t.i], back: true }); } t.i++; t.solved = false; t.wrong = false; return reviewNext(); }
    if (a === 'again') { t.wrong = false; t.best = null; if (t.ch.turn() !== t.o.side) t.ch.undo(); t.wait = true; return reviewView('<b>Ещё раз: ваш ход?</b>'); }
    if (a === 'show' && t.wait) { if (!t.missed) { t.missed = true; t.bad++; grade(cardId(t.o.id, n.key), false, { hint: true }); log('op', false); } t.best = kid.uci; reviewView(`<b>${esc(moveLabel(n.fen, kid.san))}</b><div class="why">${noteFor(t.o, n, kid)}</div><span class="sub">Сделайте этот ход</span>`); }
  }
  // в повторении верен любой ход курса в этой позиции
  async function reviewMove(m) {
    const t = T(), n = t.n, kids = myKids(t.t, n), kid = kids.find(k => k.san === m.san), id = cardId(t.o.id, n.key);
    t.wait = false; t.last = ctx.lastOf(m); t.best = null;
    if (kid) {
      if (!t.missed) { t.ok++; if (t.q[t.i].back) { /* повтор в той же сессии: интервал не растим */ } else { grade(id, true); log('op', true); } }
      t.solved = true;
      return reviewView(`<span class="ok">Верно.</span> <div class="why">${noteFor(t.o, n, kid)}</div>${t.missed ? '' : `<span class="sub">Вернётся ${when(D.cards[id].due)}</span>`}`);
    }
    await wrong(t, n, kids[0], m, id);
  }

  // ---------- игра против дебютной линии
  function play(id) {
    const t = tree(id);
    enter({ title: t.o.name, mode: 'play', o: t.o, t, hist: [], ch: new Chess(), theory: true, canMove: () => { const x = T(); return !x.busy && !x.dev && !x.ch.isGameOver() && x.ch.turn() === x.o.side; }, onMove: playMove, act: playAct, back: () => browse(id) });
    T().sub = 'Соперник играет по дебюту'; playTurn('Соперник отвечает ходами из курса, чаще — теми, что реально встречаются на вашем уровне.');
  }
  function playView(html) { const t = T(); t.status = html; t.btns = t.dev ? [['back', 'Вернуться к теории', true], ['go', 'Продолжить партию']] : t.ch.isGameOver() ? [['new', 'Ещё раз', true], ['save', 'Разобрать']] : [['undo', 'Ход назад'], ['new', 'Заново'], ...(t.hist.length > 12 ? [['save', 'Разобрать']] : [])]; t.extra = histStrip(t.hist.length); tick(); }
  function playTurn(msg) {
    const t = T();
    if (t.ch.isGameOver()) return playView(`<b>${t.ch.isCheckmate() ? (t.ch.turn() === t.o.side ? 'Вам поставили мат' : 'Мат! Вы выиграли') : 'Ничья'}</b>`);
    if (t.ch.turn() === t.o.side) {
      const n = nodeOf(t.t, t.ch.fen());
      if (t.theory && !myKids(t.t, n).length) { t.theory = false; msg += ' <b>Теория закончилась</b> — дальше играйте сами, соперник теперь движок.'; }
      t.sub = t.theory ? 'Идём по теории' : 'Партия против движка';
      return playView(msg + '<div class="sub">Ваш ход</div>');
    }
    t.busy = true; playView(msg);
    ctx.later(async () => {
      const fen = t.ch.fen(), n = t.theory ? nodeOf(t.t, fen) : null, kids = n ? n.kids.filter(good) : [];
      let m = null, note = '';
      if (kids.length) {
        // вес — реальная частота ответа; у редких ходов остаётся шанс, чтобы встретились все варианты
        const w = kids.map(k => (replies(fen).find(x => x[0] === k.san)?.[1] || 0) + 1), sum = w.reduce((a, b) => a + b, 0), base = sum * .25 / kids.length;
        let r = Math.random() * (sum * 1.25), k = kids[0]; for (let i = 0; i < kids.length; i++) { r -= w[i] + base; if (r <= 0) { k = kids[i]; break; } }
        m = t.ch.move(k.san); note = k.note;
      } else {
        t.theory = false;
        const u = await ctx.engineReply(fen); if (!alive(t) || t.ch.fen() !== fen) return;
        m = u && tryMove(t.ch, u);
        if (!m) { t.busy = false; return playView('<span class="bad">Движок не ответил. Попробуйте «Заново».</span>'); }
      }
      t.busy = false; t.hist.push(m.san); t.last = ctx.lastOf(m);
      playTurn(`Соперник: <b>${esc(moveLabel(fen, m.san))}</b>${note ? ` — ${esc(note)}` : ''}`);
    }, 500);
  }
  async function playMove(m) {
    const t = T(), fen = m.before, n = t.theory ? nodeOf(t.t, fen) : null, kids = myKids(t.t, n);
    t.hist.push(m.san); t.last = ctx.lastOf(m);
    if (!t.theory || !kids.length) return playTurn('');
    const kid = kids.find(k => k.san === m.san), id = cardId(t.o.id, n.key);
    if (kid) { log('op', true); return playTurn(`<span class="ok">По теории.</span> ${noteFor(t.o, n, kid)}`); }
    log('op', false); addCard(id); save();
    t.dev = { n, kid: kids[0] };
    const head = `Вы отошли от теории: <span class="bad">${esc(moveLabel(fen, m.san))}</span>. В курсе — <b>${esc(moveLabel(fen, kids[0].san))}</b><div class="why">${noteFor(t.o, n, kids[0])}</div>`;
    playView(head + '<div class="why sub">Сравниваю ходы…</div>');
    const j = await judge(fen, m.from + m.to + (m.promotion || ''), t.t);
    if (alive(t) && t.dev) playView(head + `<div class="why">${j.html}</div><span class="sub">Позиция добавлена в повторение.</span>`);
  }
  function playAct(a) {
    const t = T();
    if (a === 'new') return play(t.o.id);
    if (a === 'go') { t.dev = null; t.theory = !!nodeOf(t.t, t.ch.fen()); return playTurn(''); }
    if (a === 'back') { t.dev = null; t.ch.undo(); t.hist.pop(); t.last = lastHist(t); return playTurn('Попробуйте ход из курса.'); }
    if (a === 'undo' && !t.busy && t.hist.length) { t.ch.undo(); t.hist.pop(); while (t.hist.length && t.ch.turn() !== t.o.side) { t.ch.undo(); t.hist.pop(); } t.last = lastHist(t); t.theory = !!nodeOf(t.t, t.ch.fen()); return t.ch.turn() === t.o.side ? playTurn('Ход возвращён.') : playTurn(''); }
    if (a === 'save') { const me = ctx.nick(), w = t.o.side === 'w', res = t.ch.isCheckmate() ? (t.ch.turn() === 'w' ? '0-1' : '1-0') : t.ch.isGameOver() ? '1/2-1/2' : '*'; const c = new Chess(); for (const s of t.hist) c.move(s); ctx.openGame(`[White "${w ? me : 'Stockfish'}"]\n[Black "${w ? 'Stockfish' : me}"]\n[Date "${today().replace(/-/g, '.')}"]\n[UTCTime "${new Date().toISOString().slice(11, 19)}"]\n[Result "${res}"]\n\n${c.history().map((s, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + s).join(' ')} ${res}`); }
  }

  // ---------- оценка хода не из курса: движок сравнивает его с ходом курса
  async function judge(fen, uci, t) {
    const c = new Chess(fen), s = c.turn() === 'w' ? 1 : -1, m = tryMove(c, uci), after = c.fen(), book = t && myKids(t, nodeOf(t, fen))[0];
    const ev = async f => { const e = ctx.terminalEval(f); if (e) return e; const r = await ctx.getEngine().analyse(f, 'depth 14', { priority: true }); return r ? ctx.toEval(r, f) : null; };
    const b = await ev(after); if (!b) return { html: '<span class="sub">Движок не запустился — сравнить ходы не получилось.</span>', drop: null };
    let base, baseName;
    if (book) { const bc = new Chess(fen); tryMove(bc, book.uci); base = await ev(bc.fen()); baseName = `после ${ru(book.san)}`; }
    if (!base) { base = await ev(fen); baseName = 'при лучшей игре'; }
    if (!base) return { html: '', drop: null };
    const wa = Math.round(ctx.winChance(s * b.v) * 100), wb = Math.round(ctx.winChance(s * base.v) * 100), drop = wb - wa;
    const ps = [], facts = ctx.moveFacts(fen, uci);
    if (facts.length) ps.push(facts.join('; ').replace(/^./, x => x.toUpperCase()) + '.');
    if (drop <= 2) ps.push(`По силе ход не уступает (оценка ${ctx.fmtEval(b)}), но дальше курс его не разбирает.`);
    else {
      const reply = b.pv?.[0], rf = reply ? ctx.goodFacts(ctx.moveFacts(after, reply))[0] : '';
      const out = ctx.lineOutcome(fen, [uci, ...(b.pv || [])], m.color, 7);
      if (reply) ps.push(`Соперник ответит <b>${esc(ru(ctx.sanOf(after, reply) || ''))}</b>${rf ? ` — ${esc(rf)}` : ''}${out.net < 0 ? `, и в итоге ${out}` : ''}.`);
      if (reply) ps.push(`Вариант: ${esc(ctx.pvLine(after, b.pv, 4))}.`);
    }
    ps.push(`<span class="sub">Ваши шансы: ${wa}% вместо ${wb}% ${esc(baseName)}.</span>`);
    return { html: ps.join(' '), drop };
  }

  // ---------- свои варианты
  function editor(id, lineId) {
    const o = id ? opening(id) : null, old = lineId ? lineById(o, lineId) : null, from = !old && o && T().mode === 'browse' ? T().hist.map(san => ({ san, note: '' })) : [];
    const rows = old ? parseLine(old.moves) : from;
    enter({ title: old ? 'Изменить вариант' : o ? 'Свой вариант' : 'Свой дебют', mode: 'edit', o: o || { side, id: null }, rows, ch: new Chess(), hist: [], canMove: () => true, onMove: m => { T().rows.push({ san: m.san, note: '' }); syncEdit(); }, act: editAct, pick: e => { const p = e.target.closest('[data-ply]')?.dataset.ply; if (p) { keepEdit(); $('edN' + (p - 1))?.focus(); } }, back: o ? () => browse(id) : null, old, name: old?.name || '', opName: '', opSide: side });
    S.orient = o ? o.side : side; T().sub = 'ходите за обе стороны'; syncEdit();
  }
  function keepEdit() { const t = T(); if (!$('edName')) return; t.name = $('edName').value; if ($('edOp')) t.opName = $('edOp').value; t.rows.forEach((r, i) => { const x = $('edN' + i); if (x) r.note = x.value.replace(/[{}]/g, '').trim(); }); }
  function syncEdit() {
    const t = T(); keepEdit();
    t.ch = new Chess(); let m = null; for (const r of t.rows) m = t.ch.move(r.san); t.hist = t.rows.map(r => r.san); t.last = ctx.lastOf(m);
    t.status = '<span class="sub">Сделайте ходы на доске или вставьте PGN ниже. К любому ходу можно написать пояснение.</span>';
    t.btns = [['undo', 'Убрать ход'], ['save', 'Сохранить', true], ...(t.old ? [['del', 'Удалить']] : [])];
    const c = new Chess();
    t.extra = histStrip(t.hist.length) + `<div class="pad form">${t.o.id ? '' : `<label>Название дебюта<input id="edOp" value="${esc(t.opName)}" maxlength="60"></label><label>Сторона<select id="edSide"><option value="w"${t.opSide === 'w' ? ' selected' : ''}>Белые</option><option value="b"${t.opSide === 'b' ? ' selected' : ''}>Чёрные</option></select></label>`}
      <label>Название варианта<input id="edName" value="${esc(t.name)}" maxlength="60"></label>
      ${t.rows.map((r, i) => { const l = moveLabel(c.fen(), r.san); c.move(r.san); return `<label class="mvn"><b>${esc(l)}</b><input id="edN${i}" value="${esc(r.note)}" placeholder="пояснение" maxlength="300"></label>`; }).join('')}
      <details class="manual"><summary>Вставить PGN</summary><textarea id="edPgn" placeholder="1. e4 e5 2. Nf3"></textarea><button data-a="pgn">Загрузить ходы</button></details></div>`;
    tick();
    if ($('edSide')) $('edSide').onchange = e => { keepEdit(); T().opSide = e.target.value; S.orient = e.target.value; ctx.drawBoard(); };
  }
  function editAct(a) {
    const t = T(); keepEdit();
    if (a === 'undo') { t.rows.pop(); return syncEdit(); }
    if (a === 'pgn') { try { const g = ctx.parsePgn($('edPgn').value); if (g.headers.FEN) throw new Error('Нужна партия с начальной позиции.'); t.rows = g.moves.slice(0, 40).map(m => ({ san: m.san, note: '' })); syncEdit(); } catch (e) { toast(e.message); } return; }
    if (a === 'del') { if (!confirm(`Удалить вариант «${t.old.name}»?`)) return; const list = t.o.custom ? D.custom.find(x => x.id === t.o.id) : null; if (list) { if (list.lines.length === 1) { toast('Это единственный вариант — удалите весь дебют'); return; } list.lines = list.lines.filter(l => l.id !== t.old.id); } else D.extra[t.o.id] = D.extra[t.o.id].filter(l => l.id !== t.old.id); dirty(t.o.id); save(); return browse(t.o.id); }
    if (a !== 'save') return;
    if (!t.name.trim()) return toast('Назовите вариант');
    const sd = t.o.id ? t.o.side : t.opSide;
    if (!t.rows.some((r, i) => (i % 2 === 0) === (sd === 'w'))) return toast(`В варианте нет ходов ${sideWord(sd)}`);
    const line = { id: t.old?.id || 'my' + Date.now().toString(36), name: t.name.trim(), kind: 'alt', mine: true, moves: t.rows.map(r => r.san + (r.note ? ` {${r.note}}` : '')).join(' ') };
    let id = t.o.id;
    if (!id) { if (!t.opName.trim()) return toast('Назовите дебют'); id = 'my-' + Date.now().toString(36); D.custom.push({ id, custom: true, side: sd, name: t.opName.trim(), eco: '', level: 0, lines: [{ ...line, kind: 'main' }] }); D.rep[id] = Date.now(); side = sd; }
    else { const cu = D.custom.find(x => x.id === id), list = cu ? cu.lines : D.extra[id] ||= []; const i = list.findIndex(l => l.id === line.id); if (i >= 0) list[i] = { ...line, kind: list[i].kind }; else list.push(line); }
    dirty(id); save(); toast('Сохранено'); browse(id, t.rows.map(r => r.san));
  }

  // ---------- связь с разбором партий
  // Насколько партия шла по репертуару: { t, depth, dev: {k, kid} | null, opp: k | null }
  function follow(fens, moves, my, pool) {
    let best = null;
    for (const o of pool) {
      if (o.side !== my) continue;
      const t = tree(o.id); let mineOk = 0, k = 0, r = { t, mineOk: 0, end: 0, dev: null, opp: null };
      for (; k < moves.length; k++) {
        const n = nodeOf(t, fens[k]); if (!n || !n.kids.some(good)) break;
        const kid = n.kids.find(x => x.san === moves[k].san && good(x));
        if (kid) { if (n.turn === my) mineOk++; continue; }
        if (n.turn === my) r.dev = { k, kid: myKids(t, n)[0], n }; else r.opp = k;
        break;
      }
      r.mineOk = mineOk; r.end = k;
      // дебют засчитываем, только если дошли до его ключевой позиции (или отклонились в ней)
      const key = (o.key || '').split(' ').filter(Boolean).length;
      r.score = k + (k >= key ? 100 : 0);
      if (!best || r.score > best.score) best = r;
    }
    return best && best.end > 0 ? best : null;
  }
  const inRep = () => allOpenings().filter(o => D.rep[o.id]);
  function openingBlock(g) {
    const box = $('openBlock'), mineRep = inRep().filter(o => o.side === g.my), f = follow(g.fens, g.moves, g.my, mineRep.length ? mineRep : allOpenings());
    const eco = g.headers.ECO || '', name = g.opening || 'Дебют не определён';
    let h = `<h2 class="label">Дебют</h2><div class="review"><div class="rv-open">${esc(name)}${eco ? ` <span class="sub">${esc(eco)}</span>` : ''}</div>`;
    const act = [];
    if (!f || f.score < 100 && !f.dev) h += `<p class="sub">${mineRep.length ? 'Партия не дошла до ваших дебютов: соперник сразу свернул в сторону.' : 'Соберите репертуар во вкладке «Дебюты», и здесь появится сравнение с ним.'}</p>`;
    else {
      const o = f.t.o; g.opFollow = f;
      h += `<p>${mineRep.length ? 'По репертуару' : 'По курсу'} «${esc(o.name)}»: <b>${f.mineOk} ${plural(f.mineOk, ['ваш ход', 'ваших хода', 'ваших ходов'])}</b>.</p>`;
      if (f.dev) {
        const { k, kid, n } = f.dev, a = g.evals[k], b = g.evals[k + 1], info = S.derived?.per?.[k], drop = info ? Math.round(info.drop * 100) : null;
        h += `<p>Вы отошли от линии: <b>${esc(moveLabel(g.fens[k], g.moves[k].san))}</b>, в курсе — <b>${esc(ru(kid.san))}</b>. ${noteFor(o, n, kid)}</p>`;
        if (info) h += drop >= 5 ? `<div class="why">${ctx.explainMove(g, k, info)}</div>` : `<p class="sub">Движок считает ваш ход ${drop <= 2 ? 'не хуже' : 'чуть слабее'}: потеряно ${drop}% шансов. Это не ошибка, просто другой путь.</p>`;
        act.push(`<button data-op="study" data-id="${esc(o.id)}">Изучить этот момент</button>`);
        if (info && mineRep.length && !g.opCarded) { g.opCarded = true; const mark = g.id + ':' + k; if (!D.dev[mark]) { D.dev[mark] = 1; const id = cardId(o.id, n.key); addCard(id); if (drop >= 5) { D.cards[id].lapses++; } save(); } }
        if (info && mineRep.length) h += '<p class="sub">Позиция добавлена в повторение.</p>';
      } else if (f.opp !== null) { h += `<p class="sub">Соперник вышел из линии ходом ${esc(moveLabel(g.fens[f.opp], g.moves[f.opp].san))}. До этого вы играли точно.</p>`; act.push(`<button data-op="study" data-id="${esc(o.id)}">Открыть позицию</button>`); }
      else h += '<p class="sub">Вы прошли всю линию без отклонений.</p>';
      if (!D.rep[o.id]) act.push(`<button data-op="add" data-id="${esc(o.id)}">В мой репертуар</button>`);
    }
    h += (act.length ? `<div class="opacts">${act.join('')}</div>` : '') + '</div>';
    if (box.dataset.key !== h) { box.innerHTML = h; box.dataset.key = h; }
  }
  $('openBlock').addEventListener('click', e => {
    const b = e.target.closest('[data-op]'); if (!b) return; const g = S.g, f = g.opFollow;
    if (b.dataset.op === 'study') origin = 'game';
    if (b.dataset.op === 'study') browse(b.dataset.id, g.moves.slice(0, f.dev ? f.dev.k : f.opp ?? f.end).map(m => m.san));
    else { D.rep[b.dataset.id] = Date.now(); save(); toast('Добавлено в репертуар'); openingBlock(g); }
  });

  // ---------- статистика по партиям
  // Дебют определяется по ходам; результат кэшируется, поэтому считается только для новых партий.
  let index = null;
  async function gameIndex() {
    const nick = ctx.nick().toLowerCase(), k = 'opidx3:' + nick;
    if (!index || index.nick !== nick) index = { nick, v: (await DB.get('meta', [k])).get(k)?.v || {} };
    const book = ctx.book(), games = ctx.games(); let n = 0;
    if (!book) return games.filter(g => index.v[g.url]).map(g => ({ g, x: index.v[g.url] }));
    for (const g of games) {
      if (index.v[g.url]) continue;
      const my = g.white.username.toLowerCase() === nick ? 'w' : 'b', me = my === 'w' ? g.white : g.black;
      const body = g.pgn.split(/\n\s*\n/).slice(1).join(' ').replace(/\{[^}]*\}/g, ' ').replace(/\d+\.+/g, ' ').split(/\s+/).filter(Boolean).slice(0, 24), c = new Chess(); let name = '';
      for (const s of body) { let m; try { m = c.move(s); } catch { break; } const i = book.p[posKey(m.after)]; if (i === undefined) break; if (i >= 0) name = book.names[i]; }
      index.v[g.url] = [name || 'Не определён', /\[ECO "([^"]+)"/.exec(g.pgn)?.[1] || '', my, me.result === 'win' ? 1 : ctx.DRAWS.includes(me.result) ? 0 : -1, me.rating];
      if (++n % 15 === 0) await new Promise(r => setTimeout(r)); // не занимаем главный поток надолго
    }
    if (n) await DB.put('meta', [{ k, v: index.v }]);
    return games.map(g => ({ g, x: index.v[g.url] }));
  }
  // по разобранным партиям: точность первых ходов, частые ошибки, потери по стадиям
  function analysed() {
    const out = { n: 0, acc: [], errs: new Map(), phase: { o: [0, 0], m: [0, 0], e: [0, 0] }, blunders: 0, hanging: 0, dev: 0, followed: 0 };
    for (const g of ctx.savedGames()) {
      out.n++; const d = ctx.derive(g);
      const first = [];
      g.moves.forEach((mv, k) => {
        const x = d.per[k]; if (!x || mv.color !== g.my) return; const no = Math.floor(k / 2) + 1;
        if (no <= 10) first.push(ctx.moveAccuracy(x.drop));
        const big = (g.fens[k].split(' ')[0].match(/[qrbn]/gi) || []).length, ph = no <= 10 ? 'o' : big <= 6 ? 'e' : 'm';
        out.phase[ph][0] += x.drop; out.phase[ph][1]++;
        if (x.cls === 'blunder') { out.blunders++; const r = g.evals[k + 1]; if (r?.best && tryMove(new Chess(g.fens[k + 1]), r.best)?.captured) out.hanging++; }
        if (no <= 12 && ['inacc', 'mistake', 'blunder', 'miss'].includes(x.cls)) { const id = posKey(g.fens[k]) + mv.san, e = out.errs.get(id) || { n: 0, fen: g.fens[k], san: mv.san, best: ctx.sanOf(g.fens[k], g.evals[k].best), drop: 0, path: g.moves.slice(0, k).map(m => m.san), my: g.my }; e.n++; e.drop = Math.max(e.drop, x.drop); out.errs.set(id, e); }
      });
      if (first.length) out.acc.push(first.reduce((a, b) => a + b, 0) / first.length);
    }
    return out;
  }
  function group(rows) { const m = new Map(); for (const { x } of rows) { const k = x[2] + x[0], e = m.get(k) || { name: x[0], my: x[2], n: 0, w: 0, d: 0, eco: {} }; e.n++; if (x[3] === 1) e.w++; if (x[3] === 0) e.d++; if (x[1]) e.eco[x[1]] = (e.eco[x[1]] || 0) + 1; m.set(k, e); } return [...m.values()].sort((a, b) => b.n - a.n); }
  const MIN = 10; // меньше партий — выводов не делаем

  // ---------- вкладка «Главная»: прогресс и статистика
  let seg = 'prog', homeRun = 0;
  $('homeSeg').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (v) { seg = v; renderHome(); } });
  const tile = (n, label, sub = '') => `<div class="tile"><b>${n}</b><span>${label}</span>${sub ? `<i>${sub}</i>` : ''}</div>`;
  async function renderHome() {
    const run = ++homeRun; for (const b of $('homeSeg').children) b.classList.toggle('on', b.dataset.v === seg);
    if (!$('homeBody').innerHTML) $('homeBody').innerHTML = '<p class="fine">Собираю данные…</p>';
    const rows = await gameIndex(), a = analysed(); await statsReady; if (run !== homeRun) return;
    $('homeBody').innerHTML = seg === 'prog' ? progress(rows, a) : statistics(rows, a);
  }
  function week() {
    const days = [...Array(14)].map((_, i) => { const d = new Date(Date.now() - (13 - i) * DAY), k = d.toLocaleDateString('sv-SE'), x = D.log[k] || {}, o = x.op || [0, 0], t = x.tac || [0, 0]; return { d, ok: o[0] + t[0], all: o[0] + o[1] + t[0] + t[1] }; });
    const max = Math.max(1, ...days.map(x => x.all));
    return days.some(x => x.all) ? `<h2 class="label">Тренировки за 14 дней</h2><div class="review"><div class="bars">${days.map(x => `<div title="${x.d.toLocaleDateString('ru-RU')}: верно ${x.ok} из ${x.all}"><i style="height:${x.all / max * 100}%"><u style="height:${pct(x.ok, x.all)}%"></u></i><span>${x.d.getDate()}</span></div>`).join('')}</div><p class="sub">Высота — сколько позиций решали, закрашено — сколько верно.</p></div>` : '';
  }
  function advice(rows, a) {
    const out = [], due = dueCards().length, per = p => a.phase[p][1] >= 40 ? a.phase[p][0] / a.phase[p][1] * 100 : null;
    if (due) out.push(['review', 'Повторить дебютные позиции', `Ждут ${due} — это займёт около ${Math.max(1, Math.round(due * 12 / 60))} мин.`]);
    if (a.n >= 3 && a.blunders / a.n >= 1) out.push(a.hanging >= a.blunders / 2 ? ['hanging', 'Тренировка «Что висит?»', `В среднем ${(a.blunders / a.n).toFixed(1)} зевка за партию, и в ${pct(a.hanging, a.blunders)}% случаев соперник мог просто взять фигуру.`] : ['mine', 'Решить свои ошибки', `В среднем ${(a.blunders / a.n).toFixed(1)} зевка за партию (по ${a.n} разобранным).`]);
    const ph = { o: per('o'), m: per('m'), e: per('e') }, worst = Object.entries(ph).filter(([, v]) => v !== null).sort((x, y) => y[1] - x[1])[0];
    if (worst && a.n >= 3) out.push(worst[0] === 'o' ? ['openings', 'Подтянуть дебют', `Больше всего шансов вы теряете в первых 10 ходах: ${worst[1].toFixed(1)}% за ход.`] : worst[0] === 'e' ? ['endgame', 'Потренировать окончания', `Больше всего шансов вы теряете в эндшпиле: ${worst[1].toFixed(1)}% за ход.`] : ['tasks', 'Решать тактику', `Больше всего шансов вы теряете в середине игры: ${worst[1].toFixed(1)}% за ход.`]);
    const g = group(rows).filter(x => x.n >= MIN && x.name !== 'Не определён').sort((x, y) => x.w / x.n - y.w / y.n)[0];
    if (g && g.w / g.n < .45) out.push(['openings', `Разобраться с дебютом «${g.name}»`, `За ${sideWord(g.my)}: ${g.w} ${plural(g.w, ['победа', 'победы', 'побед'])} в ${g.n} ${plural(g.n, ['партии', 'партиях', 'партиях'])} (${pct(g.w, g.n)}%).`]);
    if (!inRep().length) out.push(['openings', 'Выбрать первый дебют', 'Для начала подойдут «Итальянская партия» за белых и «Открытая защита» за чёрных.']);
    if (a.n < 3) out.push(['games', 'Разобрать ещё партии', `Разобрано ${a.n}. С трёх партий появятся выводы о слабых сторонах.`]);
    return out.slice(0, 4);
  }
  function progress(rows, a) {
    const p = ctx.prog(), solved = Object.values(p.solved).filter(x => x === 1).length, ac = accuracy(), ops = allOpenings();
    const studied = ops.filter(o => learnedCount(o)).length, lines = ops.reduce((s, o) => s + learnedCount(o), 0), strong = ops.filter(o => drill(o).length && mastery(o.id) >= 60).length;
    const last = rows.slice(0, 20), prev = rows.slice(20, 40), wr = r => pct(r.filter(z => z.x[3] === 1).length, r.length);
    const adv = advice(rows, a);
    return `<h2 class="label">Что делать дальше</h2><div class="cats">${adv.map(([k, t, s], i) => `<button class="cat${i ? '' : ' hot'}" data-go="${k}"><b>${esc(t)}</b><span>${esc(s)}</span></button>`).join('')}</div>
      <h2 class="label">Прогресс</h2><div class="tiles">${tile(studied, plural(studied, ['дебют начат', 'дебюта начаты', 'дебютов начато']), strong ? `освоено: ${strong}` : '')}${tile(lines, plural(lines, ['вариант изучен', 'варианта изучено', 'вариантов изучено']))}${tile(ac.all ? pct(ac.ok, ac.all) + '%' : '—', 'точность в дебютах', ac.all ? `по ${ac.all} ${plural(ac.all, ['ответу', 'ответам', 'ответам'])}` : 'ещё не проверяли')}${tile(solved, plural(solved, ['задача решена', 'задачи решены', 'задач решено']))}</div>
      ${week()}
      <h2 class="label">Партии</h2><div class="tiles">${tile(rows.length, plural(rows.length, ['партия', 'партии', 'партий']), 'загружено')}${tile(last.length ? wr(last) + '%' : '—', 'побед в последних 20', prev.length === 20 ? `до этого ${wr(prev)}%` : '')}${tile(a.n, plural(a.n, ['разобрана', 'разобраны', 'разобрано']), 'с анализом')}${tile(a.n ? (a.blunders / a.n).toFixed(1) : '—', 'зевков за партию')}</div>
      ${weak(a)}
      <h2 class="label">Данные</h2><div class="review"><p class="sub">Прогресс хранится только в этом браузере. Сохраните копию, если меняете телефон или чистите историю.</p><div class="opacts"><button data-go="export">Сохранить копию</button><button data-go="import">Загрузить копию</button></div></div>`;
  }
  function weak(a) {
    const names = { o: 'Дебют (ходы 1–10)', m: 'Середина игры', e: 'Эндшпиль' }, v = Object.entries(a.phase).filter(([, x]) => x[1]);
    if (a.n < 3) return `<h2 class="label">Слабые стороны</h2><div class="review"><p class="sub">Разобрано партий: ${a.n}. Выводы появятся с трёх — откройте партии во вкладке «Партии».</p></div>`;
    const max = Math.max(...v.map(([, x]) => x[0] / x[1]));
    return `<h2 class="label">Где теряются шансы <span class="cnt">· ${a.n} ${plural(a.n, ['партия', 'партии', 'партий'])}</span></h2><div class="review">${v.map(([k, x]) => `<div class="hb"><span>${names[k]}</span><i><u style="width:${x[0] / x[1] / max * 100}%"></u></i><b>${x[1] < 40 ? '<span class="sub">мало ходов</span>' : (x[0] / x[1] * 100).toFixed(1) + '%'}</b></div>`).join('')}<p class="sub">Средняя потеря шансов на победу за один ваш ход.</p></div>`;
  }
  function statistics(rows, a) {
    if (!rows.length) return '<p class="fine">Партии ещё не загружены. Откройте вкладку «Партии».</p>';
    const g = group(rows), big = g.filter(x => x.n >= MIN && x.name !== 'Не определён'), rate = x => x.w / x.n, best = [...big].sort((x, y) => rate(y) - rate(x)), acc = a.acc.length ? a.acc.reduce((x, y) => x + y, 0) / a.acc.length : null;
    const row = x => `<li><div class="top"><b>${esc(x.name)}</b><span class="ev">${pct(x.w, x.n)}% побед</span></div><div class="sub">${Object.entries(x.eco).sort((p, q) => q[1] - p[1]).slice(0, 1).map(p => (Object.keys(x.eco).length > 1 ? 'чаще ' : '') + p[0] + ' · ').join('')}${x.n} ${plural(x.n, ['партия', 'партии', 'партий'])}: +${x.w} =${x.d} −${x.n - x.w - x.d}${x.n < MIN ? ' · мало для выводов' : ''}</div></li>`;
    const part = s => { const l = g.filter(x => x.my === s), n = l.reduce((t, x) => t + x.n, 0), w = l.reduce((t, x) => t + x.w, 0); return `<h2 class="label">За ${sideWord(s)} <span class="cnt">· ${n} ${plural(n, ['партия', 'партии', 'партий'])}, побед ${pct(w, n)}%</span></h2><ul class="rows">${l.slice(0, 8).map(row).join('')}</ul>`; };
    const errs = [...a.errs.values()].sort((x, y) => y.n - x.n || y.drop - x.drop).slice(0, 6);
    return `<h2 class="label">Дебюты: лучший и худший</h2><div class="review">${best.length >= 2 ? `<p><span class="ok">Лучше всего:</span> ${esc(best[0].name)} за ${sideWord(best[0].my)} — ${pct(best[0].w, best[0].n)}% из ${best[0].n}</p><p><span class="bad">Хуже всего:</span> ${esc(best.at(-1).name)} за ${sideWord(best.at(-1).my)} — ${pct(best.at(-1).w, best.at(-1).n)}% из ${best.at(-1).n}</p>` : ''}<p class="sub">Сравниваем только дебюты, сыгранные не меньше ${MIN} раз${best.length < 2 ? ' — таких пока недостаточно' : ''}.</p></div>
      ${part('w')}${part('b')}
      <h2 class="label">Первые 10 ходов</h2><div class="review"><p>${acc === null ? 'Нет разобранных партий.' : `Средняя точность: <b>${acc.toFixed(0)}%</b> <span class="sub">по ${a.acc.length} ${plural(a.acc.length, ['разобранной партии', 'разобранным партиям', 'разобранным партиям'])}</span>`}</p></div>
      ${errs.length ? `<h2 class="label">Ошибки в дебюте</h2><ul class="rows" id="errList">${errs.map((x, i) => `<li data-err="${i}"><div class="top"><b>${esc(moveLabel(x.fen, x.san))}</b><span class="ev">${x.n > 1 ? `${x.n} ${plural(x.n, ['раз', 'раза', 'раз'])}` : 'один раз'}</span></div><div class="sub">лучше ${esc(ru(x.best || '?'))} · потеряно ${Math.round(x.drop * 100)}% шансов</div></li>`).join('')}</ul><p class="fine">По ${a.n} разобранным партиям. Ошибки, встретившиеся один раз, — ещё не закономерность.</p>` : ''}`;
  }
  $('homeBody').addEventListener('click', async e => {
    const go = e.target.closest('[data-go]')?.dataset.go; if (!go) return;
    if (go === 'review') review(); else if (go === 'export') exportData(); else if (go === 'import') $('importFile').click();
    else ctx.goTo(go);
  });

  // ---------- резервная копия
  const KEYS = [KEY, 'pgnReview.games.v1', 'pgnReview.tasks.v1', 'pgnReview.prefs', 'chess.openings.side'];
  function exportData() {
    const data = { app: 'chess-review', v: 1, at: new Date().toISOString(), data: Object.fromEntries(KEYS.map(k => [k, store.get(k, null)]).filter(([, v]) => v !== null)) };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); a.download = `chess-progress-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  $('importFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let j; try { j = JSON.parse(await f.text()); } catch { return toast('Это не файл копии'); }
    if (j?.app !== 'chess-review' || typeof j.data !== 'object' || !j.data) return toast('Это не копия этого приложения');
    const o = j.data[KEY]; if (o && (typeof o.cards !== 'object' || (o.custom && !Array.isArray(o.custom)))) return toast('Файл повреждён');
    for (const x of [...(o?.custom || []).flatMap(c => c.lines || []), ...Object.values(o?.extra || {}).flat()]) { try { const c = new Chess(); for (const m of parseLine(x.moves)) c.move(m.san); } catch { return toast('В файле нелегальные ходы — загрузка отменена'); } }
    if (!confirm(`Заменить текущий прогресс копией от ${new Date(j.at).toLocaleString('ru-RU')}?`)) return;
    for (const k of KEYS) if (k in j.data) store.set(k, j.data[k]);
    location.reload();
  };

  return { renderOpenings, renderHome, openingBlock, log, review, browse, dueCount: () => dueCards().length, statsReady };
}
