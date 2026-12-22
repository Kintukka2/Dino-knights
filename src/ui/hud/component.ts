import type { Game } from '../../game';
import type { Sfx } from './dom';
import type { HudServices } from './types';

export interface HudCtx {
  game: Game;
  services: HudServices;
  sfx: Sfx;
}

export interface Component {
  el: HTMLElement;
  update(timeMs: number): void;
  dispose?(): void;
}
