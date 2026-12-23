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

export interface Camp {
  /** tile coordinates */
  x: number;
  y: number;
  /** 1 (small) to 3 (large) */
  strength: number;
}

export interface GameMap {
  width: number;
  height: number;
  terrain: Uint8Array;
  /** tiles covered by planted bases; set by the simulation, not the generator */
  blocked: Uint8Array;
  nodes: ResourceNode[];
  /** player start tiles */
  starts: { x: number; y: number }[];
  /** neutral warband positions */
  camps: Camp[];
}

/** Small integer hash of a tile coordinate, for stable per-tile variation. */
export function hash2(x: number, y: number, salt = 0): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export const tileIndex = (m: { width: number }, x: number, y: number): number => y * m.width + x;

export function inBounds(m: { width: number; height: number }, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < m.width && y < m.height;
}

export function terrainAt(m: GameMap, x: number, y: number): number {
  return inBounds(m, x, y) ? (m.terrain[tileIndex(m, x, y)] ?? CLIFF) : CLIFF;
}

/** Cut a pass through lakes and cliffs from any start that has no land route to the first one. */
export function joinStarts(terrain: Uint8Array, width: number, height: number, starts: readonly { x: number; y: number }[]): void {
  const home = starts[0];
  if (!home) return;
  for (const s of starts.slice(1)) {
    const seen = new Uint8Array(width * height);
    const queue = [home.y * width + home.x];
    seen[queue[0] as number] = 1;
    for (let i = 0; i < queue.length; i++) {
      const t = queue[i] as number;
      const x = t % width;
      for (const n of [x > 0 ? t - 1 : -1, x < width - 1 ? t + 1 : -1, t - width, t + width]) {
        if (n < 0 || n >= seen.length || seen[n] || terrain[n] !== GRASS) continue;
        seen[n] = 1;
        queue.push(n);
      }
    }
    if (seen[s.y * width + s.x]) continue;
    const steps = Math.max(Math.abs(home.x - s.x), Math.abs(home.y - s.y));
    for (let i = 0; i <= steps; i++) {
      const cx = s.x + Math.round(((home.x - s.x) * i) / steps);
      const cy = s.y + Math.round(((home.y - s.y) * i) / steps);
      for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) if (inBounds({ width, height }, x, y)) terrain[y * width + x] = GRASS;
    }
  }
}

/**
 * Seeded procedural map: lakes, cliff ridges, resource clusters, neutral camps, and
 * guaranteed-clear start areas, one corner per side (2 to 4). Integer maths and a seeded RNG only, so it is identical on every engine.
 */
export function generateMap(seed: number, size = 64, sides = 2): GameMap {
  const width = size;
  const height = size;
  const dims = { width, height };
  const rng = new Rng(seed);
  const area = (width * height) / 4096;
  const terrain = new Uint8Array(width * height); // all GRASS
  const starts = [
    { x: 9, y: height - 10 },
    { x: width - 10, y: 9 },
    { x: 9, y: 9 },
    { x: width - 10, y: height - 10 },
  ].slice(0, Math.max(2, sides));
  const nearStart = (x: number, y: number, r: number) => starts.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 <= r * r);

  // Lakes (noisy discs)
  const lakes = Math.max(2, Math.round(rng.range(3, 5) * area));
  for (let i = 0; i < lakes; i++) {
    const cx = rng.range(8, width - 9);
    const cy = rng.range(8, height - 9);
    const r = rng.range(3, 6);
    const wobble = rng.range(1, 3);
    for (let y = cy - r - wobble; y <= cy + r + wobble; y++) {
      for (let x = cx - r - wobble; x <= cx + r + wobble; x++) {
        if (!inBounds(dims, x, y) || nearStart(x, y, 12)) continue;
        // Integer hash jitter instead of trig: Math.sin/atan2 are not bit-identical across engines.
        const jitter = (hash2(x, y, seed + i) % (wobble * 2 + 1)) - wobble;
        const rr = r + Math.trunc(jitter * 0.7);
        if ((x - cx) ** 2 + (y - cy) ** 2 <= rr * rr) terrain[y * width + x] = WATER;
      }
    }
  }

  // Cliff ridges (random walks)
  const ridges = Math.max(3, Math.round(rng.range(3, 5) * area));
  for (let i = 0; i < ridges; i++) {
    let x = rng.range(6, width - 7);
    let y = rng.range(6, height - 7);
    let dx = rng.range(-1, 1) || 1;
    let dy = rng.range(-1, 1);
    const len = rng.range(8, 16);
    for (let s = 0; s < len; s++) {
      if (inBounds(dims, x, y) && !nearStart(x, y, 12) && terrain[y * width + x] === GRASS) terrain[y * width + x] = CLIFF;
      if (rng.int(4) === 0) {
        dx = rng.range(-1, 1) || dx;
        dy = rng.range(-1, 1);
      }
      x += dx;
      y += dy;
    }
  }

  // Resource nodes: clusters near each start, an expansion per player, a contested centre, and scatter.
  const nodes: ResourceNode[] = [];
  const addNode = (kind: ResourceNode['kind'], x: number, y: number, amount?: number) => {
    if (!inBounds(dims, x, y)) return;
    if (terrain[y * width + x] !== GRASS) return;
    if (nodes.some((n) => n.x === x && n.y === y)) return;
    nodes.push({ kind, x, y, amount: amount ?? (kind === 'feed' ? 2500 : 2000) });
  };
  const addCluster = (cx: number, cy: number, feed: number, iron: number, spread: number, boost = 1) => {
    for (let i = 0; i < feed; i++) addNode('feed', cx + rng.range(-spread, spread), cy + rng.range(-spread, spread), Math.round(2500 * boost));
    for (let i = 0; i < iron; i++) addNode('iron', cx + rng.range(-spread, spread), cy + rng.range(-spread, spread), Math.round(2000 * boost));
  };
  for (const s of starts) {
    // Guaranteed nodes well inside the Outpost's 6-tile radius, so a base planted at its start always harvests both kinds.
    for (const [dx, dy] of [[-4, -1], [3, 4], [4, -2]] as const) addNode('feed', s.x + dx, s.y + dy);
    for (const [dx, dy] of [[-2, -4], [-4, 3]] as const) addNode('iron', s.x + dx, s.y + dy);
    addCluster(s.x, s.y, 2, 1, 7);
  }
  // expansion clusters: toward the map centre from each start, ~16 tiles away
  const centre = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  const camps: Camp[] = [];
  const expansions: { x: number; y: number }[] = [];
  for (const s of starts) {
    const vx = centre.x - s.x;
    const vy = centre.y - s.y;
    const len = Math.max(1, Math.floor(Math.sqrt(vx * vx + vy * vy)));
    const k = Math.min(len - 6, Math.round(len * 0.5));
    const ex = Math.max(4, Math.min(width - 5, s.x + Math.round((vx * k) / len) + rng.range(-3, 3)));
    const ey = Math.max(4, Math.min(height - 5, s.y + Math.round((vy * k) / len) + rng.range(-3, 3)));
    expansions.push({ x: ex, y: ey });
  }
  for (const e of expansions) {
    addCluster(e.x, e.y, 2, 2, 4, 1.5);
    camps.push({ x: e.x + rng.range(-3, 3), y: e.y + rng.range(-3, 3), strength: 1 });
  }
  addCluster(centre.x, centre.y, 3, 3, 5, 2);
  camps.push({ x: centre.x + rng.range(-3, 3), y: centre.y + rng.range(-3, 3), strength: 3 });
  const scatter = Math.round(10 * area);
  for (let i = 0; i < scatter; i++) {
    const x = rng.range(3, width - 4);
    const y = rng.range(3, height - 4);
    if (nearStart(x, y, 14)) continue;
    addNode(i % 2 === 0 ? 'feed' : 'iron', x, y, i % 2 === 0 ? 2500 : 2000);
    if (i % 3 === 0) camps.push({ x, y, strength: 2 });
  }

  // Guarantee start areas and camp footprints are open land.
  for (const s of starts) {
    for (let y = s.y - 4; y <= s.y + 4; y++) {
      for (let x = s.x - 4; x <= s.x + 4; x++) {
        if (inBounds(dims, x, y)) terrain[y * width + x] = GRASS;
      }
    }
  }
  const validCamps: Camp[] = [];
  for (const c of camps) {
    // Starting armies stand up to 8 tiles out and camps aggro at 7, so keep camps well clear of every start.
    if (nearStart(c.x, c.y, 17)) continue;
    if (!inBounds(dims, c.x, c.y)) continue;
    for (let y = c.y - 2; y <= c.y + 2; y++) for (let x = c.x - 2; x <= c.x + 2; x++) if (inBounds(dims, x, y)) terrain[y * width + x] = GRASS;
    validCamps.push(c);
  }
  if (starts.length > 2) joinStarts(terrain, width, height, starts);
  return { width, height, terrain, blocked: new Uint8Array(width * height), nodes, starts, camps: validCamps };
}
