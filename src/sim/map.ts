import { Rng } from './core';

export const GRASS = 0;
export const WATER = 1;
export const CLIFF = 2;
export type TerrainId = typeof GRASS | typeof WATER | typeof CLIFF;

export interface ResourceNode {
  kind: 'feed' | 'iron';
  /** tile coordinates */
  x: number;
  y: number;
  amount: number;
}

export interface GameMap {
  width: number;
  height: number;
  terrain: Uint8Array;
  nodes: ResourceNode[];
  /** player start tiles */
  starts: { x: number; y: number }[];
}

/** Small integer hash of a tile coordinate, for stable per-tile variation. */
export function hash2(x: number, y: number, salt = 0): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export const tileIndex =(m: { width: number }, x: number, y: number): number => y * m.width + x;

export function inBounds(m: { width: number; height: number }, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < m.width && y < m.height;
}

export function terrainAt(m: GameMap, x: number, y: number): number {
  return inBounds(m, x, y) ? (m.terrain[tileIndex(m, x, y)] ?? CLIFF) : CLIFF;
}

/** Seeded procedural map: lakes, cliff ridges, resource clusters, and guaranteed-clear start areas. */
export function generateMap(seed: number, width = 64, height = 64): GameMap {
  const rng = new Rng(seed);
  const terrain = new Uint8Array(width * height); // all GRASS
  const starts = [
    { x: 9, y: height - 10 },
    { x: width - 10, y: 9 },
  ];
  const nearStart = (x: number, y: number, r: number) => starts.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 <= r * r);

  // Lakes (noisy discs)
  const lakes = rng.range(3, 5);
  for (let i = 0; i < lakes; i++) {
    const cx = rng.range(8, width - 9);
    const cy = rng.range(8, height - 9);
    const r = rng.range(3, 6);
    const wobble = rng.range(1, 3);
    for (let y = cy - r - wobble; y <= cy + r + wobble; y++) {
      for (let x = cx - r - wobble; x <= cx + r + wobble; x++) {
        if (!inBounds({ width, height }, x, y) || nearStart(x, y, 12)) continue;
        // Integer hash jitter instead of trig: Math.sin/atan2 are not bit-identical across engines.
        const jitter = (hash2(x, y, seed + i) % (wobble * 2 + 1)) - wobble;
        const rr = r + Math.trunc(jitter * 0.7);
        if ((x - cx) ** 2 + (y - cy) ** 2 <= rr * rr) terrain[y * width + x] = WATER;
      }
    }
  }

  // Cliff ridges (random walks)
  const ridges = rng.range(3, 5);
  for (let i = 0; i < ridges; i++) {
    let x = rng.range(6, width - 7);
    let y = rng.range(6, height - 7);
    let dx = rng.range(-1, 1) || 1;
    let dy = rng.range(-1, 1);
    const len = rng.range(8, 16);
    for (let s = 0; s < len; s++) {
      if (inBounds({ width, height }, x, y) && !nearStart(x, y, 12) && terrain[y * width + x] === GRASS) terrain[y * width + x] = CLIFF;
      if (rng.int(4) === 0) {
        dx = rng.range(-1, 1) || dx;
        dy = rng.range(-1, 1);
      }
      x += dx;
      y += dy;
    }
  }

  // Resource nodes: clusters near each start plus scattered ones
  const nodes: ResourceNode[] = [];
  const addNode = (kind: ResourceNode['kind'], x: number, y: number) => {
    if (!inBounds({ width, height }, x, y)) return;
    if (terrain[y * width + x] !== GRASS) return;
    if (nodes.some((n) => n.x === x && n.y === y)) return;
    nodes.push({ kind, x, y, amount: kind === 'feed' ? 2500 : 2000 });
  };
  for (const s of starts) {
    for (let i = 0; i < 3; i++) addNode('feed', s.x + rng.range(-6, 6), s.y + rng.range(-6, 6));
    for (let i = 0; i < 2; i++) addNode('iron', s.x + rng.range(-7, 7), s.y + rng.range(-7, 7));
  }
  for (let i = 0; i < 12; i++) {
    addNode(i % 2 === 0 ? 'feed' : 'iron', rng.range(3, width - 4), rng.range(3, height - 4));
  }

  // Guarantee the start areas are open land (nodes drawn above were placed on grass already).
  for (const s of starts) {
    for (let y = s.y - 4; y <= s.y + 4; y++) {
      for (let x = s.x - 4; x <= s.x + 4; x++) {
        if (inBounds({ width, height }, x, y)) terrain[y * width + x] = GRASS;
      }
    }
  }
  return { width, height, terrain, nodes, starts };
}
