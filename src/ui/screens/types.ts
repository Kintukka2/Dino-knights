import type { Realm } from '../../data/defs';
import type { AppHooks, Difficulty, GameSummary } from '../../app/config';
import type { UiAudio } from '../kit/audio';
import type { ToastKind } from '../kit/toast';

export type ScreenId = 'title' | 'skirmish' | 'laststand' | 'campaign' | 'codex' | 'settings' | 'credits' | 'help';

export interface MissionInfo {
  id: string;
  title: string;
  realm: Realm;
  blurb: string;
  objectives: string[];
  locked: boolean;
  completed: boolean;
  /** best result so far, 0 to 3 */
  stars: number;
  /** minutes for the time star */
  par: number;
  art: string | null;
}

/** What the player has done so far, for the title and end screens. */
export interface ProgressInfo {
  /** next mission to play, or null once the campaign is finished */
  next: string | null;
  bestWave: number;
  won: number;
  quickDifficulty: Difficulty;
}

/** Extra facts about a finished game that only the application knows. */
export interface GameOverExtra {
  nextMission?: string;
  /** a new best Last Stand */
  record?: boolean;
  isReplay?: boolean;
}

/** Matches docs/CONTRACTS.md. `audio` is typed structurally so the shell never imports src/audio. */
export interface ShellServices {
  audio: UiAudio;
  portraitFor(unitId: string, realm: Realm): string | null;
  spriteFor(unitId: string, realm: Realm): string | null;
  artFor(name: string): string | null;
  missions: MissionInfo[];
  progress: ProgressInfo;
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
