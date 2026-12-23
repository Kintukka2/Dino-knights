import { DEFAULT_CONFIG, type GameConfig, type GameSummary } from './app/config';
import { REALMS } from './data/defs';
import type { Mission, Objective } from './campaign/types';
import { TICK_MS, TICK_RATE } from './sim/core';
import type { AiController, AiFactory } from './sim/ai/types';
import type { SimEvent } from './sim/events';
import { createSkirmish } from './sim/scenario';
import { step } from './sim/world';
import type { Command, Entity, World } from './sim/types';
import { carriersOf } from './sim/entities';

export interface LoggedCommand {
  tick: number;
  cmd: Command;
}

export type CommandMode = 'none' | 'attackMove' | 'rally' | 'plant';

export interface CameraApi {
  centerOnTile(x: number, y: number): void;
  viewRectTiles(): { x0: number; y0: number; x1: number; y1: number };
  readonly zoom: number;
}

export interface ObjectiveState {
  id: string;
  text: string;
  done: boolean;
  hidden: boolean;
  optional: boolean;
}

export interface GameOptions {
  config?: Partial<GameConfig>;
  mission?: Mission;
  aiFactory?: AiFactory;
  /** replay these human commands instead of taking input */
  replay?: LoggedCommand[];
}

export const SPEEDS = [0.5, 1, 2, 4, 8] as const;

/**
 * Owns the simulation, the fixed-timestep accumulator, the local player's selection and groups, the command
 * log, the AI controllers and mission objectives. Rendering reads from here; input, HUD and AI write commands in.
 */
export class Game {
  readonly config: GameConfig;
  world: World;
  readonly localPlayer = 0;
  readonly selected = new Set<number>();
  readonly groups = new Map<number, number[]>();
  /** Every human command with the tick it was applied on. Seed + config + this log reproduces the game. */
  readonly log: LoggedCommand[] = [];
  readonly mission: Mission | undefined;
  readonly isReplay: boolean;

  speed = 1;
  paused = false;
  commandMode: CommandMode = 'none';
  /** touch only: the next one-finger drag draws a selection box instead of panning */
  boxSelect = false;
  camera: CameraApi | null = null;
  objectives: ObjectiveState[] = [];
  /** hint text currently shown by the mission, if any */
  hint: string | null = null;
  lastAlert: { x: number; y: number; kind: string; tick: number } | null = null;
  summary: GameSummary | null = null;
  toast: ((msg: string, kind?: 'info' | 'ok' | 'error') => void) | null = null;

  private queue: Command[] = [];
  private accumulator = 0;
  private ais: AiController[] = [];
  private replayLog: LoggedCommand[];
  private replayIdx = 0;
  private eventListeners = new Set<(events: readonly SimEvent[]) => void>();
  private alertListeners = new Set<(a: { x: number; y: number; kind: string }) => void>();
  private overListeners = new Set<(s: GameSummary) => void>();
  private shownHints = new Set<number>();

  constructor(opts: GameOptions = {}) {
    this.mission = opts.mission;
    this.config = { ...DEFAULT_CONFIG, ...(opts.mission?.config ?? {}), ...(opts.config ?? {}) };
    if (opts.mission) {
      this.config.mode = 'mission';
      this.config.missionId = opts.mission.id;
      this.config.playerRealm = opts.mission.realm;
      this.config.enemyRealm = opts.mission.enemyRealm;
    }
    this.world = createSkirmish(this.config);
    this.isReplay = opts.replay !== undefined;
    this.replayLog = opts.replay ?? [];
    if (opts.mission) {
      opts.mission.setup(this.world);
      this.objectives = opts.mission.objectives.map((o) => ({ id: o.id, text: o.text, done: false, hidden: o.hidden === true, optional: o.optional === true }));
    }
    const wantAi = opts.mission ? opts.mission.enemyAi !== false : true;
    if (opts.aiFactory && wantAi) {
      for (const p of this.world.players) if (p.id !== this.localPlayer && !p.isNeutral) this.ais.push(opts.aiFactory(p.id, this.config.difficulty, this.world));
    }
  }

  get localRealm() {
    return (this.world.players[this.localPlayer] as { realm: GameConfig['playerRealm'] }).realm;
  }

  /** The local player's command. Ignored during a replay. */
  issue(cmd: Command): void {
    if (this.isReplay || this.world.over) return;
    this.queue.push(cmd);
  }

  onEvents(cb: (events: readonly SimEvent[]) => void): () => void {
    this.eventListeners.add(cb);
    return () => this.eventListeners.delete(cb);
  }
  onAlert(cb: (a: { x: number; y: number; kind: string }) => void): () => void {
    this.alertListeners.add(cb);
    return () => this.alertListeners.delete(cb);
  }
  onGameOver(cb: (s: GameSummary) => void): () => void {
    this.overListeners.add(cb);
    return () => this.overListeners.delete(cb);
  }

  setCommandMode(mode: CommandMode): void {
    this.commandMode = mode;
  }

  /** Advance by wall-clock milliseconds, running as many fixed ticks as fit at the current speed. */
  update(dtMs: number): void {
    if (this.paused || this.world.over) return;
    this.accumulator += Math.min(dtMs, 250) * this.speed;
    let guard = 0;
    while (this.accumulator >= TICK_MS && !this.world.over && guard++ < 40) {
      this.tickOnce();
      this.accumulator -= TICK_MS;
    }
    for (const id of this.selected) if (!this.world.entities.has(id)) this.selected.delete(id);
  }

  /** Render interpolation factor between the previous and current tick. */
  get alpha(): number {
    return Math.min(1, this.accumulator / TICK_MS);
  }

  private tickOnce(): void {
    const w = this.world;
    const cmds: Command[] = this.queue.splice(0);
    // replayed human commands
    while (this.replayIdx < this.replayLog.length && (this.replayLog[this.replayIdx] as LoggedCommand).tick <= w.tick) {
      cmds.push((this.replayLog[this.replayIdx++] as LoggedCommand).cmd);
    }
    const humanCount = cmds.length;
    for (const ai of this.ais) ai.update(w, (c) => cmds.push(c));
    if (!this.isReplay) for (let i = 0; i < humanCount; i++) this.log.push({ tick: w.tick, cmd: cmds[i] as Command });
    const results = step(w, cmds);
    results.forEach((r, i) => {
      const c = cmds[i];
      if (!r.ok && r.reason && c && c.player === this.localPlayer && !this.isReplay) this.toast?.(r.reason, 'error');
    });
    this.publish(w.events);
    const me = w.players[this.localPlayer];
    // Other sides may still be fighting, but the player's game ends with their last base.
    if (me?.eliminated && !w.over) this.finishWith('defeat', me.resigned ? 'resign' : 'elimination');
    if (w.tick % 10 === 0) this.evaluateMission();
    if (w.over && !this.summary) {
      this.evaluateObjectives(); // a win by elimination must still tick the final objectives
      this.finish();
    }
  }

  private publish(events: readonly SimEvent[]): void {
    if (events.length === 0) return;
    for (const l of this.eventListeners) l(events);
    for (const e of events) {
      if (e.type === 'alert' && e.owner === this.localPlayer) {
        this.lastAlert = { x: e.x, y: e.y, kind: e.kind, tick: this.world.tick };
        for (const l of this.alertListeners) l(this.lastAlert);
      }
      if (e.type === 'eliminated' && e.player !== this.localPlayer && !this.world.over) {
        const p = this.world.players[e.player];
        const left = this.world.players.filter((q) => q.id !== this.localPlayer && !q.isNeutral && !q.eliminated).length;
        if (p && left > 0) this.toast?.(`Out of the war: ${REALMS[p.realm].name}. ${left === 1 ? '1 enemy' : `${left} enemies`} left.`, 'ok');
      }
    }
  }

  private evaluateObjectives(): void {
    const m = this.mission;
    if (!m) return;
    const objs: Objective[] = m.objectives;
    objs.forEach((o, i) => {
      const st = this.objectives[i];
      if (!st) return;
      if (!st.done && o.check(this.world, this.localPlayer)) st.done = true;
      if (st.hidden && st.done) st.hidden = false;
    });
  }

  private evaluateMission(): void {
    const m = this.mission;
    if (!m || this.world.over) return;
    const w = this.world;
    this.evaluateObjectives();
    m.hints.forEach((h, i) => {
      if (this.shownHints.has(i)) return;
      const due = (h.atTick !== undefined && w.tick >= h.atTick) || (h.when?.(w) ?? false);
      if (due) {
        this.shownHints.add(i);
        this.hint = h.text;
      }
    });
    const fail = m.failure?.(w, this.localPlayer) ?? null;
    if (fail) {
      this.finishWith('defeat', 'objective', fail);
      return;
    }
    const required = this.objectives.filter((o) => !o.optional);
    if (required.length > 0 && required.every((o) => o.done)) this.finishWith('victory', 'objective');
  }

  private finishWith(outcome: 'victory' | 'defeat', reason: 'elimination' | 'objective' | 'resign', note?: string): void {
    const w = this.world;
    if (w.over && this.summary) return;
    w.over = true;
    w.winner = outcome === 'victory' ? this.localPlayer : (w.players.find((p) => p.id !== this.localPlayer && !p.isNeutral && !p.eliminated)?.id ?? 1);
    w.overReason = reason;
    const over: SimEvent = { type: 'gameOver', winner: w.winner, reason };
    w.events.push(over);
    this.publish([over]); // the tick's other events are already out
    this.finish(note);
  }

  private finish(note?: string): void {
    const w = this.world;
    const outcome = w.winner === this.localPlayer ? 'victory' : 'defeat';
    this.summary = {
      outcome, reason: w.overReason, ticks: w.tick, config: this.config, stats: w.players.map((p) => p.stats),
    };
    void note;
    for (const l of this.overListeners) l(this.summary);
  }

  // ---- selection and groups ---------------------------------------------------------------

  selectedEntities(): Entity[] {
    const out: Entity[] = [];
    for (const id of this.selected) {
      const e = this.world.entities.get(id);
      if (e && e.owner === this.localPlayer) out.push(e);
    }
    return out;
  }

  setGroup(n: number): void {
    this.groups.set(n, [...this.selected].filter((id) => this.world.entities.get(id)?.owner === this.localPlayer));
  }

  /** Select a control group. Returns the entities selected (empty if the group is empty). */
  recallGroup(n: number): Entity[] {
    const ids = (this.groups.get(n) ?? []).filter((id) => this.world.entities.has(id));
    this.groups.set(n, ids);
    this.selected.clear();
    for (const id of ids) this.selected.add(id);
    return this.selectedEntities();
  }

  /** The player's base carriers, planted or not. */
  carriers(): Entity[] {
    return carriersOf(this.world, this.localPlayer);
  }

  get seconds(): number {
    return Math.floor(this.world.tick / TICK_RATE);
  }

  /** Hand the full human command log to a replay. */
  exportReplay(): { config: GameConfig; log: LoggedCommand[] } {
    return { config: this.config, log: [...this.log] };
  }
}
