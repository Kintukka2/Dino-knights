// The advisor: short "do this next" steps for games outside the campaign, and the pieces missions share.
import { MT } from '../sim/core';
import { championOf } from '../sim/champion';
import { carriersOf, unitDef } from '../sim/entities';
import type { Entity } from '../sim/types';
import type { Step, StepView } from './types';

const bases = (v: StepView): Entity[] => carriersOf(v.world, v.player);
const planted = (v: StepView): Entity[] => bases(v).filter((b) => b.state === 'planted');
const at = (e: Entity | undefined | null): { x: number; y: number } | null => (e ? { x: e.x / MT, y: e.y / MT } : null);
const army = (v: StepView): Entity[] => [...v.world.entities.values()].filter((e) => e.owner === v.player && !unitDef(e).isCarrier);
const seconds = (v: StepView): number => v.world.tick / 20;

export const plantStep: Step = {
  id: 'plant', focus: 'plant', point: (v) => at(bases(v)[0]),
  text: 'Press P to plant your base here, beside the nodes. Meat is feed, grey rock is iron, and a planted base gathers both by itself.',
  done: (v) => bases(v).some((b) => b.state === 'planted' || b.state === 'planting'),
};

export const baseStep: Step = {
  id: 'base', focus: 'base', point: (v) => at(bases(v)[0]),
  text: 'Click your base, or press H to jump to it.',
  done: (v) => bases(v).some((b) => v.selected.has(b.id)) || planted(v).some((b) => b.tier > 1 || b.upgrading),
};

const trainStep: Step = {
  id: 'train', focus: 'train-royal_guard',
  text: 'Train an army: press Q for a Flanker or W for a Royal Guard. Hover a unit to see what it beats.',
  done: (v) => planted(v).some((b) => b.queue.length > 0 || b.tier > 1) || (v.world.players[v.player]?.stats.unitsTrained ?? 0) > 0,
};

const upgradeStep: Step = {
  id: 'upgrade', focus: 'upgrade',
  text: 'Upgrade the base when you can afford it: press U. Each tier brings heavier units, a bigger army and a decree of your choice.',
  done: (v) => planted(v).some((b) => b.tier > 1 || b.upgrading),
};

const stompStep: Step = {
  id: 'stomp', focus: 'power-stomp', point: (v) => at(championOf(v.world, v.player)),
  text: 'Your champion is fighting. Press Q while no base is selected: Stomp hits everything nearby.',
  done: (v) => (v.world.players[v.player]?.champion?.cooldowns[0] ?? 0) > 0 || seconds(v) > 600,
};

/** Skirmish against a computer realm. */
export const SKIRMISH_STEPS: Step[] = [
  plantStep,
  trainStep,
  {
    id: 'camp', focus: 'army',
    point: (v) => {
      const from = at(bases(v)[0]);
      if (!from) return null;
      return [...v.world.map.camps].sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0] ?? null;
    },
    text: 'Mercenary camps pay for themselves and teach your champion. Press 0 to select everyone, then right-click the arrow on the map or minimap.',
    done: (v) => (v.world.players[v.player]?.stats.unitsKilled ?? 0) > 0 || v.world.map.camps.length === 0 || planted(v).some((b) => b.tier > 1) || seconds(v) > 300,
  },
  upgradeStep,
  {
    id: 'win', focus: 'army',
    text: 'To win, destroy or capture every enemy base. Theirs is in the opposite corner. Bring at least a dozen units, and Breachers or Tyrant Riders for the walls.',
    done: (v) => (v.world.players[v.player]?.stats.structuresDestroyed ?? 0) > 0 || (army(v).length >= 14 && seconds(v) > 240) || seconds(v) > 540,
  },
];

/** Last Stand. */
export const SIEGE_STEPS: Step[] = [
  plantStep,
  trainStep,
  {
    id: 'near', focus: 'army',
    text: 'A wave starts walking when the horn sounds. Fight next to your base: it shoots back, and hurt units heal beside it.',
    done: (v) => (v.world.siege?.cleared ?? 0) >= 1,
  },
  { ...stompStep, done: (v) => stompStep.done(v) || (v.world.siege?.cleared ?? 0) >= 2 },
  upgradeStep,
];
