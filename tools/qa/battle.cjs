const { chromium } = require('playwright');
require('fs').mkdirSync(process.env.QA_OUT || '/tmp/dino-qa', { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); }); page.on('pageerror', (e) => errs.push(e.message));
  await page.goto((process.argv[2] || 'http://localhost:5173/') + '?quick=1&realm=crown&enemy=horde&seed=2024&fog=0&neutrals=0', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__dk && window.__dk.game, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const g = window.__dk.game, w = g.world;
    const mine = [...w.entities.values()].filter((e) => e.owner === 0);
    const foes = [...w.entities.values()].filter((e) => e.owner === 1 && e.defId !== 'siege_corps');
    const base = mine.find((e) => e.defId === 'siege_corps');
    // stage: put the enemy squad 6 tiles from my squad, then fight
    const troops = mine.filter((e) => e !== base);
    foes.forEach((f, i) => { f.x = base.x + 9000 + (i % 2) * 1500; f.y = base.y - 1000 + i * 1200; f.px = f.x; f.py = f.y; f.path = []; f.state = 'idle'; });
    g.selected.clear(); troops.forEach((t) => g.selected.add(t.id));
    g.issue({ type: 'attackMove', player: 0, ids: troops.map((t) => t.id), x: base.x + 9000, y: base.y });
    foes.forEach((f) => g.issue({ type: 'attackMove', player: 1, ids: [f.id], x: base.x, y: base.y }));
    window.__dk.view.centerOnTile((base.x + 5000) / 1000, base.y / 1000, g);
    g.speed = 1;
    return { mine: troops.length, foes: foes.length };
  });
  console.log(JSON.stringify(info));
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${process.env.QA_OUT || '/tmp/dino-qa'}/50-battle.png` });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${process.env.QA_OUT || '/tmp/dino-qa'}/51-battle2.png` });
  const after = await page.evaluate(() => { const w = window.__dk.game.world; return { stats: w.players.map((p) => [p.stats.unitsKilled, p.stats.unitsLost]) }; });
  console.log(JSON.stringify(after), 'errors:', errs.length ? errs : 'none');
  await browser.close();
})();
