import type { Realm } from '../../data/defs';
import type { CommandMode } from '../../game';

export interface HudServices {
  audio: { ui(name: string): void };
  spriteFor(unitId: string, realm: Realm): string | null;
  portraitFor(unitId: string, realm: Realm): string | null;
  /** base sprite for a carrier at a given tier (spriteFor cannot give this) */
  tierSpriteFor?(realm: Realm, tier: number): string | null;
  onMenu(): void;
  onSurrender?(): void;
  /** the HUD tells the integrator which cursor to show while a command mode is armed */
  showCursorMode?(mode: CommandMode): void;
}

export interface Hud {
  update(timeMs: number): void;
  /** a choice is on screen and the clock is stopped for it */
  busy(): boolean;
  dispose(): void;
}
