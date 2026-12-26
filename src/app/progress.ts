// What the game remembers between visits: missions, stars, wins and the best Last Stand. Pure helpers plus one storage wrapper.
import { MISSIONS } from '../campaign/missions';
import type { Difficulty, GameSummary } from './config';

const KEY = 'dino-knights.campaign.v1';

export interface Progress {
  completed: string[];
  /** best stars per mission */
  stars: Record<string, number>;
  bestWave: number;
  /** skirmishes won and lost */
  won: number;
  lost: number;
  /** wins in a row; a loss resets it */
  streak: number;
}

export const emptyProgress = (): Progress => ({ completed: [], stars: {}, bestWave: 0, won: 0, lost: 0, streak: 0 });

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function sanitizeProgress(raw: unknown): Progress {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const stars: Record<string, number> = {};
  if (typeof r.stars === 'object' && r.stars !== null) for (const [k, v] of Object.entries(r.stars)) stars[k] = Math.min(3, count(v));
  return {
    completed: Array.isArray(r.completed) ? r.completed.filter((x): x is string => typeof x === 'string') : [],
    stars, bestWave: count(r.bestWave), won: count(r.won), lost: count(r.lost), streak: count(r.streak),
  };
}

export function loadProgress(): Progress {
  try {
    return sanitizeProgress(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage may be unavailable in a sandboxed frame; progress then lasts for the session */
  }
}

/** Progress after a finished game. Never lowers a record. */
export function recordGame(p: Progress, s: GameSummary): Progress {
  const next: Progress = { ...p, completed: [...p.completed], stars: { ...p.stars } };
  const won = s.outcome === 'victory';
  const id = s.config.missionId;
  if (s.config.mode === 'mission' && id) {
    if (won) {
      if (!next.completed.includes(id)) next.completed.push(id);
      next.stars[id] = Math.max(next.stars[id] ?? 0, s.stars ?? 1);
    }
  } else if (s.config.mode === 'survival') next.bestWave = Math.max(p.bestWave, s.waves ?? 0);
  else {
    next.won += won ? 1 : 0;
    next.lost += won ? 0 : 1;
    next.streak = won ? p.streak + 1 : 0;
  }
  return next;
}

/** A mission opens once the one before it is done, and stays open once finished. */
export function isUnlocked(p: Progress, id: string): boolean {
  const i = MISSIONS.findIndex((m) => m.id === id);
  return i === 0 || p.completed.includes(id) || (i > 0 && p.completed.includes((MISSIONS[i - 1] as { id: string }).id));
}

/** The mission the Play button starts, or null when the campaign is finished. */
export const nextMission = (p: Progress): string | null => MISSIONS.find((m) => !p.completed.includes(m.id))?.id ?? null;

/** Quick battles start gentle and get harder while you keep winning. */
export const quickDifficulty = (p: Progress): Difficulty => (p.won === 0 || (p.streak === 0 && p.lost > p.won) ? 'recruit' : p.streak >= 4 ? 'tyrant' : 'warlord');
