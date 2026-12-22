import type { Realm } from '../../data/defs';
import type { AppHooks, GameSummary } from '../../app/config';
import type { UiAudio } from '../kit/audio';
import type { ToastKind } from '../kit/toast';

export type ScreenId = 'title' | 'skirmish' | 'campaign' | 'codex' | 'settings' | 'credits' | 'help';

export interface MissionInfo {
  id: string;
  title: string;
  realm: Realm;
  blurb: string;
  objectives: string[];
  locked: boolean;
  completed: boolean;
}

/** Matches docs/CONTRACTS.md. `audio` is typed structurally so the shell never imports src/audio. */
export interface ShellServices {
  audio: UiAudio;
  portraitFor(unitId: string, realm: Realm): string | null;
  spriteFor(unitId: string, realm: Realm): string | null;
  artFor(name: string): string | null;
  missions: MissionInfo[];
  /** optional: base art per tier (1..4); the codex falls back to the Siege Corps sprite */
  tierSpriteFor?(tier: number, realm: Realm): string | null;
}

export interface ScreenContext {
  hooks: AppHooks;
  services: ShellServices;
  go(screen: ScreenId): void;
  back(): void;
  toast(message: string, kind?: ToastKind): void;
  /** re-theme the page and backdrop; null returns to the default realm */
  setRealm(realm: Realm): void;
}

export interface ScreenInstance {
  el: HTMLElement;
  onShow?(): void;
  onHide?(): void;
}

export type { GameSummary };
