// Сценарные тесты chess.html в настоящем браузере: node tools/test-chess.cjs (нужен playwright с Chromium).
// Chess.com подменён заглушкой, движок настоящий.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), T = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': T[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const L1 = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#';
const L2 = '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 5. cxd5 exd5 6. Nxd5 Nxd5 7. Bxd8 Bb4+ 8. Qd2 Bxd2+ 9. Kxd2 Kxd8 10. e4 N5f6 11. f3 Re8 12. Bc4 Nb6 13. Bb3 Bd7';
const NOW = Math.floor(Date.now() / 1000);
const game = (n, line, ago) => ({ url: 'https://www.chess.com/game/live/' + n, rules: 'chess', end_time: NOW - ago, time_class: 'blitz', white: { username: 'k1t92', rating: 300, result: 'win' }, black: { username: 'opp' + n, rating: 310, result: 'resigned' },
  pgn: `[White "k1t92"]\n[Black "opp${n}"]\n[Result "1-0"]\n[UTCTime "00:00:${String(n % 60).padStart(2, '0')}"]\n\n${line} 1-0` });
let failed = 0;
const ok = (c, name, extra = '') => { console.log((c ? '  ok   ' : '  FAIL ') + name + (extra ? ` (${extra})` : '')); if (!c) failed++; };

async function open(browser, api) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => { window.__workers = 0; const W = Worker; window.Worker = class extends W { constructor(...a) { super(...a); window.__workers++; } }; });
  await c.route('https://api.chess.com/**', r => {
    const u = r.request().url(); api.log.push(u.split('/player/')[1]);
    if (api.status !== 200) return r.fulfill({ status: api.status, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
    const ym = u.split('/games/')[1], cur = new Date().toISOString().slice(0, 7).replace('-', '/');
    const body = ym === 'archives' ? { archives: [...(api.old ? ['https://api.chess.com/pub/player/k1t92/games/2020/01'] : []), 'https://api.chess.com/pub/player/k1t92/games/' + cur] } : { games: ym === cur ? api.games : ym === '2020/01' ? api.old || [] : [] };
    r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'last-modified': new Date(NOW * 1000 + api.ver * 1000).toUTCString() }, body: JSON.stringify(body) });
  });
  await c.addInitScript(() => { if (!localStorage.getItem('pgnReview.prefs')) localStorage.setItem('pgnReview.prefs', '{"tab":"list","depth":16}'); });
  const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/chess.html`);
  return p;
}
const vis = (p, v) => p.evaluate(v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
const sync = p => p.locator('#syncText').innerText();
const doneWait = (p, t = 60000) => p.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: t });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function testSync(b) {
  const api = { log: [], status: 200, ver: 1, games: [game(1, L1, 300)], old: [game(9, L2, 9e7)] }, out = [];
  const p = await open(b, api);
  await p.waitForSelector('.sync.s-ok');
  ok(await p.locator('#ccGames li').count() === 2, 'первая загрузка: текущий месяц и недостающие старые');
  ok(/^Актуально · проверено в \d\d:\d\d:\d\d$/.test(await sync(p)), 'статус и время синхронизации');
  api.log.length = 0; api.games = [...api.games, game(2, L2, 5)]; api.ver++;
  const t0 = Date.now(); await p.waitForFunction(() => document.querySelectorAll('#ccGames li').length === 3, null, { timeout: 30000 });
  ok(true, 'новая партия появилась сама, без перезагрузки', ((Date.now() - t0) / 1000).toFixed(1) + ' с');
  ok(api.log.length === 1, 'на это ушёл один запрос', api.log.join());
  ok((await p.locator('#ccGames li').first().innerText()).includes('opp2'), 'новая партия сверху');
  await vis(p, 'hidden'); api.log.length = 0; await wait(23000);
  ok(api.log.length === 0, 'скрытая вкладка не опрашивает');
  api.games = [...api.games, game(3, L1, 1)]; api.ver++; await vis(p, 'visible');
  await p.waitForFunction(() => document.querySelectorAll('#ccGames li').length === 4, null, { timeout: 3000 });
  ok(true, 'возврат в приложение проверяет сразу');
  await wait(300); api.log.length = 0; await p.reload(); await p.waitForSelector('#ccGames li');
  await p.waitForSelector('.sync.s-ok');
  ok(api.log.length === 1 && !api.log[0].includes('archives'), 'повторное открытие: партии из базы, один запрос', api.log.join());
  api.status = 429; api.log.length = 0; await p.click('#reloadBtn'); await p.waitForSelector('.sync.s-err');
  ok((await sync(p)).includes('просит подождать'), '429 показан как ошибка', await sync(p));
  await p.click('#reloadBtn'); await wait(500);
  ok(api.log.length === 1, 'после 429 даже кнопка не шлёт запросы раньше срока');
  ok(await p.locator('#ccGames li').count() === 4, 'при ошибке партии остаются на экране');
  ok(!p.errors.length, 'нет ошибок в консоли', p.errors.join('; ')); await p.context().close();
}
async function testAnalysis(b) {
  const api = { log: [], status: 200, ver: 1, games: [game(1, L1, 300), game(2, L2, 200)] };
  const p = await open(b, api); await p.waitForSelector('.sync.s-ok');
  const open2 = i => p.locator('#ccGames button').nth(i).click();
  const quick = () => p.waitForFunction(() => parseFloat(document.getElementById('progQuick').style.width) >= 100);
  const deep = () => p.evaluate(() => parseFloat(document.getElementById('progBar').style.width) || 0);
  await open2(0); await p.selectOption('#anDepth', '20'); await quick();
  ok(await p.locator('#graph *').count() > 0 && !(await p.locator('#progress').getAttribute('class')).includes('done'), 'черновик виден, пока идёт глубокий анализ');
  await p.click('#nextBtn'); await p.click('#nextBtn');
  ok(await p.locator('#moves .cur').count() === 1, 'по ходам можно ходить во время анализа');
  await p.waitForFunction(() => parseFloat(document.getElementById('progBar').style.width) > 15, null, { timeout: 60000 });
  ok(/гл\. \d+/.test(await p.locator('#progNow').innerText()), 'показаны позиции и глубина', await p.locator('#progNow').innerText());
  await p.click('#anToggle'); const at = await deep(); await wait(1200);
  ok(await deep() === at && /Остановлено/.test(await p.locator('#progText').innerText()), 'стоп действительно останавливает', at + '%');
  await p.reload(); await p.waitForSelector('#ccGames li'); await open2(0); await wait(150);
  ok(await deep() >= at, 'после перезагрузки готовое не потеряно', await deep() + '%');
  await p.selectOption('#anDepth', '14'); await doneWait(p);
  ok(/глубина 14/.test(await p.locator('#progText').innerText()), 'смена глубины', await p.locator('#progText').innerText());
  await p.click('#backBtn'); await p.waitForSelector('#listView:not([hidden])'); await open2(1);
  await p.selectOption('#anDepth', '22'); await wait(400);
  await p.click('#backBtn'); await p.waitForSelector('#listView:not([hidden])'); await open2(0); await wait(600);
  ok((await p.locator('#gameTitle').innerText()).includes('opp2') && await p.evaluate(() => window.__workers) <= 4, 'другая партия: старые задания сняты, движки не плодятся', 'воркеров ' + await p.evaluate(() => window.__workers));
  await p.selectOption('#anDepth', '14'); await doneWait(p); await p.click('#anRestart');
  ok(await p.evaluate(() => !document.getElementById('progress').classList.contains('done')), '«Заново» считает с нуля'); await doneWait(p);
  await p.evaluate(() => localStorage.removeItem('pgnReview.games.v1')); await p.reload(); await p.waitForSelector('#ccGames li');
  await p.evaluate(() => { const k = 'pgnReview.prefs'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), depth: 14 })); });
  await p.reload(); await p.waitForSelector('#ccGames li'); const t = Date.now(); await open2(0); await doneWait(p, 5000);
  ok(await p.evaluate(() => window.__workers) === 0, 'повторный разбор целиком из кэша, движок не запускался', Date.now() - t + ' мс');
  ok(!p.errors.length, 'нет ошибок в консоли', p.errors.join('; ')); await p.context().close();
}
srv.listen(0, async () => {
  const b = await chromium.launch();
  const run = (n, f) => f(b).catch(e => { failed++; console.log('  FAIL ' + n + ': ' + e.message.split('\n')[0]); });
  await Promise.all([run('синхронизация', testSync), run('анализ', testAnalysis)]);
  await b.close(); srv.close(); console.log(failed ? `ПРОВАЛЕНО: ${failed}` : 'Все тесты прошли'); process.exit(failed ? 1 : 0);
});
