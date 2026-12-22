import type { MusicMode } from '../audio';
import type { Game } from '../game';
import { isEntityVisibleTo } from '../sim/vision';
import type { SimEvent } from '../sim/events';
import { TICK_RATE } from '../sim/core';

export interface MusicSink {
  setMusic(mode: MusicMode, realm: 'crown' | 'horde' | 'marsh'): void;
}

const BATTLE_HOLD = 12 * TICK_RATE;
const TENSION_HOLD = 20 * TICK_RATE;

/**
 * Chooses the music from what is happening: battle while you are fighting, tension while an enemy is in
 * sight or an alert is recent, peace otherwise. Holds each mode for a while so the score does not flicker.
 */
export class MusicDirector {
  private lastFight = -99999;
  private lastThreat = -99999;
  private mode: MusicMode | null = null;
  private nextCheck = 0;

  constructor(private game: Game, private sink: MusicSink) {}

  onEvents(events: readonly SimEvent[]): void {
    const me = this.game.localPlayer;
    const t = this.game.world.tick;
    for (const e of events) {
      if ((e.type === 'attack' && (e.owner === me || this.game.world.entities.get(e.target)?.owner === me)) || (e.type === 'hit' && e.owner === me)) {
        this.lastFight = t;
      }
      if (e.type === 'alert' && e.owner === me) this.lastThreat = t;
    }
  }

  /** Call every frame; it re-evaluates about once a second. */
  update(timeMs: number): void {
    if (timeMs < this.nextCheck) return;
    this.nextCheck = timeMs + 1000;
    const w = this.game.world;
    if (w.over) return;
    const me = this.game.localPlayer;
    let enemySeen = false;
    for (const e of w.entities.values()) {
      if (e.owner === me || w.players[e.owner]?.isNeutral) continue;
      if (isEntityVisibleTo(w, e, me)) {
        enemySeen = true;
        break;
      }
    }
    if (enemySeen) this.lastThreat = Math.max(this.lastThreat, w.tick - TENSION_HOLD + 4 * TICK_RATE);
    let next: MusicMode = 'peace';
    if (w.tick - this.lastFight < BATTLE_HOLD) next = 'battle';
    else if (w.tick - this.lastThreat < TENSION_HOLD) next = 'tension';
    this.set(next);
  }

  set(mode: MusicMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.sink.setMusic(mode, this.game.localRealm);
  }

  force(mode: MusicMode): void {
    this.mode = null;
    this.set(mode);
  }
}
