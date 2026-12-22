// Render harness: a fake world with every unit, a moving fog reveal and buttons for each SimEvent.
// Open /render-dev.html. Query: ?units=150&seed=2024&zoom=0.8&cx=12&cy=50&fog=1&q=2&ui=0&auto=1
import 'pixi.js/unsafe-eval';
import { PLANT_TICKS, UNITS, type Realm } from '../../data/defs';
import { toMT, toTiles } from '../../sim/core';
import type { SimEvent } from '../../sim/events';
import { GRASS, generateMap } from '../../sim/map';
import type { GameLike, REntity, RWorld } from '../contracts';
import { GameRenderer } from '../renderer';

const params = new URLSearchParams(location.search);
const num = (k: string, d: number): number => {
  const v = params.get(k);
  return v === null || v === '' ? d : Number(v);
};

interface Mover {
  e: REntity;
  tx: number;
  ty: number;
  wait: number;
}

const realms: Realm[] = ['crown', 'horde', 'marsh'];

async function main(): Promise<void> {
  const seed = num('seed', 2024);
  const map = generateMap(seed, num('size', 64));
  const world: RWorld = {
    seed, tick: 0, map,
    players: realms.map((realm, id) => ({ id, realm })),
    entities: new Map(),
    vis: realms.map(() => new Uint8Array(map.width * map.height)),
    fog: num('fog', 1) === 1,
  };
  const game = { world, alpha: 0, localPlayer: 0, selected: new Set<number>() };
  let nextId = 1;
  const movers: Mover[] = [];
  const unitIds = Object.keys(UNITS);

  const spawn = (owner: number, defId: string, tx: number, ty: number): REntity => {
    const def = UNITS[defId];
    const e: REntity = {
      id: nextId++, owner, defId, x: toMT(tx), y: toMT(ty), px: toMT(tx), py: toMT(ty),
      hp: def?.hp ?? 100, maxHp: def?.hp ?? 100, state: 'idle', facing: 1, tier: 1, timer: 0,
    };
    world.entities.set(e.id, e);
    return e;
  };

  const start = map.starts[0] as { x: number; y: number };
  const count = num('units', 150);
  const isGrass = (x: number, y: number): boolean => map.terrain[Math.floor(y) * map.width + Math.floor(x)] === GRASS;
  let k = 0;
  const kinds = unitIds.filter((id) => !UNITS[id]?.isCarrier);
  for (let i = 0; i < count; i++) {
    const defId = kinds[i % kinds.length] as string;
    const owner = i % 5 === 0 ? 1 : i % 7 === 0 ? 2 : 0;
    const a = (i * 2.399) % 6.28;
    const r = 3 + ((i * 37) % 100) / 100 * 14;
    const tx = Math.min(map.width - 2, Math.max(1, start.x + 8 + Math.cos(a) * r));
    const ty = Math.min(map.height - 2, Math.max(1, start.y - 8 + Math.sin(a) * r));
    const e = spawn(owner, defId, tx, ty);
    e.hp = Math.round(e.maxHp * (0.35 + ((i * 53) % 100) / 154));
    if (defId === 'shade_agent') e.cloaked = i % 2 === 0;
    movers.push({ e, tx, ty, wait: (i % 10) * 0.4 });
    k++;
  }
  const planter = spawn(0, 'siege_corps', start.x + 6, start.y - 4);
  const keep = spawn(1, 'siege_corps', start.x + 18, start.y - 4);
  keep.state = 'planted';
  keep.tier = Math.min(4, num('tier', 2));
  const keep2 = spawn(2, 'siege_corps', start.x + 6, start.y + 4);
  keep2.state = 'planted';
  keep2.tier = 3;
  game.selected.add(planter.id);
  for (let i = 0; i < 4; i++) game.selected.add(movers[i * 3]?.e.id ?? 0);

  const renderer = new GameRenderer();
  await renderer.init();
  await renderer.loadAssets(realms, { art: num('noart', 0) === 0 });
  const g = game as unknown as GameLike;
  renderer.buildTerrain(g);
  renderer.setQuality({ particles: num('q', 2) as 0 | 1 | 2 });
  renderer.camera.setViewport(renderer.app.screen.width, renderer.app.screen.height);
  renderer.zoom = num('zoom', 0.8);
  renderer.centerOnTile(num('cx', start.x + 8), num('cy', start.y - 6), g);

  const evAt = (): { x: number; y: number } => {
    const c = renderer.viewCentreTiles();
    return { x: c.x + (Math.random() - 0.5) * 4, y: c.y + (Math.random() - 0.5) * 3 };
  };
  const anyUnit = (owner = 0): REntity => [...world.entities.values()].find((e) => e.owner === owner && !UNITS[e.defId]?.isCarrier) ?? planter;
  const makers: Record<string, () => SimEvent> = {
    plantStart: () => ({ type: 'plantStart', id: planter.id, owner: 0, ...evAt() }),
    planted: () => ({ type: 'planted', id: planter.id, owner: 0, tier: 1, ...evAt() }),
    unplantStart: () => ({ type: 'unplantStart', id: planter.id, owner: 0, ...evAt() }),
    upgraded: () => ({ type: 'upgraded', id: planter.id, owner: 0, tier: 2, ...evAt() }),
    hit: () => ({ type: 'hit', target: anyUnit(1).id, owner: 1, amount: 20 + Math.random() * 60, killed: false, structure: false, ...evAt() }),
    hitStructure: () => ({ type: 'hit', target: keep.id, owner: 1, amount: 90, killed: false, structure: true, ...evAt() }),
    death: () => ({ type: 'death', id: 999, defId: 'flanker', owner: 1, structure: false, ...evAt() }),
    deathStructure: () => ({ type: 'death', id: 998, defId: 'siege_corps', owner: 1, structure: true, ...evAt() }),
    cannon: () => {
      const p = evAt();
      return { type: 'attack', attacker: anyUnit().id, target: 1, defId: 'powderback', owner: 0, x: p.x - 4, y: p.y + 1, tx: p.x + 3, ty: p.y - 1, ranged: true, splash: true };
    },
    arrow: () => {
      const p = evAt();
      return { type: 'attack', attacker: anyUnit().id, target: 1, defId: 'marsh_ranger', owner: 0, x: p.x - 3, y: p.y, tx: p.x + 2, ty: p.y - 1, ranged: true, splash: false };
    },
    melee: () => {
      const a = anyUnit();
      return { type: 'attack', attacker: a.id, target: 1, defId: a.defId, owner: 0, x: toTiles(a.x), y: toTiles(a.y), tx: toTiles(a.x) + 1, ty: toTiles(a.y), ranged: false, splash: false };
    },
    captureStart: () => ({ type: 'captureStart', target: keep.id, owner: 0, ...evAt() }),
    captured: () => ({ type: 'captured', target: keep.id, from: 1, to: 0, ...evAt() }),
    harvest: () => ({ type: 'harvest', owner: 0, kind: Math.random() < 0.5 ? 'feed' : 'iron', amount: 14, ...evAt() }),
    bounty: () => ({ type: 'bounty', owner: 0, feed: 30, iron: 12, ...evAt() }),
    command: () => ({ type: 'command', owner: 0, kind: 'move', ids: [1], ...evAt() }),
    attackCmd: () => ({ type: 'command', owner: 0, kind: 'attack', ids: [1], ...evAt() }),
    trained: () => ({ type: 'trained', id: 1, baseId: planter.id, defId: 'flanker', owner: 0, ...evAt() }),
    nodeDepleted: () => ({ type: 'nodeDepleted', kind: 'feed', ...evAt() }),
  };
  const fire = (name: string, times = 1): void => {
    const m = makers[name];
    if (!m) return;
    const evs: SimEvent[] = [];
    for (let i = 0; i < times; i++) evs.push(m());
    renderer.handleEvents(evs);
  };

  // ---- UI
  const dev = document.getElementById('dev') as HTMLElement;
  const mk = (label: string, fn: () => void): void => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    dev.appendChild(b);
  };
  for (const name of Object.keys(makers)) mk(name, () => fire(name));
  mk('burst x20 cannon', () => fire('cannon', 20));
  const toggle = (label: string, init: boolean, fn: (v: boolean) => void): void => {
    const l = document.createElement('label');
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.checked = init;
    c.onchange = () => fn(c.checked);
    l.append(c, label);
    dev.appendChild(l);
  };
  toggle('fog', world.fog === true, (v) => (world.fog = v));
  toggle('pause', false, (v) => (paused = v));
  for (const q of [0, 1, 2]) mk(`q${q}`, () => renderer.setQuality({ particles: q as 0 | 1 | 2 }));
  if (num('ui', 1) === 0) document.body.classList.add('hide-ui');

  // ---- fake simulation at 20 Hz
  let paused = false;
  let acc = 0;
  let plantClock = 0;
  const explored = new Uint8Array(map.width * map.height);
  let visTimer = 0;
  const TICK = 50;
  const stepUnits = (): void => {
    world.tick++;
    for (const m of movers) {
      const e = m.e;
      e.px = e.x;
      e.py = e.y;
      const def = UNITS[e.defId];
      if (!def) continue;
      if ((e.hitFlash ?? 0) > 0) e.hitFlash = (e.hitFlash ?? 0) - 1;
      if (m.wait > 0) {
        m.wait -= TICK / 1000;
        e.state = 'idle';
        continue;
      }
      const cx = toTiles(e.x);
      const cy = toTiles(e.y);
      const dx = m.tx - cx;
      const dy = m.ty - cy;
      const d = Math.hypot(dx, dy);
      if (d < 0.2) {
        m.wait = 1 + Math.random() * 4;
        for (let tries = 0; tries < 10; tries++) {
          const nx = Math.min(map.width - 2, Math.max(1, cx + (Math.random() - 0.5) * 22));
          const ny = Math.min(map.height - 2, Math.max(1, cy + (Math.random() - 0.5) * 22));
          if (isGrass(nx, ny)) { m.tx = nx; m.ty = ny; break; }
        }
        continue;
      }
      const step = (def.speed * TICK) / 1000;
      e.x += Math.round((dx / d) * step * 1000);
      e.y += Math.round((dy / d) * step * 1000);
      e.state = 'moving';
      if (Math.abs(dx) > 0.05) e.facing = dx > 0 ? 1 : -1;
    }
    // planter cycles plant -> planted -> unplant
    plantClock += TICK / 1000;
    planter.px = planter.x;
    planter.py = planter.y;
    if (planter.state === 'planting' || planter.state === 'unplanting') {
      planter.timer--;
      if (planter.timer <= 0) {
        if (planter.state === 'planting') {
          planter.state = 'planted';
          fire('planted');
        } else planter.state = 'idle';
      }
    } else if (plantClock > 9) {
      plantClock = 0;
      if (planter.state === 'idle') {
        planter.state = 'planting';
        planter.timer = PLANT_TICKS;
        renderer.handleEvents([{ type: 'plantStart', id: planter.id, owner: 0, x: toTiles(planter.x), y: toTiles(planter.y) }]);
      } else if (planter.state === 'planted') {
        planter.state = 'unplanting';
        planter.timer = PLANT_TICKS;
      }
    }
  };
  const updateVis = (tms: number): void => {
    const vis = (world.vis as Uint8Array[])[0] as Uint8Array;
    for (let i = 0; i < vis.length; i++) vis[i] = explored[i] ? 1 : 0;
    const reveal = (cx: number, cy: number, r: number): void => {
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(map.height - 1, Math.ceil(cy + r)); y++) {
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(map.width - 1, Math.ceil(cx + r)); x++) {
          if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) {
            vis[y * map.width + x] = 2;
            explored[y * map.width + x] = 1;
          }
        }
      }
    };
    for (const e of world.entities.values()) if (e.owner === 0) reveal(toTiles(e.x), toTiles(e.y), UNITS[e.defId]?.sight ?? 6);
    const a = tms / 3500;
    reveal(start.x + 8 + Math.cos(a) * 16, start.y - 6 + Math.sin(a) * 12, 6);
  };

  let last = performance.now();
  const samples: number[] = [];
  const raf: number[] = [];
  let frames = 0;
  renderer.app.ticker.add((tk) => {
    const now = performance.now();
    const dt = Math.min(100, now - last);
    last = now;
    renderer.edgeScroll(dt, mouse.x, mouse.y, true);
    if (!paused) {
      acc += dt;
      while (acc >= TICK) {
        stepUnits();
        acc -= TICK;
      }
    }
    game.alpha = acc / TICK;
    visTimer += dt;
    if (visTimer > 100) {
      visTimer = 0;
      updateVis(now);
    }
    renderer.render(g, now);
    frames++;
    samples.push(renderer.lastFrameMs);
    raf.push(tk.deltaMS);
    if (samples.length > 600) { samples.shift(); raf.shift(); }
    if (frames % 15 === 0) {
      const avg = (a: number[]): number => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
      const st = renderer.fx.stats();
      (document.getElementById('stats') as HTMLElement).textContent =
        `render() ${avg(samples).toFixed(2)} ms   frame ${avg(raf).toFixed(1)} ms (${(1000 / avg(raf)).toFixed(0)} fps)\n` +
        `entities ${world.entities.size}  particles ${st.ground}/${st.air}  proj ${st.projectiles}\nzoom ${renderer.zoom.toFixed(2)}  terrain ${(window as unknown as { __terrainMs?: number }).__terrainMs?.toFixed(0) ?? '?'} ms`;
    }
  });
  const mouse = { x: -1, y: -1 };
  window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  window.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1; });
  renderer.app.canvas.addEventListener('wheel', (e) => { e.preventDefault(); renderer.zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  let drag: { x: number; y: number } | null = null;
  renderer.app.canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    renderer.pan(-(e.clientX - drag.x), -(e.clientY - drag.y), g);
    drag = { x: e.clientX, y: e.clientY };
  });

  const stats = (): { cpuMs: number; frameMs: number; samples: number } => {
    const avg = (a: number[]): number => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
    return { cpuMs: avg(samples), frameMs: avg(raf), samples: samples.length };
  };
  Object.assign(window, {
    __dev: {
      renderer, game, world, fire, stats, movers,
      setFog: (v: boolean) => { world.fog = v; },
      setQuality: (q: 0 | 1 | 2) => renderer.setQuality({ particles: q }),
      view: (zoom: number, cx: number, cy: number) => { renderer.zoom = zoom; renderer.centerOnTile(cx, cy, g); },
      resetStats: () => { samples.length = 0; raf.length = 0; },
      terrainMs: (renderer as unknown as { terrain: { lastBuildMs: number } }).terrain.lastBuildMs,
      ready: true,
    },
  });
}

main().catch((err) => {
  console.error(err);
  const pre = document.createElement('pre');
  pre.style.cssText = 'color:#f0b0a0;padding:16px;white-space:pre-wrap;position:fixed;top:0;left:0;background:#000';
  pre.textContent = String(err instanceof Error ? err.stack : err);
  document.body.append(pre);
});
