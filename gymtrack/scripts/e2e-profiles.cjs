// Сценарий профилей: данные первого профиля → новый профиль Full Body 3 дня → тренировка → обратно.
// Запуск: npx vite preview --port 4317 &  затем node scripts/e2e-profiles.cjs <папка>
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || '.';
const BASE = process.env.BASE || 'http://localhost:4317';
require('fs').mkdirSync(SP + '/shots', { recursive: true });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const shot = (n) => p.screenshot({ path: `${SP}/shots/${n}.png` });
  const must = (c, m) => { if (!c) throw new Error('FAIL: ' + m); };

  await p.goto(BASE + '/'); await p.waitForSelector('text=START WORKOUT');
  // тренировка в профиле 1
  await p.click('text=START WORKOUT'); await p.waitForSelector('text=Упражнение 1 из');
  await p.locator('input[aria-label="Вес"]').first().fill('50');
  await p.locator('input[aria-label="Повторения"]').first().fill('8');
  await p.locator('button[aria-label="Готово"]').first().click();
  await p.click('text=Finish'); await p.click('text=Сохранить тренировку'); await p.waitForURL(/history\//);

  // новый профиль
  await p.goto(BASE + '/#/'); await p.waitForTimeout(400);
  await p.click('button[aria-label="Сменить профиль"]');
  await p.click('text=Новый профиль');
  await p.fill('input[placeholder="Например: Full Body"]', 'Full Body');
  await p.click('text=Full Body · 3 дня');
  await shot('p1-create');
  await Promise.all([p.waitForEvent('load'), p.click('text=Создать и открыть')]);
  await p.waitForSelector('text=START WORKOUT');
  await shot('p2-home');
  must(await p.locator('text=День 1').count() > 0, 'нет «День 1» на главной');
  must(await p.locator('text=Тренировок пока нет').count() > 0, 'новый профиль видит чужую историю');
  await p.goto(BASE + '/#/plan'); await p.waitForTimeout(500);
  await shot('p3-plan');
  must(await p.locator('h2:has-text("День 3")').count() === 1, 'нет трёх дней в плане');
  must(await p.locator('h2:has-text("День 4"), h2:has-text("Lower Body")').count() === 0, 'лишние дни');
  await p.goto(BASE + '/#/'); await p.waitForTimeout(300);
  await p.click('text=START WORKOUT'); await p.waitForSelector('text=Упражнение 1 из');
  must(await p.locator('h1:has-text("Жим ногами")').count() === 1, 'первое упражнение не жим ногами');
  must(await p.locator('input[aria-label="Вес"]').first().inputValue() === '60', 'стартовый вес 60 не подставлен');
  await shot('p4-live');
  await p.locator('input[aria-label="Повторения"]').first().fill('10');
  await p.locator('button[aria-label="Готово"]').first().click();
  await p.click('text=Finish'); await p.click('text=Сохранить тренировку'); await p.waitForURL(/history\//);
  await p.goto(BASE + '/#/'); await p.waitForTimeout(400);
  must(await p.locator('text=после A').count() > 0, 'цикл: следующая не после A');
  must(await p.locator('h2:has-text("День 2")').count() > 0, 'следующая по циклу не День 2');

  // обратно в профиль 1
  await p.click('button[aria-label="Сменить профиль"]');
  await Promise.all([p.waitForEvent('load'), p.click('text=Профиль 1')]);
  await p.waitForSelector('text=START WORKOUT');
  await p.goto(BASE + '/#/history'); await p.waitForTimeout(500);
  await shot('p5-history-main');
  const items = await p.locator('a, button').filter({ hasText: 'Upper Body' }).count();
  must(items === 1, 'в профиле 1 должна быть ровно одна тренировка, а не ' + items);
  await p.goto(BASE + '/#/settings'); await p.waitForTimeout(400);
  await shot('p6-settings');
  console.log('ERRORS:', errs.join(' | ') || 'none');
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
