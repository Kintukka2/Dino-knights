// The computer opponent. Layers: perception (mind.ts) -> economy (economy.ts) -> army (military.ts).
// It acts only through commands, reads only what its player can see, and uses its own seeded Rng.
import type { Difficulty } from '../../app/config';
import type { Command, World } from '../types';
import { thinkEconomy } from './economy';
import { thinkHero } from './hero';
import { Mind } from './mind';
import { thinkMilitary } from './military';
import type { AiController, AiFactory } from './types';

export type { AiController, AiFactory } from './types';

export interface AiDebug {
  mind: Mind;
}

export const createAi: AiFactory = (player: number, difficulty: Difficulty, world: World): AiController & AiDebug => {
  const mind = new Mind(player, difficulty, world);
  const p = mind.profile;
  return {
    player,
    mind,
    update(w: World, issue: (c: Command) => void): void {
      if (w.over) return;
      const me = w.players[player];
      if (!me || me.eliminated) return;
      const strategic = mind.firstThink || (w.tick + player * 7) % p.strategicEvery === 0;
      const tactical = (w.tick + player * 3) % p.tacticalEvery === 0;
      if (!strategic && !tactical) return;
      mind.observe(w);
      if (strategic) {
        mind.firstThink = false;
        if (!(p.slow > 0 && mind.rng.next() < p.slow)) thinkEconomy(mind, w, issue);
      }
      if (tactical) {
        thinkHero(w, player, difficulty, issue);
        thinkMilitary(mind, w, issue);
      }
    },
  };
};
