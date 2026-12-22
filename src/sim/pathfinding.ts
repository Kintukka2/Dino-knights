import type { Layer } from '../data/defs';
import { CLIFF, GRASS, WATER, inBounds, terrainAt, type GameMap } from './map';
import { MT } from './core';

export interface Point {
  x: number;
  y: number;
}

export function passable(layer: Layer, terrain: number): boolean {
  switch (layer) {
    case 'air':
      return true;
    case 'amphibious':
      return terrain === GRASS || terrain === WATER;
    case 'land':
      return terrain === GRASS;
  }
}

export function tilePassable(map: GameMap, layer: Layer, x: number, y: number): boolean {
  if (!inBounds(map, x, y) || !passable(layer, terrainAt(map, x, y))) return false;
  // Planted bases block ground movement; flyers pass over them.
  return layer === 'air' || map.blocked[y * map.width + x] === 0;
}

const DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10],
  [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14],
];

/** Binary min-heap keyed by f-score, with insertion order as a deterministic tiebreak. */
class Heap {
  private items: { f: number; seq: number; node: number }[] = [];
  private seq = 0;
  get size(): number {
    return this.items.length;
  }
  push(f: number, node: number): void {
    const a = this.items;
    a.push({ f, seq: this.seq++, node });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.less(a[i]!, a[p]!)) {
        [a[i], a[p]] = [a[p]!, a[i]!];
        i = p;
      } else break;
    }
  }
  pop(): number {
    const a = this.items;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.less(a[l]!, a[m]!)) m = l;
        if (r < a.length && this.less(a[r]!, a[m]!)) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m]!, a[i]!];
        i = m;
      }
    }
    return top.node;
  }
  private less(p: { f: number; seq: number }, q: { f: number; seq: number }): boolean {
    return p.f < q.f || (p.f === q.f && p.seq < q.seq);
  }
}

/** Nearest passable tile to (tx, ty), searching outward in rings. Null if none within the map. */
export function nearestPassable(map: GameMap, layer: Layer, tx: number, ty: number): Point | null {
  if (tilePassable(map, layer, tx, ty)) return { x: tx, y: ty };
  const maxR = Math.max(map.width, map.height);
  for (let r = 1; r < maxR; r++) {
    let best: Point | null = null;
    let bestD = Infinity;
    for (let y = ty - r; y <= ty + r; y++) {
      for (let x = tx - r; x <= tx + r; x++) {
        if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r) continue;
        if (!tilePassable(map, layer, x, y)) continue;
        const d = (x - tx) ** 2 + (y - ty) ** 2;
        if (d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * A* over tiles with 8-way movement and no corner cutting.
 * Takes and returns tile coordinates. Returns [] if there is no route or start === goal.
 */
export function findTilePath(map: GameMap, layer: Layer, sx: number, sy: number, gx: number, gy: number): Point[] {
  if (!tilePassable(map, layer, gx, gy)) return [];
  if (sx === gx && sy === gy) return [];
  const w = map.width;
  const n = w * map.height;
  const g = new Int32Array(n).fill(0x7fffffff);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const start = sy * w + sx;
  const goal = gy * w + gx;
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - gx);
    const dy = Math.abs(y - gy);
    return 10 * (dx + dy) - 6 * Math.min(dx, dy); // octile, scaled x10
  };
  const open = new Heap();
  g[start] = 0;
  open.push(h(sx, sy), start);
  while (open.size > 0) {
    const cur = open.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === goal) break;
    const cx = cur % w;
    const cy = (cur - cx) / w;
    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!tilePassable(map, layer, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!tilePassable(map, layer, cx + dx, cy) || !tilePassable(map, layer, cx, cy + dy))) continue;
      const ni = ny * w + nx;
      if (closed[ni]) continue;
      const ng = (g[cur] as number) + cost;
      if (ng < (g[ni] as number)) {
        g[ni] = ng;
        came[ni] = cur;
        open.push(ng + h(nx, ny), ni);
      }
    }
  }
  if (came[goal] === -1) return [];
  const out: Point[] = [];
  for (let c = goal; c !== start; c = came[c] as number) out.push({ x: c % w, y: Math.floor(c / w) });
  out.reverse();
  return out;
}

/** Path in milli-tile waypoints (tile centres). The caller's exact destination is appended last. */
export function findPath(map: GameMap, layer: Layer, fromX: number, fromY: number, toX: number, toY: number): Point[] {
  if (layer === 'air') return [{ x: toX, y: toY }];
  const sx = Math.floor(fromX / MT);
  const sy = Math.floor(fromY / MT);
  const target = nearestPassable(map, layer, Math.floor(toX / MT), Math.floor(toY / MT));
  if (!target) return [];
  const tiles = findTilePath(map, layer, sx, sy, target.x, target.y);
  const wp = tiles.map((t) => ({ x: t.x * MT + MT / 2, y: t.y * MT + MT / 2 }));
  const sameTile = target.x === Math.floor(toX / MT) && target.y === Math.floor(toY / MT);
  if (sameTile) {
    if (wp.length > 0) wp[wp.length - 1] = { x: toX, y: toY };
    else wp.push({ x: toX, y: toY });
  }
  return wp;
}

export { CLIFF };
