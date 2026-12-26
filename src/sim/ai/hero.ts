// The computer's champion and decrees. Simple on purpose: it uses a power when a player would say "now".
import { BANNER, POWERS } from '../../data/champions';
import type { DecreeId } from '../../data/decrees';
import type { Difficulty } from '../../app/config';
import { championOf, powerBlocked } from '../champion';
import { MT, TICK_RATE } from '../core';
import { distMT, unitDef } from '../entities';
import type { Entity, World } from '../types';
import { isEntityVisibleTo } from '../vision';
import type { Issue } from './mind';

/** What the computer prefers when several decrees are on offer, best first. */
const TASTE: DecreeId[] = ['sharp', 'hides', 'muster', 'thrift', 'harvest', 'spoils', 'swift', 'levy', 'windfall', 'warcry', 'mending', 'walls'];

export function thinkHero(world: World, player: number, difficulty: Difficulty, issue: Issue): void {
  const offer = world.players[player]?.offer;
  if (offer) {
    const id = TASTE.find((d) => offer.includes(d)) ?? offer[0];
    if (id) issue({ type: 'decree', player, id });
  }
  const hero = championOf(world, player);
  if (!hero || hero.target === 0) return;
  const within = (tiles: number, foe: boolean): Entity[] =>
    [...world.entities.values()].filter((e) => (e.owner !== player) === foe && !unitDef(e).isCarrier && distMT(e, hero) <= tiles * MT && (!foe || isEntityVisibleTo(world, e, player)));
  const ready = (i: number): boolean => powerBlocked(world, player, (POWERS[i] as (typeof POWERS)[number]).id) === null;
  const patient = difficulty === 'recruit';
  if (ready(0) && within(3, true).length >= (patient ? 3 : 2)) issue({ type: 'power', player, power: 'stomp' });
  if (ready(1)) {
    const friends = within(6, false).filter((e) => world.tick - e.lastCombatTick < TICK_RATE * 2);
    const hurt = friends.filter((e) => e.hp < e.maxHp * (1 - BANNER.heal)).length;
    if (friends.length >= 3 && hurt >= 2) issue({ type: 'power', player, power: 'banner' });
  }
  // Recruits never learn to roar.
  if (!patient && ready(2) && within(4, true).length >= 3) issue({ type: 'power', player, power: 'roar' });
}
