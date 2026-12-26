const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const problems = []; page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 160)); }); page.on('pageerror', (e) => problems.push(e.message));
  const step = async (n, f) => { try { await f(); console.log('OK  ', n); } catch (e) { console.log('FAIL', n, '-', e.message.split('\n')[0]); problems.push(n); } };
  await page.goto((process.argv[2] || 'http://localhost:5173/') + '?quick=1&seed=2024&neutrals=0&fog=0', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__dk && window.__dk.game, null, { timeout: 90000 });
  await page.waitForTimeout(2000);
  const toScreen = (t) => page.evaluate((t) => { const v = window.__dk.view; return { x: v.world.x + t.x * 64 * v.zoom, y: v.world.y + t.y * 64 * v.zoom }; }, t);
  const unit = (def) => page.evaluate((def) => { const e = [...window.__dk.game.world.entities.values()].find((e) => e.owner === 0 && e.defId === def); return { id: e.id, x: e.x / 1000, y: e.y / 1000 - 0.8 }; }, def);

  await step('click on a Royal Guard selects just it', async () => {
    const u = await unit('royal_guard'); const s = await toScreen(u);
    await page.mouse.click(s.x, s.y);
    const sel = await page.evaluate(() => [...window.__dk.game.selected].map((id) => window.__dk.game.world.entities.get(id).defId));
    if (sel.length !== 1 || sel[0] !== 'royal_guard') throw new Error('selected ' + sel);
  });
  await step('right-click ground sends it there, fighting on the way', async () => {
    const u = await unit('royal_guard');
    await page.mouse.click(420, 300, { button: 'right' });
    await page.waitForTimeout(300);
    const st = await page.evaluate((id) => { const e = window.__dk.game.world.entities.get(id); return { state: e.state, order: e.order.type }; }, u.id);
    if (st.order !== 'attackMove') throw new Error('order ' + st.order);
  });
  await step('drag-box selects several units', async () => {
    await page.evaluate(() => window.__dk.game.selected.clear());
    const b = await page.evaluate(() => { const g = window.__dk.game; const base = g.carriers()[0]; return { x: base.x / 1000, y: base.y / 1000 }; });
    const a = await toScreen({ x: b.x - 3, y: b.y - 14 }), c = await toScreen({ x: b.x + 14, y: b.y - 3 });
    await page.mouse.move(Math.max(5, a.x), Math.max(70, a.y)); await page.mouse.down(); await page.mouse.move(Math.min(1270, c.x), Math.min(480, c.y), { steps: 8 }); await page.mouse.up();
    const n = await page.evaluate(() => window.__dk.game.selected.size);
    if (n < 2) throw new Error('selected ' + n);
  });
  await step('A then click issues attack-move', async () => {
    await page.keyboard.press('a'); await page.mouse.click(640, 250);
    const orders = await page.evaluate(() => [...window.__dk.game.selected].map((id) => window.__dk.game.world.entities.get(id)).filter(Boolean).map((e) => e.order.type));
    if (!orders.includes('attackMove')) throw new Error('orders ' + orders);
  });
  await step('minimap click moves the camera', async () => {
    const before = await page.evaluate(() => window.__dk.view.world.x);
    const mm = await page.locator('.hud-mm__cv').boundingBox(); await page.mouse.click(mm.x + mm.width * 0.85, mm.y + mm.height * 0.2); await page.waitForTimeout(1500);
    const after = await page.evaluate(() => window.__dk.view.world.x);
    if (Math.abs(after - before) < 5) throw new Error('camera did not move');
  });
  await step('H returns to the base, P plants, then clicking the Q button trains', async () => {
    await page.keyboard.press('h'); await page.waitForTimeout(1200);
    const b = await page.evaluate(() => { const base = window.__dk.game.carriers()[0]; return { x: base.x / 1000, y: base.y / 1000 - 1.5, id: base.id }; });
    const s = await toScreen(b); await page.mouse.click(s.x, s.y);
    await page.keyboard.press('p'); await page.waitForTimeout(4200);
    const q = page.locator('button', { hasText: /120/ }).first();
    await q.click(); await page.waitForTimeout(400);
    const n = await page.evaluate(() => window.__dk.game.carriers()[0].queue.length);
    if (n < 1) throw new Error('queue ' + n);
  });
  await step('a double right-click runs instead', async () => {
    await page.keyboard.press('0');
    await page.mouse.click(700, 300, { button: 'right', clickCount: 2 });
    await page.waitForTimeout(300);
    const orders = await page.evaluate(() => [...window.__dk.game.selected].map((id) => window.__dk.game.world.entities.get(id).order.type));
    if (!orders.includes('move')) throw new Error('orders ' + orders);
  });
  await step('Ctrl+1 sets a group and 1 recalls it', async () => {
    await page.evaluate(() => { const g = window.__dk.game; g.selected.clear(); [...g.world.entities.values()].filter((e) => e.owner === 0 && e.defId === 'flanker').forEach((e) => g.selected.add(e.id)); });
    await page.keyboard.press('Control+1');
    await page.evaluate(() => window.__dk.game.selected.clear());
    await page.keyboard.press('1');
    const n = await page.evaluate(() => window.__dk.game.selected.size);
    if (n < 1) throw new Error('recalled ' + n);
  });
  console.log('problems:', problems.length ? problems : 'none');
  await browser.close();
})();
