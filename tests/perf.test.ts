import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/app/config';
import { UNIT_ORDER } from '../src/data/defs';
import { MT, toMT } from '../src/sim/core';
import { createSkirmish } from '../src/sim/scenario';
import { applyCommand, hashWorld, spawn, step } from '../src/sim/world';

/** A big two-sided brawl in the middle of the map: the worst case for targeting and steering. */
function brawl(units: number) {
  const w = createSkirmish({ ...DEFAULT_CONFIG, seed: 11, fog: true, neutrals: false });
  for (let y = 20; y < 44; y++) for (let x = 20; x < 44; x++) w.map.terrain[y * 64 + x] = 0;
  const combat = UNIT_ORDER.filter((id) => id !== 'siege_corps');
  const a: number[] = [];
  const b: number[] = [];
  for (let i = 0; i < units; i++) {
    const id = combat[i % combat.length] as string;
    const ua = spawn(w, 0, id, 22 + (i % 10), 22 + Math.floor(i / 10) % 8);
    const ub = spawn(w, 1, id, 34 + (i % 10), 22 + Math.floor(i / 10) % 8);
    ua.hp = ua.maxHp = ua.maxHp * 3;
    ub.hp = ub.maxHp = ub.maxHp * 3;
    a.push(ua.id);
    b.push(ub.id);
  }
  applyCommand(w, { type: 'attackMove', player: 0, ids: a, x: toMT(40), y: toMT(26) });
  applyCommand(w, { type: 'attackMove', player: 1, ids: b, x: toMT(26), y: toMT(26) });
  return w;
}

describe('performance', () => {
  it('keeps a 300-unit battle well inside a 50 ms tick, and stays deterministic', () => {
    const w = brawl(150);
    expect(w.entities.size).toBeGreaterThanOrEqual(300);
    const t0 = performance.now();
    let worst = 0;
    for (let i = 0; i < 300; i++) {
      const s = performance.now();
      step(w);
      worst = Math.max(worst, performance.now() - s);
    }
    const avg = (performance.now() - t0) / 300;
    console.log(`300-unit brawl: avg ${avg.toFixed(2)} ms/tick, worst ${worst.toFixed(1)} ms, ${w.entities.size} left, tick ${w.tick}`);
    expect(avg).toBeLessThan(25);
    const w2 = brawl(150);
    for (let i = 0; i < 300; i++) step(w2);
    expect(hashWorld(w2)).toBe(hashWorld(w));
    void MT;
  });
});
