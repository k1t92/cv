// Сценарные тесты дебютов, прогресса и статистики: node tools/test-chess-openings.cjs
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..'), TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
const missing = [];
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { missing.push(q.url); return r.writeHead(404).end(); } r.writeHead(200, { 'content-type': TY[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
let failed = 0; const ok = (c, n, x = '') => { console.log((c ? '  ok   ' : '  FAIL ') + n + (x !== '' ? ` (${x})` : '')); if (!c) failed++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const NOW = Math.floor(Date.now() / 1000), LINES = ['1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Na5 6. d3 h6 7. Nf3 e4 8. Nc3 exf3 9. Qxf3 Nxc4', '1. d4 d5 2. Bf4 Nf6 3. e3 e6 4. Nf3 Bd6 5. Bg3 O-O'];
const games = Array.from({ length: 24 }, (_, i) => { const w = i % 3 !== 2, win = i % 2 === 0; return { url: 'https://www.chess.com/game/live/' + (100 + i), rules: 'chess', end_time: NOW - i * 4000 - 60, time_class: 'rapid', white: { username: w ? 'k1t92' : 'opp', rating: 300, result: win === w ? 'win' : 'resigned' }, black: { username: w ? 'opp' : 'k1t92', rating: 300, result: win === w ? 'resigned' : 'win' }, pgn: `[White "${w ? 'k1t92' : 'opp'}"]\n[Black "${w ? 'opp' : 'k1t92'}"]\n[ECO "${i % 4 ? 'C58' : 'D02'}"]\n[Result "${win === w ? '1-0' : '0-1'}"]\n[UTCTime "00:00:${String(i).padStart(2, '0')}"]\n\n${LINES[i % 4 ? 0 : 1]} ${win === w ? '1-0' : '0-1'}` }; });
async function open(b, opt = {}) {
  const c = await b.newContext({ ...(opt.dev || { viewport: { width: 390, height: 844 } }), acceptDownloads: true });
  await c.route('https://api.chess.com/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: r.request().url().endsWith('archives') ? '{"archives":[]}' : JSON.stringify({ games: opt.games || [] }) }));
  if (opt.prefs) await c.addInitScript(x => { if (!localStorage['pgnReview.prefs']) localStorage['pgnReview.prefs'] = x; }, JSON.stringify(opt.prefs));
  const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto(`http://localhost:${srv.address().port}/chess.html`); await p.waitForFunction(() => window.__appReady); return p;
}
const sq = async (p, s) => { const b = await p.locator('#boardWrap').boundingBox(), fl = await p.evaluate(() => [...document.querySelectorAll('#board text')].find(t => t.textContent === '1').getAttribute('y') < 400); let f = s.charCodeAt(0) - 97, r = +s[1] - 1; if (fl) f = 7 - f; else r = 7 - r; return [b.x + (f + .5) * b.width / 8, b.y + (r + .5) * b.height / 8]; };
const tap = async (p, s) => p.mouse.click(...await sq(p, s));
const mv = async (p, u) => { await tap(p, u.slice(0, 2)); await tap(p, u.slice(2, 4)); };
const drag = async (p, u) => { const a = await sq(p, u.slice(0, 2)), b = await sq(p, u.slice(2, 4)); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await p.mouse.move(...b, { steps: 4 }); await p.mouse.up(); };
const st = p => p.locator('#solveStatus').innerText(), btn = (p, t) => p.locator('#solveBtns button', { hasText: t }).click(), tab = (p, t) => p.locator(`#tabs [data-tab=${t}]`).click();
const until = (p, re, t = 15000) => p.waitForFunction(x => new RegExp(x, 's').test(document.getElementById('solveStatus').innerText), re, { timeout: t });
const D = p => p.evaluate(() => JSON.parse(localStorage['chess.openings.v1'] || '{}'));

async function study(b) {
  const p = await open(b); ok(await p.locator('#homeView').isVisible(), 'новый пользователь попадает на Главную');
  await tab(p, 'open'); ok(await p.locator('#opList .cat').count() === 4, 'дебюты за белых'); await p.click('#opSide [data-v=b]'); ok(await p.locator('#opList .cat').count() === 6, 'дебюты за чёрных');
  await p.click('#opSide [data-v=w]'); await p.locator('#opList .cat', { hasText: 'Итальянская' }).click();
  ok(await p.locator('#opKids li').count() >= 4, 'дерево: ответы соперника с частотой', (await p.locator('#opKids li').first().innerText()).replace(/\n/g, ' '));
  await p.locator('#opLines li', { hasText: 'Жареная' }).click(); await p.click('[data-a=last]');
  ok((await p.locator('#opStrip .m').count()) === 19 || (await p.locator('#opStrip .m').count()) > 14, 'переключение варианта', await p.locator('#opStrip .m').count() + ' полуходов');
  await p.click('[data-a=first]'); await drag(p, 'e2e4'); ok(/1\. e4.*центр/s.test(await st(p)), 'перетаскивание фигуры и пояснение хода', (await st(p)).slice(0, 60));
  const n = await p.locator('#opStrip .m.cur').getAttribute('data-ply'); await drag(p, 'e7e2'); ok(await p.locator('#opStrip .m.cur').getAttribute('data-ply') === n, 'нелегальный ход не принимается');
  await p.click('[data-a=first]'); await mv(p, 'f2f3'); await until(p, 'Ваши шансы'); ok(/нет в курсе/.test(await st(p)), 'ход вне курса оценивает движок', (await st(p)).split('\n').pop());
  await p.click('[data-a=prev]'); await p.fill('#opNote', 'моя заметка'); await p.locator('#opNote').blur(); ok(Object.values((await D(p)).notes)[0] === 'моя заметка', 'заметка сохраняется');
  // изучение
  await btn(p, 'Учить'); await p.locator('#opPick li', { hasText: 'Если чёрные теряют темп' }).click();
  for (const u of ['e2e4', 'g1f3', 'f1c4', 'd2d4', 'f3d4', 'b1c3']) { await until(p, 'Сделайте этот ход'); await mv(p, u); await wait(120); }
  await until(p, 'Вариант пройден'); let d = await D(p); ok(d.learned['italian/h6'] && d.rep.italian && Object.keys(d.cards).length === 6, 'режим «Изучение»: вариант отмечен, карточки созданы', Object.keys(d.cards).length);
  // проверка с ошибкой
  await btn(p, 'Проверить себя'); await until(p, 'Ваш ход'); await mv(p, 'e2e4'); await until(p, 'Соперник'); await mv(p, 'd1h5'); await until(p, 'Ваши шансы');
  ok(/не то.*Кf3/s.test(await st(p)), 'режим «Проверка»: ошибка объяснена', (await st(p)).replace(/\n/g, ' ').slice(0, 170));
  await btn(p, 'Повторить позицию'); for (const u of ['g1f3', 'f1c4', 'd2d4', 'f3d4', 'b1c3']) { await until(p, 'Ваш ход|ещё раз|Ещё раз'); await mv(p, u); await wait(750); }
  await until(p, 'Верно \\d+ из'); ok(/5 из 6/.test(await st(p)), 'итог проверки', await st(p)); d = await D(p);
  ok(Object.values(d.cards).filter(c => c.reps === 0 && c.lapses).length === 1 && Object.values(d.cards).filter(c => c.iv === 1).length === 5, 'интервалы: ошибка — скоро, верное — завтра');
  // повторение
  await p.evaluate(() => { const k = 'chess.openings.v1', x = JSON.parse(localStorage[k]); for (const c of Object.values(x.cards)) c.due = 0; localStorage[k] = JSON.stringify(x); }); await p.reload(); await p.waitForFunction(() => window.__appReady);
  ok(await p.locator('#openView').isVisible(), 'вкладка запоминается'); ok(/6 позиций/.test(await p.locator('#opReview').innerText()), 'прогресс пережил перезагрузку');
  await p.locator('#opReview button').click(); await until(p, 'Ваш ход'); await mv(p, 'g1f3'); await until(p, 'Верно'); ok(true, 'режим «Повторение»: сначала ошибочная позиция', (await st(p)).split('\n').pop());
  await btn(p, 'Дальше'); await until(p, 'Ваш ход'); await btn(p, 'Показать'); ok(/Сделайте/.test(await st(p)), 'подсказка в повторении');
  await p.goBack(); ok(await p.locator('#openView').isVisible(), 'назад возвращает к списку');
  ok(!p.errors.length, 'нет ошибок JS', p.errors.join('; ')); await p.context().close();
}
async function playEdit(b) {
  const p = await open(b, { prefs: { tab: 'open', level: 0 } });
  await p.locator('#opList .cat', { hasText: 'Лондонская' }).click(); await btn(p, 'Играть'); await until(p, 'Ваш ход'); await mv(p, 'd2d4'); await until(p, 'Соперник.*Ваш ход');
  ok(true, 'режим «Игра»: соперник отвечает по курсу', (await st(p)).replace(/\n/g, ' ').slice(0, 90)); await mv(p, 'a2a3'); await until(p, 'Ваши шансы'); ok(/отошли от теории/.test(await st(p)), 'отклонение объяснено');
  await btn(p, 'Вернуться'); await until(p, 'ход из курса'); await mv(p, 'c1f4'); await until(p, 'Соперник.*Ваш ход'); await mv(p, 'h2h3'); await until(p, 'отошли'); await btn(p, 'Продолжить'); await until(p, 'Соперник.*Ваш ход', 20000); ok(true, 'после отклонения можно играть против движка');
  await p.goBack(); ok(await p.locator('#opKids').count() === 1, 'из режима назад — к дебюту');
  await p.goBack(); await p.click('[data-act=new]'); await p.fill('#edOp', 'Венская'); await p.fill('#edName', 'Моя линия'); for (const u of ['e2e4', 'e7e5', 'b1c3']) await mv(p, u);
  await p.fill('#edN2', 'готовлю f4'); await btn(p, 'Сохранить'); await wait(200); ok(/готовлю f4/.test(await st(p)), 'свой дебют с пояснением'); await p.locator('[data-edit]').click();
  await p.locator('.form summary').click(); await p.fill('#edPgn', '1. e4 e5 2. Nc3 Nf6 3. f4 d5'); await p.click('.form [data-a=pgn]'); ok(await p.locator('.mvn').count() === 6, 'импорт PGN в свой вариант'); await btn(p, 'Сохранить'); await wait(200);
  await p.reload(); await p.waitForFunction(() => window.__appReady); ok(await p.locator('#opList .cat', { hasText: 'Венская' }).count() === 1, 'свой дебют сохранён');
  await tab(p, 'home'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-go=export]')]); const f = path.join(os.tmpdir(), 'chess-copy.json'); await dl.saveAs(f);
  await p.evaluate(() => localStorage.removeItem('chess.openings.v1')); await p.reload(); await p.waitForFunction(() => window.__appReady); await Promise.all([p.waitForNavigation(), p.setInputFiles('#importFile', f)]); await p.waitForFunction(() => window.__appReady);
  ok((await D(p)).custom[0].name === 'Венская', 'экспорт и импорт данных'); fs.writeFileSync(f, '{"app":"x"}'); await p.setInputFiles('#importFile', f); await wait(300); ok((await D(p)).custom.length === 1, 'чужой файл не портит данные');
  ok(!p.errors.length, 'нет ошибок JS', p.errors.join('; ')); await p.context().close();
}
async function integrate(b) {
  const p = await open(b, { games, prefs: { tab: 'home', depth: 12 } }); await p.waitForFunction(() => /24/.test(document.getElementById('homeBody').innerText), null, { timeout: 15000 });
  ok(/Разобрать ещё партии/.test(await p.locator('#homeBody').innerText()), 'без разборов приложение не выдумывает слабые стороны');
  await p.click('#homeSeg [data-v=stat]'); await p.waitForSelector('text=Дебюты: лучший'); const s = await p.locator('#homeBody').innerText(); ok(/мало для выводов/.test(s) && /За белых · 16 партий/i.test(s), 'статистика считает партии по сторонам');
  await tab(p, 'open'); await p.locator('#opList .cat', { hasText: 'Итальянская' }).click(); await p.locator('[data-a=rep]').click(); await p.goBack();
  await tab(p, 'list'); await p.locator('#ccGames button').nth(1).click(); await p.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 40000 }).catch(async e => { console.log('    ', await p.locator('#gameView').isVisible(), await p.locator('#progText').innerText(), await p.locator('#inputMsg').innerText(), p.errors); throw e; });
  const o = await p.locator('#openBlock').innerText(); ok(/Итальянская партия/.test(o) && /6\. d3.*Сb5\+/s.test(o) && /добавлена в повторение/.test(o), 'разбор: дебют, момент отклонения, повторение', o.replace(/\n/g, ' ').slice(0, 200));
  ok(Object.keys((await D(p)).cards).length === 1, 'проблемная позиция добавлена один раз'); ok(await p.locator('#missed .crit').count() > 0, 'критические моменты: лучший ход и продолжение'); await p.click('#critBtn'); ok(/Чем плохо|Лучше было/.test(await p.locator('#info').innerText()), 'кнопка «Следующая ошибка»');
  await p.locator('[data-op=study]').click(); ok(/5… Кa5/.test(await st(p)), 'переход к моменту в дебюте'); await p.goBack(); ok(await p.locator('#gameView').isVisible(), 'и обратно в разбор');
  await p.click('#playBtn'); await wait(300); ok(await p.locator('#banner').isVisible(), 'старое: игра отсюда'); await p.goBack(); await tab(p, 'tasks'); await p.locator('#taskCats .cat').first().click(); await until(p, 'Мат в'); ok(true, 'старое: задачи'); await p.goBack();
  await tab(p, 'train'); await p.locator('[data-c=endgame]').click(); await until(p, 'мат'); await p.goBack(); await p.locator('[data-c=coords]').click(); ok(/Старт/.test(await p.locator('#solveBtns').innerText()), 'старое: тренировки'); await p.goBack();
  ok(!p.errors.length, 'нет ошибок JS', p.errors.join('; ')); await p.context().close();
}
async function layout(b) {
  for (const [n, o] of [['iPhone SE', { dev: devices['iPhone SE'] }], ['iPad', { dev: devices['iPad Mini'] }], ['компьютер', { dev: { viewport: { width: 1280, height: 900 } } }]]) {
    const p = await open(b, { ...o, games }); let bad = []; const chk = async w => { if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad.push(w); };
    await wait(400); await chk('главная'); await p.click('#homeSeg [data-v=stat]'); await wait(200); await chk('статистика'); await tab(p, 'open'); await chk('дебюты'); await p.locator('#opList .cat').first().click(); await chk('дебют'); await btn(p, 'Учить'); await p.locator('#opPick li').first().click(); await wait(200); await chk('изучение');
    ok(!bad.length && !p.errors.length, `вёрстка: ${n}`, bad.join() + p.errors.join()); await p.context().close();
  }
}
srv.listen(0, async () => {
  const b = await chromium.launch(); const run = (n, f) => f(b).catch(e => { failed++; console.log(`  FAIL ${n}: ${e.message.split('\n').slice(0, 2).join(' ')} @${(e.stack.match(/openings\.cjs:(\d+)/g) || []).pop()}`); });
  const only = process.argv[2]; const all = { study, playEdit, integrate, layout }; await Promise.all(Object.entries(all).filter(([k]) => !only || k === only).map(([k, f]) => run(k, f)));
  const m = missing.filter(x => !/favicon/.test(x)); ok(!m.length, 'все файлы на месте', m.join()); await b.close(); srv.close(); console.log(failed ? `ПРОВАЛЕНО: ${failed}` : 'Все тесты прошли'); process.exit(failed ? 1 : 0);
});
