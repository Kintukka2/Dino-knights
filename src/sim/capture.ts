import { MT, TICK_RATE } from './core';
import { alert } from './combat';
import { baseMaxHp, distMT, layerOf, unitDef } from './entities';
import { findPath } from './pathfinding';
import type { Entity, World } from './types';

const REACH_SLACK = 0.9; // tiles beyond touching

/** Capture time grows with the tier: 6s at an Outpost, plus 2s per tier. One agent works alone; more are faster. */
function threshold(tier: number): number {
  return (4 + tier * 2) * TICK_RATE;
}

export function validCaptureTarget(world: World, agent: Entity, target: Entity | undefined): target is Entity {
  if (!target) return false;
  if (target.owner === agent.owner) return false;
  if (world.players[target.owner]?.isNeutral) return false;
  return unitDef(target).isCarrier === true && target.state === 'planted';
}

/**
 * Shade Agents with a capture order walk to the base, then accumulate progress on it.
 * When it completes the base changes owner and the agents are spent.
 */
export function stepCapture(world: World): void {
  const working = new Map<number, Entity[]>();
  const ids = [...world.entities.keys()].sort((a, b) => a - b);
  for (const id of ids) {
    const e = world.entities.get(id);
    if (!e || e.order.type !== 'capture') continue;
    const target = e.order.target ? world.entities.get(e.order.target) : undefined;
    if (!validCaptureTarget(world, e, target)) {
      e.order = { type: 'none' };
      e.path = [];
      e.state = 'idle';
      continue;
    }
    const reach = Math.round((unitDef(e).radius + unitDef(target).radius + REACH_SLACK) * MT);
    if (distMT(e, target) <= reach) {
      e.path = [];
      e.state = 'idle';
      e.lastCombatTick = world.tick; // working in the open breaks cloak
      const list = working.get(target.id) ?? [];
      list.push(e);
      working.set(target.id, list);
    } else if (e.state !== 'moving' || world.tick % 10 === e.id % 10) {
      e.path = findPath(world.map, layerOf(world, e), e.x, e.y, target.x, target.y);
      e.state = e.path.length > 0 ? 'moving' : 'idle';
    }
  }

  for (const id of ids) {
    const target = world.entities.get(id);
    if (!target || !unitDef(target).isCarrier) continue;
    const agents = working.get(id);
    if (!agents || agents.length === 0) {
      if (target.captureProgress > 0) target.captureProgress = Math.max(0, target.captureProgress - 2);
      continue;
    }
    if (target.captureProgress === 0) {
      world.events.push({ type: 'captureStart', target: id, owner: agents[0]?.owner ?? -1, x: target.x / MT, y: target.y / MT });
    }
    alert(world, target.owner, 'under-capture', target.x, target.y);
    target.captureProgress += Math.min(4, agents.length);
    if (target.captureProgress < threshold(target.tier)) continue;

    const from = target.owner;
    const to = agents[0]?.owner ?? from;
    for (const a of agents) world.entities.delete(a.id);
    target.owner = to;
    target.captureProgress = 0;
    target.queue = [];
    target.rally = null;
    target.target = 0;
    target.order = { type: 'none' };
    target.maxHp = baseMaxHp(world, target);
    target.hp = Math.max(1, Math.round(target.maxHp * 0.5));
    const toP = world.players[to];
    if (toP) toP.stats.basesCaptured++;
    world.events.push({ type: 'captured', target: id, from, to, x: target.x / MT, y: target.y / MT });
    alert(world, from, 'base-captured', target.x, target.y);
  }
}
