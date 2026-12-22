import type { Difficulty } from '../../app/config';
import type { Command, World } from '../types';

/** A computer opponent. It acts only by issuing commands; it never mutates the world. */
export interface AiController {
  readonly player: number;
  /** Called once per tick before the tick is simulated. Must be deterministic. */
  update(world: World, issue: (c: Command) => void): void;
}

export type AiFactory = (player: number, difficulty: Difficulty, world: World) => AiController;
