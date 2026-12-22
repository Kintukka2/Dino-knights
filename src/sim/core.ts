// Deterministic simulation primitives. Everything in src/sim must be free of rendering,
// wall-clock time and Math.random so that a seed plus a command log reproduces a game exactly.

/** Fixed simulation rate. */
export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;
/** World positions are integers in milli-tiles. */
export const MT = 1000;

export const toMT = (tiles: number): number => Math.round(tiles * MT);
export const toTiles = (mt: number): number => mt / MT;

/** Integer distance in milli-tiles. Math.sqrt is correctly rounded, so floor() of it is portable. */
export function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.floor(Math.sqrt(dx * dx + dy * dy));
}

/** mulberry32. State is a single 32-bit integer so it can be hashed and saved. */
export class Rng {
  state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  /** float in [0, 1) */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** integer in [0, n) */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
  /** integer in [lo, hi] */
  range(lo: number, hi: number): number {
    return lo + this.int(hi - lo + 1);
  }
}

/** FNV-1a over a stream of integers; used for state hashes in tests and replays. */
export class Hasher {
  private h = 0x811c9dc5;
  add(n: number): void {
    let v = n | 0;
    for (let i = 0; i < 4; i++) {
      this.h ^= v & 0xff;
      this.h = Math.imul(this.h, 0x01000193);
      v >>>= 8;
    }
  }
  digest(): number {
    return this.h >>> 0;
  }
}
