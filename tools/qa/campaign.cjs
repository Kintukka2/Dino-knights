const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:5173/';
const out = process.env.QA_OUT || '/tmp/dino-qa'; require('fs').mkdirSync(out, { recursive: true });
const log = (...a) => console.log(...a);
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push('[console] ' + m.text().slice(0, 200)); });
  page.on('pageerror', (e) => problems.push('[pageerror] ' + e.message));
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const step = async (name, fn) => { try { await fn(); log('OK  ', name); } catch (e) { log('FAIL', name, '-', e.message.split('\n')[0]); problems.push('[step] ' + name); } };
  await page.goto(base, { waitUntil: 'load' });
  await page.addInitScript(() => localStorage.removeItem('dino-knights.campaign.v1'));
  await page.evaluate(() => localStorage.removeItem('dino-knights.campaign.v1'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.dk-shell'); await page.waitForTimeout(1000);

  await step('campaign screen lists five missions, only the first unlocked', async () => {
    await page.getByRole('button', { name: /^campaign/i }).first().click();
    await page.waitForTimeout(800);
    await shot('20-campaign');
    const n = await page.evaluate(() => [document.querySelectorAll('.dk-mission').length, document.querySelectorAll('.dk-mission.is-locked').length]);
    if (n.join() !== '5,4') throw new Error('missions, locked: ' + n);
  });
  await step('mission 1 briefing opens', async () => {
    await page.evaluate(() => window.__dkHooks.startMission('first-roots'));
    await page.waitForSelector('.dk-brief', { timeout: 10000 });
    await page.waitForTimeout(500);
    await shot('21-briefing');
  });
  await step('starting the mission loads the game with objectives and fog off', async () => {
    await page.locator('.dk-modal').getByRole('button', { name: /start mission/i }).click();
    await page.waitForFunction(() => window.__dk && window.__dk.game && window.__dk.game.mission, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    const s = await page.evaluate(() => { const g = window.__dk.game; return { id: g.mission.id, objectives: g.objectives.length, fog: g.world.fog, mode: g.config.mode, enemyAi: g.mission.enemyAi }; });
    log('     ', JSON.stringify(s));
    if (s.id !== 'first-roots' || s.objectives < 3) throw new Error('bad mission state');
    await shot('22-mission1');
  });
  await step('mission victory shows the outro, saves progress and unlocks mission 2', async () => {
    await page.evaluate(() => { const g = window.__dk.game; g.mission.objectives.forEach((o) => { o.check = () => true; }); });
    await page.waitForSelector('.dk-brief', { timeout: 20000 });
    await page.waitForTimeout(500);
    await shot('23-outro');
    await page.locator('.dk-modal').getByRole('button', { name: /continue/i }).click();
    await page.waitForSelector('text=/victory/i', { timeout: 15000 });
    await page.waitForTimeout(600);
    await shot('24-victory');
    const saved = await page.evaluate(() => localStorage.getItem('dino-knights.campaign.v1'));
    log('     ', saved);
    if (!saved || !saved.includes('first-roots')) throw new Error('progress not saved');
  });
  await step('Next mission opens the second briefing', async () => {
    await page.getByRole('button', { name: /next mission/i }).click();
    await page.waitForSelector('.dk-brief', { timeout: 10000 });
    if (!/hold the line/i.test(await page.locator('.dk-modal').innerText())) throw new Error('wrong briefing');
  });
  log('\nconsole/page problems:', problems.length ? '\n' + problems.join('\n') : 'none');
  await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
