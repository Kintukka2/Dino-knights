import { describe, expect, it } from 'vitest';
import { MT, Rng, dist, toMT } from '../src/sim/core';
import { GRASS, WATER, generateMap, terrainAt } from '../src/sim/map';
import { findPath, findTilePath, nearestPassable } from '../src/sim/pathfinding';
import { createSkirmish } from '../src/sim/scenario';
import { applyCommand, createWorld, hashWorld, spawn, step, type Command } from '../src/sim/world';
import { BASE_TIERS } from '../src/data/defs';

describe('rng', () => {
  it('is reproducible and seed-sensitive', () => {
    const a = new Rng(42), b = new Rng(42), c = new Rng(43);
    const sa = Array.from({ length: 8 }, () => a.next());
    expect(Array.from({ length: 8 }, () => b.next())).toEqual(sa);
    expect(Array.from({ length: 8 }, () => c.next())).not.toEqual(sa);
    expect(sa.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});

describe('map', () => {
  it('is identical for the same seed and differs for another', () => {
    const a = generateMap(7), b = generateMap(7), c = generateMap(8);
    expect(Array.from(a.terrain)).toEqual(Array.from(b.terrain));
    expect(a.nodes).toEqual(b.nodes);
    expect(Array.from(a.terrain)).not.toEqual(Array.from(c.terrain));
  });
  it('keeps start areas open land, with resource nodes nearby', () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const m = generateMap(seed);
      for (const s of m.starts) {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) expect(terrainAt(m, s.x + dx, s.y + dy)).toBe(GRASS);
        expect(m.nodes.filter((n) => (n.x - s.x) ** 2 + (n.y - s.y) ** 2 <= 100).length).toBeGreaterThan(0);
      }
    }
  });
  it('has a land route between the two starts on several seeds', () => {
    for (const seed of [1, 2, 3, 5, 8, 13, 21, 34]) {
      const m = generateMap(seed);
      const [a, b] = m.starts as [{ x: number; y: number }, { x: number; y: number }];
      expect(findTilePath(m, 'land', a.x, a.y, b.x, b.y).length).toBeGreaterThan(0);
    }
  });
});

describe('pathfinding', () => {
  it('never routes land units through water, but amphibious ones may cross it', () => {
    const m = generateMap(4);
    let checked = 0;
    for (let y = 0; y < m.height && checked < 5; y++) {
      for (let x = 0; x < m.width && checked < 5; x++) {
        if (terrainAt(m, x, y) !== WATER) continue;
        checked++;
        const p = nearestPassable(m, 'land', x, y);
        expect(p).not.toBeNull();
        expect(terrainAt(m, p!.x, p!.y)).toBe(GRASS);
        expect(nearestPassable(m, 'amphibious', x, y)).toEqual({ x, y });
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
  it('returns waypoints that are all passable tiles', () => {
    const m = generateMap(5);
    const [a, b] = m.starts as [{ x: number; y: number }, { x: number; y: number }];
    const path = findPath(m, 'land', toMT(a.x + 0.5), toMT(a.y + 0.5), toMT(b.x + 0.5), toMT(b.y + 0.5));
    expect(path.length).toBeGreaterThan(5);
    for (const p of path) expect(terrainAt(m, Math.floor(p.x / MT), Math.floor(p.y / MT))).toBe(GRASS);
  });
  it('flies straight for air units', () => {
    const m = generateMap(5);
    expect(findPath(m, 'air', 1500, 1500, 40_500, 40_500)).toEqual([{ x: 40_500, y: 40_500 }]);
  });
});

function scripted(): Command[][] {
  // commands keyed by tick for a small scripted game
  const w = createSkirmish(2024, 'crown', 'horde');
  const ids = [...w.entities.values()].filter((e) => e.owner === 0).map((e) => e.id);
  const carrier = ids[0] as number;
  const tgt = w.map.starts[0] as { x: number; y: number };
  const out: Command[][] = Array.from({ length: 400 }, () => []);
  out[2] = [{ type: 'move', player: 0, ids: ids.slice(1), x: toMT(tgt.x + 12), y: toMT(tgt.y - 10) }];
  out[5] = [{ type: 'plant', player: 0, id: carrier }];
  out[200] = [{ type: 'upgrade', player: 0, id: carrier }];
  return out;
}

function run(cmds: Command[][]): { hash: number; world: ReturnType<typeof createSkirmish> } {
  const w = createSkirmish(2024, 'crown', 'horde');
  for (const c of cmds) step(w, c);
  return { hash: hashWorld(w), world: w };
}

describe('simulation', () => {
  it('is deterministic: same seed + same commands = same state hash', () => {
    const cmds = scripted();
    expect(run(cmds).hash).toBe(run(cmds).hash);
  });
  it('diverges when the commands differ', () => {
    const a = scripted();
    const b = scripted();
    b[2] = [];
    expect(run(a).hash).not.toBe(run(b).hash);
  });
  it('moves units along their path and stops them at the destination', () => {
    const w = createSkirmish(2024, 'crown', 'horde');
    const unit = [...w.entities.values()].find((e) => e.owner === 0 && e.defId === 'flanker')!;
    const goal = { x: unit.x + 6 * MT, y: unit.y };
    applyCommand(w, { type: 'move', player: 0, ids: [unit.id], x: goal.x, y: goal.y });
    expect(unit.state).toBe('moving');
    for (let i = 0; i < 400 && unit.state === 'moving'; i++) step(w);
    expect(unit.state).toBe('idle');
    expect(dist(unit.x, unit.y, goal.x, goal.y)).toBeLessThan(MT);
  });
  it('ignores commands for units the player does not own', () => {
    const w = createSkirmish(2024, 'crown', 'horde');
    const enemy = [...w.entities.values()].find((e) => e.owner === 1)!;
    expect(applyCommand(w, { type: 'move', player: 0, ids: [enemy.id], x: 5000, y: 5000 }).ok).toBe(false);
    expect(applyCommand(w, { type: 'plant', player: 0, id: enemy.id }).ok).toBe(false);
  });
});

describe('base carrier', () => {
  it('plants on open ground, takes time, then harvests nearby resources', () => {
    const w = createSkirmish(2024, 'crown', 'horde');
    const carrier = [...w.entities.values()].find((e) => e.owner === 0 && e.defId === 'siege_corps')!;
    expect(applyCommand(w, { type: 'plant', player: 0, id: carrier.id }).ok).toBe(true);
    expect(carrier.state).toBe('planting');
    const before = w.players[0]!.feed + w.players[0]!.iron;
    for (let i = 0; i < 200; i++) step(w);
    expect(carrier.state).toBe('planted');
    expect(w.players[0]!.feed + w.players[0]!.iron).toBeGreaterThan(before);
  });
  it('refuses to plant in water', () => {
    const w = createWorld(3, ['crown', 'horde']);
    let spot: { x: number; y: number } | null = null;
    for (let y = 2; y < w.map.height - 2 && !spot; y++) for (let x = 2; x < w.map.width - 2 && !spot; x++) if (terrainAt(w.map, x, y) === WATER) spot = { x, y };
    expect(spot).not.toBeNull();
    const c = spawn(w, 0, 'siege_corps', spot!.x, spot!.y);
    expect(applyCommand(w, { type: 'plant', player: 0, id: c.id })).toEqual({ ok: false, reason: 'needs open ground to plant' });
  });
  it('upgrades through all four tiers, charging the cost each time', () => {
    const w = createSkirmish(2024, 'crown', 'horde');
    const carrier = [...w.entities.values()].find((e) => e.owner === 0 && e.defId === 'siege_corps')!;
    const player = w.players[0]!;
    expect(applyCommand(w, { type: 'upgrade', player: 0, id: carrier.id }).reason).toBe('plant the base first');
    carrier.state = 'planted';
    player.feed = 5000;
    player.iron = 5000;
    for (const next of BASE_TIERS.slice(1)) {
      const f = player.feed, i = player.iron;
      expect(applyCommand(w, { type: 'upgrade', player: 0, id: carrier.id }).ok).toBe(true);
      expect(carrier.tier).toBe(next.tier);
      expect(player.feed).toBe(f - next.upgradeCost!.feed);
      expect(player.iron).toBe(i - next.upgradeCost!.iron);
    }
    expect(applyCommand(w, { type: 'upgrade', player: 0, id: carrier.id }).reason).toBe('already at the highest tier');
  });
  it('rejects an upgrade the player cannot afford', () => {
    const w = createSkirmish(2024, 'crown', 'horde');
    const carrier = [...w.entities.values()].find((e) => e.owner === 0 && e.defId === 'siege_corps')!;
    carrier.state = 'planted';
    w.players[0]!.feed = 0;
    expect(applyCommand(w, { type: 'upgrade', player: 0, id: carrier.id }).ok).toBe(false);
    expect(carrier.tier).toBe(1);
  });
});
