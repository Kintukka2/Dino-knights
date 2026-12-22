import { BASE_TIERS, PLANT_TICKS, START_RESOURCES, UNITS, type Cost, type Realm } from '../data/defs';
import { Hasher, MT, Rng, TICK_RATE, dist, toMT } from './core';
import { GRASS, generateMap, terrainAt, type GameMap } from './map';
import { findPath, type Point } from './pathfinding';

export type EntityState = 'idle' | 'moving' | 'planting' | 'planted' | 'unplanting';

export interface Entity {
  id: number;
  owner: number;
  defId: string;
  /** milli-tiles */
  x: number;
  y: number;
  /** position at the previous tick, for render interpolation only */
  px: number;
  py: number;
  hp: number;
  maxHp: number;
  path: Point[];
  state: EntityState;
  /** ticks remaining in planting/unplanting */
  timer: number;
  /** base tier (carrier only) */
  tier: number;
  /** +1 facing right, -1 facing left; render hint, derived from movement */
  facing: 1 | -1;
}

export interface Player {
  id: number;
  realm: Realm;
  feed: number;
  iron: number;
}

export type Command =
  | { type: 'move'; player: number; ids: number[]; x: number; y: number }
  | { type: 'plant'; player: number; id: number }
  | { type: 'unplant'; player: number; id: number }
  | { type: 'upgrade'; player: number; id: number };

export interface CommandResult {
  ok: boolean;
  reason?: string;
}

export interface World {
  seed: number;
  tick: number;
  rng: Rng;
  map: GameMap;
  players: Player[];
  entities: Map<number, Entity>;
  nextId: number;
}

export function createWorld(seed: number, realms: Realm[]): World {
  const map = generateMap(seed);
  return {
    seed,
    tick: 0,
    rng: new Rng(seed ^ 0x9e3779b9),
    map,
    players: realms.map((realm, id) => ({ id, realm, feed: START_RESOURCES.feed, iron: START_RESOURCES.iron })),
    entities: new Map(),
    nextId: 1,
  };
}

export function spawn(world: World, owner: number, defId: string, tileX: number, tileY: number, tier = 1): Entity {
  const def = UNITS[defId];
  if (!def) throw new Error(`unknown unit def: ${defId}`);
  const x = toMT(tileX + 0.5);
  const y = toMT(tileY + 0.5);
  const e: Entity = {
    id: world.nextId++, owner, defId, x, y, px: x, py: y,
    hp: def.hp, maxHp: def.hp, path: [], state: 'idle', timer: 0, tier, facing: 1,
  };
  world.entities.set(e.id, e);
  return e;
}

export const canAfford = (p: Player, c: Cost): boolean => p.feed >= c.feed && p.iron >= c.iron;

function entityDef(e: Entity) {
  const def = UNITS[e.defId];
  if (!def) throw new Error(`unknown unit def: ${e.defId}`);
  return def;
}

function ownedEntity(world: World, player: number, id: number): Entity | null {
  const e = world.entities.get(id);
  return e && e.owner === player ? e : null;
}

/** Formation offsets (in tiles) so a group does not stack on one point. */
function formationOffset(i: number, n: number): Point {
  const cols = Math.ceil(Math.sqrt(n));
  const col = i % cols;
  const row = Math.floor(i / cols);
  return { x: Math.round((col - (cols - 1) / 2) * 1.6 * MT), y: Math.round((row - (Math.ceil(n / cols) - 1) / 2) * 1.6 * MT) };
}

export function applyCommand(world: World, cmd: Command): CommandResult {
  switch (cmd.type) {
    case 'move': {
      const movers = cmd.ids.map((id) => ownedEntity(world, cmd.player, id)).filter((e): e is Entity => e !== null)
        .filter((e) => e.state === 'idle' || e.state === 'moving');
      if (movers.length === 0) return { ok: false, reason: 'no movable units' };
      movers.sort((a, b) => a.id - b.id);
      movers.forEach((e, i) => {
        const off = movers.length > 1 ? formationOffset(i, movers.length) : { x: 0, y: 0 };
        const tx = Math.max(0, Math.min(world.map.width * MT - 1, cmd.x + off.x));
        const ty = Math.max(0, Math.min(world.map.height * MT - 1, cmd.y + off.y));
        e.path = findPath(world.map, entityDef(e).layer, e.x, e.y, tx, ty);
        e.state = e.path.length > 0 ? 'moving' : 'idle';
      });
      return { ok: true };
    }
    case 'plant': {
      const e = ownedEntity(world, cmd.player, cmd.id);
      if (!e || !entityDef(e).isCarrier) return { ok: false, reason: 'not a base carrier' };
      if (e.state !== 'idle' && e.state !== 'moving') return { ok: false, reason: 'already planted' };
      const tx = Math.floor(e.x / MT);
      const ty = Math.floor(e.y / MT);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (terrainAt(world.map, tx + dx, ty + dy) !== GRASS) return { ok: false, reason: 'needs open ground to plant' };
        }
      }
      e.path = [];
      e.state = 'planting';
      e.timer = PLANT_TICKS;
      return { ok: true };
    }
    case 'unplant': {
      const e = ownedEntity(world, cmd.player, cmd.id);
      if (!e || !entityDef(e).isCarrier) return { ok: false, reason: 'not a base carrier' };
      if (e.state !== 'planted') return { ok: false, reason: 'not planted' };
      e.state = 'unplanting';
      e.timer = PLANT_TICKS;
      return { ok: true };
    }
    case 'upgrade': {
      const e = ownedEntity(world, cmd.player, cmd.id);
      if (!e || !entityDef(e).isCarrier) return { ok: false, reason: 'not a base carrier' };
      if (e.state !== 'planted') return { ok: false, reason: 'plant the base first' };
      const next = BASE_TIERS[e.tier]; // BASE_TIERS[e.tier] is the tier after e.tier (0-indexed)
      if (!next || !next.upgradeCost) return { ok: false, reason: 'already at the highest tier' };
      const player = world.players[cmd.player];
      if (!player) return { ok: false, reason: 'unknown player' };
      if (!canAfford(player, next.upgradeCost)) return { ok: false, reason: `needs ${next.upgradeCost.feed} feed and ${next.upgradeCost.iron} iron` };
      player.feed -= next.upgradeCost.feed;
      player.iron -= next.upgradeCost.iron;
      const frac = e.hp / e.maxHp;
      e.tier = next.tier;
      e.maxHp = Math.round(entityDef(e).hp * next.hpMultiplier);
      e.hp = Math.round(e.maxHp * frac);
      return { ok: true };
    }
  }
}

function stepMovement(e: Entity): void {
  e.px = e.x;
  e.py = e.y;
  if (e.state !== 'moving') return;
  const speedMT = Math.round((entityDef(e).speed * MT) / TICK_RATE);
  let budget = speedMT;
  while (budget > 0 && e.path.length > 0) {
    const wp = e.path[0] as Point;
    const d = dist(e.x, e.y, wp.x, wp.y);
    if (wp.x !== e.x) e.facing = wp.x > e.x ? 1 : -1;
    if (d <= budget) {
      e.x = wp.x;
      e.y = wp.y;
      budget -= d;
      e.path.shift();
    } else {
      e.x += Math.round(((wp.x - e.x) * budget) / d);
      e.y += Math.round(((wp.y - e.y) * budget) / d);
      budget = 0;
    }
  }
  if (e.path.length === 0) e.state = 'idle';
}

function stepEconomy(world: World): void {
  for (const e of world.entities.values()) {
    if (e.state !== 'planted' || !entityDef(e).isCarrier) continue;
    const player = world.players[e.owner];
    const tier = BASE_TIERS[e.tier - 1];
    if (!player || !tier) continue;
    for (const node of world.map.nodes) {
      if (node.amount <= 0) continue;
      const d = dist(e.x, e.y, toMT(node.x + 0.5), toMT(node.y + 0.5));
      if (d > tier.buildRadius * MT) continue;
      const take = Math.min(node.amount, tier.income);
      node.amount -= take;
      if (node.kind === 'feed') player.feed += take;
      else player.iron += take;
    }
  }
}

/** Advance the simulation by exactly one tick. Commands are applied first, in order. */
export function step(world: World, commands: Command[] = []): CommandResult[] {
  const results = commands.map((c) => applyCommand(world, c));
  const ids = [...world.entities.keys()].sort((a, b) => a - b);
  for (const id of ids) {
    const e = world.entities.get(id) as Entity;
    stepMovement(e);
    if (e.state === 'planting' || e.state === 'unplanting') {
      e.timer--;
      if (e.timer <= 0) e.state = e.state === 'planting' ? 'planted' : 'idle';
    }
  }
  if (world.tick % TICK_RATE === 0) stepEconomy(world);
  world.tick++;
  return results;
}

/** Hash of all simulation state. Equal hashes mean equal worlds. */
export function hashWorld(world: World): number {
  const h = new Hasher();
  h.add(world.tick);
  h.add(world.rng.state);
  for (const p of world.players) {
    h.add(p.feed);
    h.add(p.iron);
  }
  for (const n of world.map.nodes) h.add(n.amount);
  for (const id of [...world.entities.keys()].sort((a, b) => a - b)) {
    const e = world.entities.get(id) as Entity;
    h.add(e.id);
    h.add(e.x);
    h.add(e.y);
    h.add(e.hp);
    h.add(e.tier);
    h.add(e.timer);
    h.add(e.path.length);
    h.add(['idle', 'moving', 'planting', 'planted', 'unplanting'].indexOf(e.state));
  }
  return h.digest();
}
