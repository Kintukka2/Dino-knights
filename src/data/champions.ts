// The champion: one named hero per side, who gains levels, casts three powers and comes back after falling.
import type { Realm } from './defs';

export type PowerId = 'stomp' | 'banner' | 'roar';

export interface PowerDef {
  id: PowerId;
  name: string;
  /** default key while no base is selected */
  hotkey: string;
  /** champion level that unlocks it */
  level: number;
  /** seconds */
  cooldown: number;
  /** tiles */
  radius: number;
  desc: string;
}

export const STOMP = { damage: 90, perLevel: 25 } as const;
export const BANNER = { heal: 0.25, damage: 0.3, speed: 0.3, seconds: 8 } as const;
export const ROAR = { seconds: 2.5 } as const;

export const POWERS: PowerDef[] = [
  { id: 'stomp', name: 'Stomp', hotkey: 'Q', level: 1, cooldown: 18, radius: 3.2, desc: 'Damages every enemy within 3 tiles of the champion.' },
  { id: 'banner', name: 'Banner', hotkey: 'W', level: 2, cooldown: 40, radius: 6, desc: 'Heals allies within 6 tiles by 25%. They deal 30% more damage and move 30% faster for 8 seconds.' },
  { id: 'roar', name: 'Roar', hotkey: 'E', level: 3, cooldown: 32, radius: 4.5, desc: 'Freezes enemies within 4 tiles for 2.5 seconds. Doesn\'t work on bases.' },
];

/** Total experience needed to reach level index + 1. A kill near the champion is worth a tenth of the victim's cost. */
export const LEVEL_XP: readonly number[] = [0, 60, 180, 400, 750];
export const MAX_LEVEL = LEVEL_XP.length;
/** Added per level above the first, as fractions. */
export const LEVEL_BONUS = { hp: 0.14, damage: 0.12 } as const;
/** Tiles around the champion in which kills by its side count. */
export const XP_RADIUS = 9;
export const RESPAWN = { base: 25, perLevel: 5 } as const;

export const CHAMPIONS: Record<Realm, { name: string; title: string; line: string }> = {
  crown: { name: 'Marshal Rook', title: 'Marshal of the Crown', line: 'Loyal, stubborn and hard to kill.' },
  horde: { name: 'Warchief Ash', title: 'Warchief of the Horde', line: 'Quick to anger and first into every fight.' },
  marsh: { name: 'Reeve Thorn', title: 'Reeve of the Marsh', line: 'Patient and clever. Knows every path through the swamp.' },
};

/** Kills an ordinary unit needs for each veteran rank, and what a rank gives. */
export const RANK_KILLS: readonly number[] = [2, 5, 9];
export const RANK_BONUS = { hp: 0.1, damage: 0.1 } as const;
export const RANK_NAMES: readonly string[] = ['', 'Seasoned', 'Veteran', 'Elite'];

export const powerDef = (id: PowerId): PowerDef => POWERS.find((p) => p.id === id) as PowerDef;
