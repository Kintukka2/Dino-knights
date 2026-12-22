// AI against AI, headless, both sides under fog. The default run is a few full games and a determinism check.
// Set DK_SWEEP=1 for the balance sweep (3 x 3 realms x 5 seeds x 2 difficulties); it prints win rates per matchup.
import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../src/app/config';
import type { Realm } from '../src/data/defs';
import { runMatch, mmss, type MatchResult } from '../tools/sim/runner';

const TICK_CAP = 36000; // 30 game minutes
const REALMS: Realm[] = ['crown', 'horde', 'marsh'];

function row(label: string, r: MatchResult): string {
  const who = r.winner < 0 ? 'draw' : `p${r.winner}`;
  return [
    label.padEnd(18), who.padEnd(5), mmss(r.ticks).padEnd(6), `trained ${r.trained.join('/')}`.padEnd(15), `peak pop ${r.peakPop.join('/')}`.padEnd(18),
    `rejected ${r.rejected.join('/')}`,
  ].join(' ');
}

describe('AI vs AI', () => {
  it('finishes full games for several pairings without throwing, and prints a summary', () => {
    const pairs: [Realm, Realm, number][] = [['crown', 'horde', 7], ['horde', 'marsh', 11], ['marsh', 'crown', 2024]];
    const lines = ['match              won   time   trained         peak pop           rejected'];
    for (const [a, b, seed] of pairs) {
      const r = runMatch({ seed, realms: [a, b], maxTicks: TICK_CAP });
      lines.push(row(`${a} v ${b} #${seed}`, r));
      expect(r.over || r.ticks === TICK_CAP).toBe(true);
      expect(r.ticks).toBeLessThanOrEqual(TICK_CAP);
      if (r.over) expect([0, 1]).toContain(r.winner);
      expect(r.trained[0]).toBeGreaterThan(5);
      expect(r.trained[1]).toBeGreaterThan(5);
      const cmds = r.commands[0]! + r.commands[1]!;
      expect((r.rejected[0]! + r.rejected[1]!) / Math.max(1, cmds)).toBeLessThan(0.02);
    }
    console.log(`\n${lines.join('\n')}\n`);
  }, 240000);

  it('is deterministic: the same seed twice gives the same final state hash', () => {
    const a = runMatch({ seed: 99, realms: ['marsh', 'crown'], maxTicks: 9000 });
    const b = runMatch({ seed: 99, realms: ['marsh', 'crown'], maxTicks: 9000 });
    expect(a.hash).toBe(b.hash);
    expect(a.commands).toEqual(b.commands);
    const c = runMatch({ seed: 100, realms: ['marsh', 'crown'], maxTicks: 9000 });
    expect(c.hash).not.toBe(a.hash);
  }, 120000);

  it('plays on every map size and without fog', () => {
    for (const mapSize of ['small', 'large'] as const) {
      const r = runMatch({ seed: 5, realms: ['horde', 'horde'], mapSize, maxTicks: 6000 });
      expect(r.trained[0]).toBeGreaterThan(0);
    }
    const open = runMatch({ seed: 6, realms: ['crown', 'marsh'], fog: false, neutrals: false, maxTicks: 6000 });
    expect(open.rejected[0]! + open.rejected[1]!).toBeLessThan(10);
  }, 120000);
});

describe.runIf(process.env.DK_SWEEP)('balance sweep', () => {
  it('prints win rates per realm matchup and difficulty', () => {
    const seeds = [1, 2, 3, 4, 5];
    const out: string[] = [];
    for (const d of ['warlord', 'tyrant'] as Difficulty[]) {
      out.push(`\n== ${d} vs ${d} ==  (wins for the first-listed realm as player 0 / second as player 1 / draws; mean minutes)`);
      for (const a of REALMS) {
        for (const b of REALMS) {
          let w0 = 0;
          let w1 = 0;
          let draws = 0;
          let ticks = 0;
          for (const seed of seeds) {
            const r = runMatch({ seed, realms: [a, b], difficulties: [d, d], maxTicks: TICK_CAP });
            expect(r.ticks).toBeLessThanOrEqual(TICK_CAP);
            if (r.winner === 0) w0++;
            else if (r.winner === 1) w1++;
            else draws++;
            ticks += r.ticks;
          }
          out.push(`${a.padEnd(6)} v ${b.padEnd(6)}  ${w0} / ${w1} / ${draws}   ${mmss(ticks / seeds.length)}`);
        }
      }
    }
    console.log(out.join('\n'));
  }, 3600000);
});
