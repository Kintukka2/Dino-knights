import { TICK_MS } from './sim/core';
import { createSkirmish } from './sim/scenario';
import { step, type Command, type Entity, type World } from './sim/world';
import type { Realm } from './data/defs';

export interface LoggedCommand {
  tick: number;
  cmd: Command;
}

/**
 * Owns the simulation, the fixed-timestep accumulator, the local player's selection and the
 * command log. Rendering reads from here; input and HUD write commands into it.
 */
export class Game {
  world: World;
  readonly localPlayer = 0;
  readonly selected = new Set<number>();
  /** Every command issued, with the tick it was applied on. Seed + this log reproduces the game. */
  readonly log: LoggedCommand[] = [];
  toast: ((msg: string) => void) | null = null;
  private queue: Command[] = [];
  private accumulator = 0;

  constructor(seed: number, playerRealm: Realm, enemyRealm: Realm) {
    this.world = createSkirmish(seed, playerRealm, enemyRealm);
  }

  get localRealm(): Realm {
    return (this.world.players[this.localPlayer] as { realm: Realm }).realm;
  }

  issue(cmd: Command): void {
    this.queue.push(cmd);
  }

  /** Advance by wall-clock milliseconds, running as many fixed ticks as fit. */
  update(dtMs: number): void {
    this.accumulator += Math.min(dtMs, 250);
    while (this.accumulator >= TICK_MS) {
      const cmds = this.queue.splice(0);
      for (const cmd of cmds) this.log.push({ tick: this.world.tick, cmd });
      const results = step(this.world, cmds);
      results.forEach((r, i) => {
        const c = cmds[i];
        if (!r.ok && r.reason && c && c.player === this.localPlayer) this.toast?.(r.reason);
      });
      this.accumulator -= TICK_MS;
    }
    for (const id of this.selected) if (!this.world.entities.has(id)) this.selected.delete(id);
  }

  /** Render interpolation factor between the previous and current tick. */
  get alpha(): number {
    return this.accumulator / TICK_MS;
  }

  selectedEntities(): Entity[] {
    const out: Entity[] = [];
    for (const id of this.selected) {
      const e = this.world.entities.get(id);
      if (e && e.owner === this.localPlayer) out.push(e);
    }
    return out;
  }
}
