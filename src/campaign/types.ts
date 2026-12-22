import type { GameConfig } from '../app/config';
import type { Realm } from '../data/defs';
import type { World } from '../sim/types';

export interface Objective {
  id: string;
  text: string;
  /** not shown until it is revealed (a hidden objective still counts) */
  hidden?: boolean;
  /** does not have to be completed to win */
  optional?: boolean;
  check(world: World, player: number): boolean;
}

export interface MissionHint {
  /** show at or after this tick */
  atTick?: number;
  /** or when this becomes true (checked once per second) */
  when?: (w: World) => boolean;
  text: string;
}

export interface Mission {
  id: string;
  title: string;
  realm: Realm;
  enemyRealm: Realm;
  blurb: string;
  /** overrides applied on top of the default skirmish config */
  config: Partial<GameConfig>;
  /** lines shown before the mission starts */
  intro: string[];
  outro: string;
  hints: MissionHint[];
  objectives: Objective[];
  /** place extra units, trim the enemy, set resources: runs once after the world is created */
  setup(world: World): void;
  /** return a reason to fail the mission now, or null */
  failure?(world: World, player: number): string | null;
  /** does the enemy AI run? (the tutorial has no opponent) */
  enemyAi?: boolean;
}
