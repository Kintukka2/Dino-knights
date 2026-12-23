import type { Realm } from '../data/defs';

export type Difficulty = 'recruit' | 'warlord' | 'tyrant';
export type MapSize = 'small' | 'medium' | 'large';

export const MAP_DIMENSIONS: Record<MapSize, number> = { small: 48, medium: 64, large: 96 };

export interface GameConfig {
  mode: 'skirmish' | 'mission';
  /** set when mode === 'mission' */
  missionId?: string;
  seed: number;
  mapSize: MapSize;
  playerRealm: Realm;
  enemyRealm: Realm;
  /** realms of the second and third opponents; empty for a duel. Every side fights every other. */
  extraEnemies: Realm[];
  difficulty: Difficulty;
  /** fog of war and shroud */
  fog: boolean;
  /** neutral mercenary warbands guarding resource nodes */
  neutrals: boolean;
  startingResources: 'standard' | 'rich';
}

export const DEFAULT_CONFIG: GameConfig = {
  mode: 'skirmish',
  seed: 2024,
  mapSize: 'medium',
  playerRealm: 'crown',
  enemyRealm: 'horde',
  extraEnemies: [],
  difficulty: 'warlord',
  fog: true,
  neutrals: true,
  startingResources: 'standard',
};

export const MAX_OPPONENTS = 3;

/** Every fighting side's realm, indexed by player id: the player first, then the opponents. */
export const sideRealms = (c: GameConfig): Realm[] => [c.playerRealm, c.enemyRealm, ...c.extraEnemies.slice(0, MAX_OPPONENTS - 1)];

export interface PlayerStats {
  unitsTrained: number;
  unitsLost: number;
  unitsKilled: number;
  structuresDestroyed: number;
  basesCaptured: number;
  feedGathered: number;
  ironGathered: number;
  peakPopulation: number;
}

export interface GameSummary {
  outcome: 'victory' | 'defeat';
  reason: 'elimination' | 'objective' | 'resign';
  ticks: number;
  config: GameConfig;
  /** indexed by player id */
  stats: PlayerStats[];
}

/** Everything the UI shell can ask the application to do. Implemented in src/main.ts. */
export interface AppHooks {
  startSkirmish(config: GameConfig): void;
  startMission(missionId: string): void;
  /** resume after pause */
  resume(): void;
  restart(): void;
  quitToMenu(): void;
  /** replay the game that just ended, optionally at a speed multiplier */
  watchReplay(): void;
}
