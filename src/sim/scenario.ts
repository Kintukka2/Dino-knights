import type { Realm } from '../data/defs';
import { createWorld, spawn, type World } from './world';
import { nearestPassable } from './pathfinding';
import { UNITS } from '../data/defs';

const PLAYER_ROSTER = [
  'tyrant_rider', 'tyrant_rider', 'flanker', 'flanker', 'flanker', 'royal_guard', 'royal_guard',
  'breacher', 'powderback', 'shade_agent', 'skyback', 'marsh_ranger', 'river_reaper',
];
const ENEMY_ROSTER = ['tyrant_rider', 'flanker', 'flanker', 'royal_guard', 'powderback'];

function place(world: World, owner: number, ids: string[], cx: number, cy: number, spread: number): void {
  ids.forEach((defId, i) => {
    const def = UNITS[defId];
    if (!def) return;
    const col = i % 5;
    const row = Math.floor(i / 5);
    const want = { x: cx + (col - 2) * spread, y: cy + 3 + row * spread };
    const t = nearestPassable(world.map, def.layer, want.x, want.y) ?? { x: cx, y: cy };
    spawn(world, owner, defId, t.x, t.y);
  });
}

/** A 1v1 start: player 0 has an unplanted carrier and an army; player 1 has a planted Keep. */
export function createSkirmish(seed: number, playerRealm: Realm, enemyRealm: Realm): World {
  const world = createWorld(seed, [playerRealm, enemyRealm]);
  const [a, b] = world.map.starts;
  if (!a || !b) throw new Error('map has no start positions');
  spawn(world, 0, 'siege_corps', a.x, a.y);
  place(world, 0, PLAYER_ROSTER, a.x, a.y, 2);
  const enemyBase = spawn(world, 1, 'siege_corps', b.x, b.y, 2);
  enemyBase.state = 'planted';
  const def = UNITS['siege_corps'];
  if (def) {
    enemyBase.maxHp = Math.round(def.hp * 1.5);
    enemyBase.hp = enemyBase.maxHp;
  }
  place(world, 1, ENEMY_ROSTER, b.x, b.y - 8, 2);
  return world;
}
