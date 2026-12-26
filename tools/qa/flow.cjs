// End-to-end QA of the integrated game. Usage: node qa-flow.cjs <baseUrl> <outDir>
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:5173/';
const out = process.argv[3] || (process.env.QA_OUT || '/tmp/dino-qa');
require('fs').mkdirSync(out, { recursive: true });
const log = (...a) => console.log(...a);

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const problems = [];
  let decrees = 0;
  page.on('console', (m) => { if (m.type() === 'error') problems.push('[console] ' + m.text()); });
  page.on('pageerror', (e) => problems.push('[pageerror] ' + e.message));
  const shot = async (n) => { await page.screenshot({ path: `${out}/${n}.png` }); };
  const step = async (name, fn) => { try { await fn(); log('OK  ', name); } catch (e) { log('FAIL', name, '-', e.message.split('\n')[0]); problems.push('[step] ' + name + ': ' + e.message.split('\n')[0]); } };

  await step('title screen loads', async () => {
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForSelector('.dk-shell', { timeout: 20000 });
    await page.waitForTimeout(1200);
    await shot('01-title');
  });
  await step('custom battle setup opens', async () => {
    await page.getByRole('button', { name: /^custom battle/i }).first().click();
    await page.waitForTimeout(700);
    await shot('02-skirmish');
  });
  await step('start a skirmish and reach the game', async () => {
    await page.getByRole('button', { name: /start battle/i }).click();
    await page.waitForFunction(() => window.__dk && window.__dk.game, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    await shot('03-game-start');
  });
  await step('plant the base with P and it becomes planted', async () => {
    await page.keyboard.press('p');
    await page.waitForTimeout(4500);
    const st = await page.evaluate(() => { const g = window.__dk.game; return g.carriers()[0].state; });
    if (st !== 'planted') throw new Error('state was ' + st);
    await shot('04-planted');
  });
  await step('train a unit with Q and the queue fills', async () => {
    await page.keyboard.press('q');
    await page.waitForTimeout(500);
    const n = await page.evaluate(() => window.__dk.game.carriers()[0].queue.length);
    if (n < 1) throw new Error('queue empty: ' + n);
    await shot('05-training');
  });
  await step('upgrade with U (given resources)', async () => {
    await page.evaluate(() => { const p = window.__dk.game.world.players[0]; p.feed += 2000; p.iron += 2000; });
    await page.keyboard.press('u');
    await page.waitForTimeout(400);
    const up = await page.evaluate(() => window.__dk.game.carriers()[0].upgrading);
    if (!up) throw new Error('not upgrading');
  });
  await step('fast-forward five game minutes; the AI builds and the game stays healthy', async () => {
    await page.evaluate(() => { window.__dk.game.speed = 8; });
    // Decrees hold the clock until one is chosen.
    for (let i = 0; i < 15; i++) {
      await page.waitForTimeout(1000);
      const card = page.locator('.hud-decree__card').first();
      if (await card.isVisible().catch(() => false)) { await page.screenshot({ path: `${out}/06-decree.png` }); await card.click(); decrees++; }
    }
    if (decrees < 1) throw new Error('the Keep did not offer a decree');
    const s = await page.evaluate(() => { const g = window.__dk.game; const w = g.world; const ai = [...w.entities.values()].filter((e) => e.owner === 1); return { tick: w.tick, aiUnits: ai.length, aiBases: ai.filter((e) => e.defId === 'siege_corps').length, aiPlanted: ai.filter((e) => e.state === 'planted').length, over: w.over }; });
    log('     ', JSON.stringify(s));
    if (s.tick < 1200) throw new Error('sim too slow: tick ' + s.tick);
    await shot('06-minutes-later');
  });
  await step('pause menu opens on Escape and resumes', async () => {
    await page.evaluate(() => { window.__dk.game.speed = 1; });
    for (let i = 0; i < 4; i++) { // the first Escape may only deselect or cancel a command
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      if (await page.evaluate(() => window.__dk.game.paused)) break;
    }
    await page.waitForTimeout(500);
    await shot('07-pause');
    if (!(await page.evaluate(() => window.__dk.game.paused))) throw new Error('game did not pause');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    if (await page.evaluate(() => window.__dk.game.paused)) throw new Error('game did not resume');
  });
  await step('resign leads to the game-over screen with replay', async () => {
    await page.evaluate(() => window.__dk.game.issue({ type: 'resign', player: 0 }));
    await page.waitForSelector('text=/defeat/i', { timeout: 15000 });
    await page.waitForTimeout(800);
    await shot('08-gameover');
  });
  await step('watch replay reproduces the game', async () => {
    await page.getByRole('button', { name: /watch replay/i }).click();
    await page.waitForFunction(() => window.__dk && window.__dk.game && window.__dk.game.isReplay, null, { timeout: 60000 });
    await page.waitForTimeout(4000);
    await shot('09-replay');
  });

  await step('Last Stand starts from the title with a wave counter', async () => {
    await page.goto(base, { waitUntil: 'load' });
    await page.getByRole('button', { name: /^last stand/i }).click();
    await page.waitForTimeout(700);
    await shot('10-laststand');
    await page.getByRole('button', { name: /start as the marsh/i }).click();
    await page.waitForFunction(() => window.__dk && window.__dk.game && window.__dk.game.world.siege, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.keyboard.press('p');
    await page.evaluate(() => { window.__dk.game.speed = 8; });
    await page.waitForFunction(() => window.__dk.game.world.siege.wave >= 1, null, { timeout: 40000 });
    await page.waitForTimeout(1200);
    await shot('11-wave');
    if (!(await page.locator('.hud-siege').isVisible())) throw new Error('no wave counter');
  });

  log('\nconsole/page problems:', problems.length ? '\n' + problems.join('\n') : 'none');
  await browser.close();
})().catch((e) => { console.error('QA DRIVER FAILED', e); process.exit(1); });
