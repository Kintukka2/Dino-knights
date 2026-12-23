// Free-for-all: two or three opponents on one map.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, sideRealms, type GameConfig } from '../src/app/config';
import { UNITS } from '../src/data/defs';
import { Game } from '../src/game';
import { createAi } from '../src/sim/ai';
import type { AiDebug } from '../src/sim/ai';
import { GRASS, generateMap, joinStarts, terrainAt } from '../src/sim/map';
import { findTilePath } from '../src/sim/pathfinding';
import { createSkirmish } from '../src/sim/scenario';
import { hashWorld, step } from '../src/sim/world';
import type { Command, World } from '../src/sim/types';

const ffa = (over: Partial<GameConfig> = {}): GameConfig => ({ ...DEFAULT_CONFIG, enemyRealm: 'horde', extraEnemies: ['marsh', 'crown'], ...over });

describe('maps for more than two sides', () => {
  it('give every side an open, stocked corner that can be walked to from every other', () => {
    for (const size of [48, 64, 96]) for (let seed = 1; seed <= 25; seed++) {
      const m = generateMap(seed, size, 4);
      expect(m.starts.length).toBe(4);
      const home = m.starts[0]!;
      for (const s of m.starts) {
        const near = m.nodes.filter((n) => (n.x - s.x) ** 2 + (n.y - s.y) ** 2 <= 36);
        expect(near.filter((n) => n.kind === 'feed').length).toBeGreaterThanOrEqual(3);
        expect(near.filter((n) => n.kind === 'iron').length).toBeGreaterThanOrEqual(2);
        for (const c of m.camps) expect((c.x - s.x) ** 2 + (c.y - s.y) ** 2).toBeGreaterThan(16 * 16);
        if (s !== home) expect(findTilePath(m, 'land', home.x, home.y, s.x, s.y).length, `seed ${seed} size ${size}`).toBeGreaterThan(0);
      }
    }
  });

  it('cut a pass to a walled-off start', () => {
    const m = generateMap(3, 48, 3);
    for (let y = 0; y < 48; y++) m.terrain[y * 48 + 24] = 2;
    joinStarts(m.terrain, 48, 48, m.starts);
    for (const s of m.starts.slice(1)) expect(findTilePath(m, 'land', m.starts[0]!.x, m.starts[0]!.y, s.x, s.y).length).toBeGreaterThan(0);
    expect(terrainAt(m, 24, 2)).not.toBe(GRASS);
  });

  it('leave two-sided maps exactly as they were', () => {
    expect(generateMap(7, 64, 2)).toEqual(generateMap(7, 64));
  });
});

describe('free-for-all', () => {
  it('sets up every side with its own corner, banner colour and handicap', () => {
    const w = createSkirmish(ffa({ difficulty: 'tyrant' }));
    const sides = w.players.filter((p) => !p.isNeutral);
    expect(sides.map((p) => p.realm)).toEqual(['crown', 'horde', 'marsh', 'crown']);
    expect(new Set(w.players.map((p) => p.color)).size).toBe(w.players.length);
    expect(sides.map((p) => p.incomeMult)).toEqual([1, 1.3, 1.3, 1.3]);
    expect(w.neutral).toBe(4);
    for (const p of sides) expect([...w.entities.values()].filter((e) => e.owner === p.id).length).toBe(5);
  });

  it('starts every computer side against a different rival', () => {
    for (const seed of [1, 2, 3, 4]) {
      const w = createSkirmish(ffa({ seed }));
      const goals = [0, 1, 2, 3].map((id) => (createAi(id, 'warlord', w) as unknown as AiDebug).mind.enemyStart);
      expect(new Set(goals.map((g) => `${g.x},${g.y}`)).size).toBe(4);
      goals.forEach((g, id) => expect(g).not.toEqual(w.map.starts[id]));
    }
  });

  const kill = (w: World, id: number): void => {
    for (const e of [...w.entities.values()]) if (e.owner === id && UNITS[e.defId]?.isCarrier) w.entities.delete(e.id);
  };
  const tick = (g: Game): void => g.update(50);

  it('goes on until the last enemy falls, and says who is out', () => {
    const g = new Game({ config: ffa({ extraEnemies: ['marsh'], neutrals: false }), aiFactory: createAi });
    const said: string[] = [];
    g.toast = (m) => said.push(m);
    tick(g);
    kill(g.world, 1);
    tick(g);
    expect(g.summary).toBeNull();
    expect(said).toContain('Out of the war: The Horde. 1 enemy left.');
    kill(g.world, 2);
    tick(g);
    expect(g.summary?.outcome).toBe('victory');
  });

  it('ends in defeat as soon as the player is out, by loss or by resigning', () => {
    const lost = new Game({ config: ffa(), aiFactory: createAi });
    tick(lost);
    kill(lost.world, 0);
    tick(lost);
    expect(lost.summary).toMatchObject({ outcome: 'defeat', reason: 'elimination' });
    const quit = new Game({ config: ffa() });
    quit.issue({ type: 'resign', player: 0 });
    tick(quit);
    expect(quit.summary).toMatchObject({ outcome: 'defeat', reason: 'resign' });
  });

  it('drops a beaten rival from a computer side\'s plans', () => {
    const w = createSkirmish(ffa({ fog: false }));
    const mind = (createAi(1, 'warlord', w) as unknown as AiDebug).mind;
    mind.observe(w);
    const first = mind.rivals[0]!;
    kill(w, first.id);
    step(w);
    mind.observe(w);
    expect(mind.rivals.map((r) => r.id)).not.toContain(first.id);
    expect(mind.enemyStart).toEqual(mind.rivals[0]!.start);
    expect([...mind.seenUnits.values()].some((s) => s.owner === first.id)).toBe(false);
  });

  it('walks a lone computer base off exhausted ground instead of replanting on it', () => {
    const w = createSkirmish(ffa({ extraEnemies: [], neutrals: false, fog: false, seed: 5 }));
    const base = [...w.entities.values()].find((e) => e.owner === 1 && UNITS[e.defId]?.isCarrier)!;
    const from = { x: base.x, y: base.y };
    base.state = 'planted';
    for (const n of w.map.nodes) if (Math.hypot(n.x * 1000 - from.x, n.y * 1000 - from.y) < 9000) n.amount = 0;
    w.players[1]!.feed = w.players[1]!.iron = 0;
    w.tick = 8000;
    const ai = createAi(1, 'warlord', w);
    for (let i = 0; i < 1600; i++) {
      const cmds: Command[] = [];
      ai.update(w, (x) => cmds.push(x));
      step(w, cmds);
    }
    expect(Math.hypot(base.x - from.x, base.y - from.y)).toBeGreaterThan(5000);
  });

  it('plays a four-way game to a winner, the same way twice', () => {
    const play = (max: number): World => {
      const c = ffa({ seed: 11 });
      const w = createSkirmish(c);
      const ais = sideRealms(c).map((_, id) => createAi(id, 'warlord', w));
      while (!w.over && w.tick < max) {
        const cmds: Command[] = [];
        for (const a of ais) a.update(w, (x) => cmds.push(x));
        step(w, cmds);
      }
      return w;
    };
    expect(hashWorld(play(4000))).toBe(hashWorld(play(4000)));
    const w = play(48000);
    expect(w.over).toBe(true);
    for (const p of w.players) if (!p.isNeutral) expect(p.stats.unitsTrained).toBeGreaterThan(5);
  }, 240000);
});
