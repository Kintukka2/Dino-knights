// Touch gesture recogniser: tap, one-finger drag, two-finger pinch, and hold (then drag for a box).
// No DOM and no game knowledge, so it can be tested with plain numbers.

export interface TouchHandlers {
  tap(x: number, y: number): void;
  /** finger movement in screen px since the last call */
  pan(dx: number, dy: number): void;
  /** the midpoint moved from (px,py) to (x,y) while the finger spread changed by `factor` */
  pinch(px: number, py: number, x: number, y: number, factor: number): void;
  /** a still finger passed the hold time */
  holdStart(x: number, y: number): void;
  /** the finger was lifted after a hold without drawing a box */
  hold(x: number, y: number): void;
  box(b: { x0: number; y0: number; x1: number; y1: number } | null, done: boolean): void;
  /** true while a plain drag should draw a box instead of panning */
  boxArmed(): boolean;
}

export const TAP_SLOP = 10;
export const HOLD_MS = 380;
/** Frames a finger must rest for a hold, so one slow frame cannot turn a drag into a hold. */
export const HOLD_FRAMES = 4;

type Mode = 'idle' | 'pending' | 'pan' | 'held' | 'box' | 'pinch' | 'spent';

export class TouchGestures {
  private readonly points = new Map<number, { x: number; y: number }>();
  private mode: Mode = 'idle';
  private frames = 0;
  private start = { x: 0, y: 0, t: 0 };

  constructor(private readonly on: TouchHandlers) {}

  down(id: number, x: number, y: number, t: number): void {
    this.points.set(id, { x, y });
    if (this.points.size === 1) {
      this.mode = 'pending';
      this.start = { x, y, t };
      this.frames = 0;
    } else if (this.points.size === 2) {
      if (this.mode === 'box') this.on.box(null, false);
      this.mode = 'pinch';
    }
  }

  move(id: number, x: number, y: number): void {
    const p = this.points.get(id);
    if (!p) return;
    if (this.mode === 'pinch') {
      const before = this.spread();
      p.x = x;
      p.y = y;
      const after = this.spread();
      this.on.pinch(before.x, before.y, after.x, after.y, before.d > 1 ? after.d / before.d : 1);
      return;
    }
    const dx = x - p.x;
    const dy = y - p.y;
    p.x = x;
    p.y = y;
    const far = Math.hypot(x - this.start.x, y - this.start.y) > TAP_SLOP;
    if (this.mode === 'pending' && far) {
      this.mode = this.on.boxArmed() ? 'box' : 'pan';
      // Catch up the distance spent deciding, so the map stays under the finger.
      if (this.mode === 'pan') {
        this.on.pan(x - this.start.x, y - this.start.y);
        return;
      }
    } else if (this.mode === 'held' && far) this.mode = 'box';
    if (this.mode === 'pan') this.on.pan(dx, dy);
    else if (this.mode === 'box') this.on.box(this.boxTo(x, y), false);
  }

  up(id: number): void {
    const p = this.points.get(id);
    if (!p) return;
    const mode = this.mode;
    this.points.delete(id);
    // After a pinch, the finger still down must not start panning or tapping by itself.
    this.mode = this.points.size === 0 ? 'idle' : 'spent';
    if (mode === 'pending') this.on.tap(this.start.x, this.start.y);
    else if (mode === 'held') this.on.hold(this.start.x, this.start.y);
    else if (mode === 'box') this.on.box(this.boxTo(p.x, p.y), true);
  }

  /** The system took the touch away (a call, a swipe from the edge): drop it without acting. */
  cancel(id: number): void {
    if (!this.points.delete(id)) return;
    if (this.mode === 'box') this.on.box(null, false);
    this.mode = this.points.size === 0 ? 'idle' : 'spent';
  }

  reset(): void {
    for (const id of [...this.points.keys()]) this.cancel(id);
  }

  /** Call every frame: promotes a still finger to a hold. */
  update(t: number): void {
    if (this.mode !== 'pending') return;
    this.frames++;
    if (t - this.start.t < HOLD_MS || this.frames < HOLD_FRAMES) return;
    this.mode = 'held';
    this.on.holdStart(this.start.x, this.start.y);
  }

  private boxTo(x: number, y: number): { x0: number; y0: number; x1: number; y1: number } {
    return { x0: this.start.x, y0: this.start.y, x1: x, y1: y };
  }

  private spread(): { x: number; y: number; d: number } {
    const [a, b] = [...this.points.values()];
    if (!a || !b) return { x: 0, y: 0, d: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  }
}
