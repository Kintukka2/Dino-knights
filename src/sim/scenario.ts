import { MAP_DIMENSIONS, type Difficulty, type GameConfig } from '../app/config';
import { nearestPassable } from './pathfinding';
import { spawn } from './entities';
import { createWorld, thirdRealm, type World } from './world';
import { updateVision } from './vision';
import { UNITS } from '../data/defs';

/** Income multiplier applied to the computer opponent. */
export const DIFFICULTY_INCOME: Record<Difficulty, number> = { recruit: 0.75, warlord: 1, tyrant: 1.3 };

const START_ARMY = ['flanker', 'flanker', 'royal_guard', 'royal_guard'];

function placeArmy(world: World, owner: number, ids: string[], cx: number, cy: number, towards: { x: number; y: number }): void {
  const dirX = Math.sign(towards.x - cx);
  const dirY = Math.sign(towards.y - cy);
  ids.forEach((defId, i) => {
    const def = UNITS[defId];
    if (!def) return;
    const col = i % 2;
    const row = Math.floor(i / 2);
    const want = { x: cx + dirX * (4 + row * 2) + col * 2 - 1, y: cy + dirY * (4 + row * 2) + (col ? -1 : 1) };
    const t = nearestPassable(world.map, def.layer, want.x, want.y) ?? { x: cx, y: cy };
    spawn(world, owner, defId, t.x, t.y);
  });
}

/** Everything a fresh skirmish needs: map, both players, starting carriers and small armies, warbands. */
export function createSkirmish(config: GameConfig): World {
  const world = createWorld({
    seed: config.seed,
    size: MAP_DIMENSIONS[config.mapSize],
    realms: [config.playerRealm, config.enemyRealm],
    neutralRealm: config.neutrals ? thirdRealm(config.playerRealm, config.enemyRealm) : null,
    fog: config.fog,
    resources: config.startingResources,
  });
  const [a, b] = world.map.starts;
  if (!a || !b) throw new Error('map has no start positions');
  spawn(world, 0, 'siege_corps', a.x, a.y);
  placeArmy(world, 0, START_ARMY, a.x, a.y, b);
  spawn(world, 1, 'siege_corps', b.x, b.y);
  placeArmy(world, 1, START_ARMY, b.x, b.y, a);
  const enemy = world.players[1];
  if (enemy) enemy.incomeMult = DIFFICULTY_INCOME[config.difficulty];
  updateVision(world);
  return world;
}
