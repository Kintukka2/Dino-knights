// Headless match runner: plays AI against AI with no rendering.
// Imported by tests/ai-match.test.ts; also usable from any vitest file.
import { DEFAULT_CONFIG, type Difficulty, type GameConfig, type MapSize } from '../../src/app/config';
import { UNITS, type Realm } from '../../src/data/defs';
import { MT, TICK_RATE } from '../../src/sim/core';
import { createAi } from '../../src/sim/ai';
import type { AiController } from '../../src/sim/ai/types';
import { DIFFICULTY_INCOME, createSkirmish } from '../../src/sim/scenario';
import { hashWorld, step } from '../../src/sim/world';
import type { Command, World } from '../../src/sim/types';

export interface TaggedResult {
  player: number;
  cmd: Command;
  ok: boolean;
  reason?: string;
}

export interface MatchOptions {
  seed: number;
  realms: [Realm, Realm];
  difficulties?: [Difficulty, Difficulty];
  mapSize?: MapSize;
  fog?: boolean;
  neutrals?: boolean;
  maxTicks?: number;
  /** capture a snapshot at these ticks */
  sampleAt?: number[];
  /** called each tick after the step, for custom probes */
  onTick?: (world: World, results: TaggedResult[]) => void;
}

export interface PlayerSample {
  armyValue: number;
  gathered: number;
  pop: number;
  bases: number;
  tier: number;
  units: Record<string, number>;
  feed: number;
  iron: number;
}

export interface Sample {
  tick: number;
  players: PlayerSample[];
}

export interface MatchResult {
  winner: number;
  over: boolean;
  ticks: number;
  hash: number;
  commands: number[];
  rejected: number[];
  rejectReasons: Map<string, number>;
  trained: number[];
  peakPop: number[];
  /** first tick of each milestone per player, -1 if it never happened */
  firstTick: { plant: number[]; train: number[]; expand: number[]; attack: number[] };
  samples: Sample[];
  /** the world at the end of the run */
  final: Sample;
  world: World;
  ais: AiController[];
}

export function matchConfig(o: MatchOptions): GameConfig {
  const d = o.difficulties ?? ['warlord', 'warlord'];
  return {
    ...DEFAULT_CONFIG, seed: o.seed, mapSize: o.mapSize ?? 'medium', playerRealm: o.realms[0], enemyRealm: o.realms[1],
    difficulty: d[1], fog: o.fog ?? true, neutrals: o.neutrals ?? true,
  };
}

export function sample(world: World): Sample {
  const players = [0, 1].map((id): PlayerSample => {
    const p = world.players[id];
    const units: Record<string, number> = {};
    let armyValue = 0;
    let bases = 0;
    let tier = 0;
    for (const e of world.entities.values()) {
      if (e.owner !== id) continue;
      const def = UNITS[e.defId];
      if (!def) continue;
      if (def.isCarrier) {
        if (e.state === 'planted') {
          bases++;
          tier = Math.max(tier, e.tier);
        }
        continue;
      }
      units[e.defId] = (units[e.defId] ?? 0) + 1;
      if (def.attack) armyValue += def.cost.feed + def.cost.iron;
    }
    return {
      armyValue, gathered: (p?.stats.feedGathered ?? 0) + (p?.stats.ironGathered ?? 0), pop: p?.pop ?? 0, bases, tier, units,
      feed: Math.floor(p?.feed ?? 0), iron: Math.floor(p?.iron ?? 0),
    };
  });
  return { tick: world.tick, players };
}

/** Number of a player's combat units that are past 80% of the way from the map centre to the enemy start. */
function unitsInEnemyHalf(world: World, id: number): number {
  const mine = world.map.starts[id];
  const theirs = world.map.starts[1 - id];
  if (!mine || !theirs) return 0;
  const full = Math.hypot(mine.x - theirs.x, mine.y - theirs.y);
  let n = 0;
  for (const e of world.entities.values()) {
    if (e.owner !== id || !UNITS[e.defId]?.attack) continue;
    if (Math.hypot(e.x / MT - theirs.x, e.y / MT - theirs.y) < full * 0.4) n++;
  }
  return n;
}

export function runMatch(o: MatchOptions): MatchResult {
  const cfg = matchConfig(o);
  const d = o.difficulties ?? ['warlord', 'warlord'];
  const world = createSkirmish(cfg);
  // Player 1 already has its handicap from the scenario; give player 0 the same rule so the pairing is symmetric.
  const p0 = world.players[0];
  if (p0) p0.incomeMult = DIFFICULTY_INCOME[d[0]];
  const ais = [createAi(0, d[0], world), createAi(1, d[1], world)];
  const max = o.maxTicks ?? 36000;
  const commands = [0, 0];
  const rejected = [0, 0];
  const reasons = new Map<string, number>();
  const firstTick = { plant: [-1, -1], train: [-1, -1], expand: [-1, -1], attack: [-1, -1] };
  const samples: Sample[] = [];
  const sampleAt = new Set(o.sampleAt ?? []);
  while (!world.over && world.tick < max) {
    const issued: Command[] = [];
    for (const ai of ais) ai.update(world, (c) => issued.push(c));
    const tickNow = world.tick;
    const results = step(world, issued);
    const tagged: TaggedResult[] = issued.map((cmd, i) => ({ player: cmd.player, cmd, ok: results[i]?.ok ?? false, reason: results[i]?.reason }));
    for (const t of tagged) {
      commands[t.player] = (commands[t.player] ?? 0) + 1;
      if (!t.ok) {
        rejected[t.player] = (rejected[t.player] ?? 0) + 1;
        const key = `p${t.player} ${t.cmd.type}: ${t.reason ?? ''}`;
        reasons.set(key, (reasons.get(key) ?? 0) + 1);
        continue;
      }
      if (t.cmd.type === 'plant' && firstTick.plant[t.player] === -1) firstTick.plant[t.player] = tickNow;
      if (t.cmd.type === 'train' && firstTick.train[t.player] === -1) firstTick.train[t.player] = tickNow;
      if (t.cmd.type === 'train' && t.cmd.defId === 'siege_corps' && firstTick.expand[t.player] === -1) firstTick.expand[t.player] = tickNow;
    }
    if (tickNow % 20 === 0) {
      for (const id of [0, 1]) if (firstTick.attack[id] === -1 && unitsInEnemyHalf(world, id) >= 4) firstTick.attack[id] = tickNow;
    }
    if (sampleAt.has(world.tick)) samples.push(sample(world));
    o.onTick?.(world, tagged);
  }
  return {
    winner: world.winner, over: world.over, ticks: world.tick, hash: hashWorld(world), commands, rejected, rejectReasons: reasons,
    trained: [0, 1].map((i) => world.players[i]?.stats.unitsTrained ?? 0), peakPop: [0, 1].map((i) => world.players[i]?.stats.peakPopulation ?? 0),
    firstTick, samples, final: sample(world), world, ais,
  };
}

export const mmss = (ticks: number): string => {
  const s = Math.floor(ticks / TICK_RATE);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
