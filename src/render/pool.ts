// Struct-of-arrays particle store with a hard capacity. No allocation after construction; no Pixi.
export interface ParticleSpec {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  life: number;
  size0: number;
  size1?: number;
  a0?: number;
  a1?: number;
  rot?: number;
  vr?: number;
  gravity?: number;
  drag?: number;
  /** vertical squash for ground-plane rings (1 = round) */
  sy?: number;
  frame: number;
  color?: number;
  additive?: boolean;
}

export class ParticleStore {
  readonly cap: number;
  /** spawning stops once `count` reaches this (<= cap); lets quality levels shrink the budget */
  softCap: number;
  count = 0;
  readonly alive: Uint8Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  readonly s0: Float32Array;
  readonly s1: Float32Array;
  readonly a0: Float32Array;
  readonly a1: Float32Array;
  readonly rot: Float32Array;
  readonly vr: Float32Array;
  readonly grav: Float32Array;
  readonly drag: Float32Array;
  readonly sy: Float32Array;
  readonly frame: Uint8Array;
  readonly color: Uint32Array;
  readonly add: Uint8Array;
  private free: Int32Array;
  private freeTop: number;

  constructor(cap: number) {
    this.cap = cap;
    this.softCap = cap;
    this.alive = new Uint8Array(cap);
    this.x = new Float32Array(cap);
    this.y = new Float32Array(cap);
    this.vx = new Float32Array(cap);
    this.vy = new Float32Array(cap);
    this.age = new Float32Array(cap);
    this.life = new Float32Array(cap);
    this.s0 = new Float32Array(cap);
    this.s1 = new Float32Array(cap);
    this.a0 = new Float32Array(cap);
    this.a1 = new Float32Array(cap);
    this.rot = new Float32Array(cap);
    this.vr = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.drag = new Float32Array(cap);
    this.sy = new Float32Array(cap);
    this.frame = new Uint8Array(cap);
    this.color = new Uint32Array(cap);
    this.add = new Uint8Array(cap);
    this.free = new Int32Array(cap);
    this.freeTop = cap;
    for (let i = 0; i < cap; i++) this.free[i] = cap - 1 - i;
  }

  /** Returns the slot index, or -1 when the store is full (the particle is dropped). */
  spawn(s: ParticleSpec): number {
    if (this.count >= this.softCap || this.freeTop === 0) return -1;
    const i = this.free[--this.freeTop] as number;
    this.alive[i] = 1;
    this.count++;
    this.x[i] = s.x;
    this.y[i] = s.y;
    this.vx[i] = s.vx ?? 0;
    this.vy[i] = s.vy ?? 0;
    this.age[i] = 0;
    this.life[i] = Math.max(0.001, s.life);
    this.s0[i] = s.size0;
    this.s1[i] = s.size1 ?? s.size0;
    this.a0[i] = s.a0 ?? 1;
    this.a1[i] = s.a1 ?? 0;
    this.rot[i] = s.rot ?? 0;
    this.vr[i] = s.vr ?? 0;
    this.grav[i] = s.gravity ?? 0;
    this.drag[i] = s.drag ?? 0;
    this.sy[i] = s.sy ?? 1;
    this.frame[i] = s.frame;
    this.color[i] = s.color ?? 0xffffff;
    this.add[i] = s.additive ? 1 : 0;
    return i;
  }

  /** Advance everything by dt seconds. `onDeath(i)` fires for each slot that expires. */
  step(dt: number, onDeath?: (i: number) => void): void {
    for (let i = 0; i < this.cap; i++) {
      if (this.alive[i] === 0) continue;
      const age = (this.age[i] as number) + dt;
      if (age >= (this.life[i] as number)) {
        this.alive[i] = 0;
        this.count--;
        this.free[this.freeTop++] = i;
        onDeath?.(i);
        continue;
      }
      this.age[i] = age;
      const d = Math.max(0, 1 - (this.drag[i] as number) * dt);
      this.vx[i] = (this.vx[i] as number) * d;
      this.vy[i] = ((this.vy[i] as number) + (this.grav[i] as number) * dt) * d;
      this.x[i] = (this.x[i] as number) + (this.vx[i] as number) * dt;
      this.y[i] = (this.y[i] as number) + (this.vy[i] as number) * dt;
      this.rot[i] = (this.rot[i] as number) + (this.vr[i] as number) * dt;
    }
  }

  clear(): void {
    this.alive.fill(0);
    this.count = 0;
    this.freeTop = this.cap;
    for (let i = 0; i < this.cap; i++) this.free[i] = this.cap - 1 - i;
  }
}
