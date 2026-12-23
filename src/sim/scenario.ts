import { MAP_DIMENSIONS, sideRealms, type Difficulty, type GameConfig } from '../app/config';
import { nearestPassable } from './pathfinding';
import { spawn } from './entities';
import { createWorld, warbandRealm, type World } from './world';
import { updateVision } from './vision';
import { UNITS } from '../data/defs';

/** Income multiplier applied to every computer opponent. */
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

/** Everything a fresh skirmish needs: map, every side, starting carriers and small armies, warbands. */
export function createSkirmish(config: GameConfig): World {
  const realms = sideRealms(config);
  const world = createWorld({
    seed: config.seed,
    size: MAP_DIMENSIONS[config.mapSize],
    realms,
    neutralRealm: config.neutrals ? warbandRealm(realms) : null,
    fog: config.fog,
    resources: config.startingResources,
  });
  const { starts, width, height } = world.map;
  realms.forEach((_, id) => {
    const at = starts[id];
    if (!at) throw new Error('map has no start position for every side');
    spawn(world, id, 'siege_corps', at.x, at.y);
    // Armies face the opposite corner.
    placeArmy(world, id, START_ARMY, at.x, at.y, { x: width - 1 - at.x, y: height - 1 - at.y });
    const p = world.players[id];
    if (p && id > 0) p.incomeMult = DIFFICULTY_INCOME[config.difficulty];
  });
  updateVision(world);
  return world;
}
