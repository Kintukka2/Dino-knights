import { BASE_TIERS, UNITS } from '../data/defs';
import { MT } from './core';
import type { Entity, World } from './types';

export const VIS_UNSEEN = 0;
export const VIS_EXPLORED = 1;
export const VIS_VISIBLE = 2;

/** Cloaked units are seen only by enemies this close (milli-tiles). */
export const DETECT_RANGE = 2500;

export function sightOf(e: Entity): number {
  const def = UNITS[e.defId];
  if (!def) return 0;
  if (def.isCarrier && e.state === 'planted') {
    const tier = BASE_TIERS[e.tier - 1];
    return Math.max(def.sight, (tier?.buildRadius ?? 0) + 2);
  }
  return def.sight;
}

/** Recompute every player's visibility. Visible tiles drop to explored, then are re-marked from living entities. */
export function updateVision(world: World): void {
  const { width, height } = world.map;
  for (const p of world.players) {
    const vis = world.vis[p.id] as Uint8Array;
    if (!world.fog || p.isNeutral) {
      vis.fill(VIS_VISIBLE);
      continue;
    }
    for (let i = 0; i < vis.length; i++) if (vis[i] === VIS_VISIBLE) vis[i] = VIS_EXPLORED;
  }
  if (!world.fog) return;
  const ids = [...world.entities.keys()].sort((a, b) => a - b);
  for (const id of ids) {
    const e = world.entities.get(id) as Entity;
    const owner = world.players[e.owner];
    if (!owner || owner.isNeutral) continue;
    const vis = world.vis[e.owner] as Uint8Array;
    const r = sightOf(e);
    const ex = e.x / MT;
    const ey = e.y / MT;
    const x0 = Math.max(0, Math.floor(ex - r));
    const x1 = Math.min(width - 1, Math.ceil(ex + r));
    const y0 = Math.max(0, Math.floor(ey - r));
    const y1 = Math.min(height - 1, Math.ceil(ey + r));
    const r2 = r * r;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - ex;
        const dy = y + 0.5 - ey;
        if (dx * dx + dy * dy <= r2) vis[y * width + x] = VIS_VISIBLE;
      }
    }
  }
}

/** Can `player` see this entity right now? Own entities are always visible. */
export function isEntityVisibleTo(world: World, e: Entity, player: number): boolean {
  if (e.owner === player) return true;
  if (e.cloaked && !detectedBy(world, e, player)) return false;
  if (!world.fog) return true;
  const p = world.players[player];
  if (p?.isNeutral) return true;
  const tx = Math.max(0, Math.min(world.map.width - 1, Math.floor(e.x / MT)));
  const ty = Math.max(0, Math.min(world.map.height - 1, Math.floor(e.y / MT)));
  return (world.vis[player] as Uint8Array)[ty * world.map.width + tx] === VIS_VISIBLE;
}

function detectedBy(world: World, e: Entity, player: number): boolean {
  const r2 = DETECT_RANGE * DETECT_RANGE;
  for (const o of world.entities.values()) {
    if (o.owner !== player) continue;
    const dx = o.x - e.x;
    const dy = o.y - e.y;
    if (dx * dx + dy * dy <= r2) return true;
  }
  return false;
}
