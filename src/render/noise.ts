// Deterministic value noise on a fixed 256x256 lattice. No Math.random: the same map always paints the same.
import { hash2 } from '../sim/map';

const N = 256;
const lattice = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) lattice[i] = hash2(i & 255, i >> 8, 1337) / 4294967296;

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Value noise in [0,1). */
export function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const x0 = xi & 255;
  const y0 = (yi & 255) * N;
  const x1 = (xi + 1) & 255;
  const y1 = ((yi + 1) & 255) * N;
  const a = lattice[y0 + x0] as number;
  const b = lattice[y0 + x1] as number;
  const c = lattice[y1 + x0] as number;
  const d = lattice[y1 + x1] as number;
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Tileable value noise: repeats every `period` lattice cells (period must divide 256 or be small). */
export function valueNoiseTile(x: number, y: number, period: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const wrap = (v: number): number => ((v % period) + period) % period;
  const x0 = wrap(xi);
  const y0 = wrap(yi) * N;
  const x1 = wrap(xi + 1);
  const y1 = wrap(yi + 1) * N;
  const a = lattice[y0 + x0] as number;
  const b = lattice[y0 + x1] as number;
  const c = lattice[y1 + x0] as number;
  const d = lattice[y1 + x1] as number;
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractal Brownian motion, roughly in [0,1] centred on 0.5. */
export function fbm(x: number, y: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x * f + o * 17.31, y * f + o * 9.17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

export function fbmTile(x: number, y: number, octaves: number, period: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  let p = period;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoiseTile(x * f, y * f, p) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
    p *= 2;
  }
  return sum / norm;
}

/** Stable [0,1) float from integer coordinates. */
export function hashf(x: number, y: number, salt = 0): number {
  return hash2(x, y, salt) / 4294967296;
}

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function smoothstep(e0: number, e1: number, v: number): number {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
