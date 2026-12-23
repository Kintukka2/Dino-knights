// Shared simulation types. See docs/CONTRACTS.md. Nothing here may import rendering code.
import type { PlayerStats } from '../app/config';
import type { DamageType, Realm } from '../data/defs';
import type { Rng } from './core';
import type { SimEvent } from './events';
import type { GameMap } from './map';

export type EntityState = 'idle' | 'moving' | 'planting' | 'planted' | 'unplanting';
export type OrderType = 'none' | 'move' | 'attackMove' | 'attack' | 'capture';

export interface Order {
  type: OrderType;
  /** milli-tiles */
  x?: number;
  y?: number;
  target?: number;
}

export interface QueueItem {
  defId: string;
  remaining: number;
  total: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Entity {
  id: number;
  owner: number;
  defId: string;
  /** milli-tiles */
  x: number;
  y: number;
  /** position at the previous tick, for render interpolation only */
  px: number;
  py: number;
  hp: number;
  maxHp: number;
  path: Point[];
  state: EntityState;
  order: Order;
  /** current attack target id, or 0 */
  target: number;
  /** ticks until the next attack */
  cooldown: number;
  /** ticks remaining in planting/unplanting/upgrading */
  timer: number;
  /** base tier, 1..4 (carriers) */
  tier: number;
  /** carrier is mid-upgrade into tier + 1 */
  upgrading: boolean;
  queue: QueueItem[];
  rally: Point | null;
  /** +1 facing right, -1 facing left; render hint */
  facing: 1 | -1;
  /** unseen by enemies beyond detection range (shade agents) */
  cloaked: boolean;
  /** ticks of damage flash remaining (render hint) */
  hitFlash: number;
  /** veteran bonuses from the base that trained it: fractions */
  vet: { hp: number; damage: number };
  // ---- internal bookkeeping (all deterministic, all hashed unless noted) ----
  /** milli-tiles moved since the last attack, for Charge */
  runUp: number;
  /** ticks without moving, for Brace */
  stillTicks: number;
  /** tick of the last attack made or received; drives cloak */
  lastCombatTick: number;
  /** ticks spent making no progress while moving */
  stuck: number;
  /** capture progress accumulated on this planted base */
  captureProgress: number;
  /** neutral warband home point (milli-tiles) */
  home: Point | null;
}

export interface Player {
  id: number;
  realm: Realm;
  /** banner colour: the realm's own, unless another side already flies it (presentation only) */
  color: number;
  feed: number;
  iron: number;
  pop: number;
  popCap: number;
  eliminated: boolean;
  /** left the game by choice (as opposed to losing every carrier) */
  resigned: boolean;
  isNeutral: boolean;
  stats: PlayerStats;
  /** multiplier on harvested resources (AI difficulty handicap; 1 for humans) */
  incomeMult: number;
}

/** A shot in flight. Damage lands when `tick` is reached. */
export interface Pending {
  tick: number;
  attacker: number;
  owner: number;
  target: number;
  /** impact point, milli-tiles */
  x: number;
  y: number;
  damage: number;
  damageType: DamageType;
  /** blast radius in milli-tiles, 0 for none */
  splash: number;
  canHitAir: boolean;
}

export interface World {
  seed: number;
  tick: number;
  rng: Rng;
  map: GameMap;
  players: Player[];
  entities: Map<number, Entity>;
  nextId: number;
  /** visibility per player: 0 unseen, 1 explored, 2 visible now */
  vis: Uint8Array[];
  /** presentation events emitted during the last tick; Game drains this after every tick */
  events: SimEvent[];
  fog: boolean;
  pending: Pending[];
  /** player id of the neutral warbands, or -1 */
  neutral: number;
  over: boolean;
  winner: number;
  overReason: 'elimination' | 'objective' | 'resign';
  /** rate limit for alerts: `${owner}:${kind}` -> last tick (presentation only) */
  alertAt: Map<string, number>;
}

export type Command =
  | { type: 'move'; player: number; ids: number[]; x: number; y: number }
  | { type: 'attackMove'; player: number; ids: number[]; x: number; y: number }
  | { type: 'attack'; player: number; ids: number[]; target: number }
  | { type: 'capture'; player: number; ids: number[]; target: number }
  | { type: 'stop'; player: number; ids: number[] }
  | { type: 'plant'; player: number; id: number }
  | { type: 'unplant'; player: number; id: number }
  | { type: 'upgrade'; player: number; id: number }
  | { type: 'train'; player: number; baseId: number; defId: string }
  | { type: 'cancelTrain'; player: number; baseId: number; index: number }
  | { type: 'rally'; player: number; baseId: number; x: number; y: number }
  | { type: 'resign'; player: number };

export interface CommandResult {
  ok: boolean;
  /** ready-to-show sentence when ok is false */
  reason?: string;
}
