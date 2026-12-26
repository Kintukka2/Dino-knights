// What a click on the ground means, kept apart from the DOM so it can be tested.
import type { Game } from './game';
import { MT } from './sim/core';
import type { Entity } from './sim/types';
import { isEntityVisibleTo } from './sim/vision';

/** True when enemies are close and the destination leads clearly away from them. */
export function isRetreat(game: Game, units: readonly Entity[], x: number, y: number): boolean {
  if (units.length === 0) return false;
  const cx = units.reduce((n, e) => n + e.x, 0) / units.length;
  const cy = units.reduce((n, e) => n + e.y, 0) / units.length;
  let here = Infinity;
  let there = Infinity;
  for (const e of game.world.entities.values()) {
    if (e.owner === game.localPlayer || !isEntityVisibleTo(game.world, e, game.localPlayer)) continue;
    here = Math.min(here, Math.hypot(e.x - cx, e.y - cy));
    there = Math.min(there, Math.hypot(e.x - x, e.y - y));
  }
  return here < 8 * MT && there > here + 5 * MT;
}
