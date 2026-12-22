// Pure decoration scattering: where trees, bushes, boulders, reeds and flowers go. No rendering, no Math.random.
import { CLIFF, GRASS, WATER, hash2, type GameMap } from '../sim/map';
import { clamp01, fbm, hashf, smoothstep } from './noise';

export type DecorKind = 'pine' | 'oak' | 'bush' | 'rock' | 'reeds' | 'flowers' | 'tuft';

export interface DecorItem {
  kind: DecorKind;
  /** tile coordinates (float) of the base */
  x: number;
  y: number;
  variant: number;
  scale: number;
  flip: 1 | -1;
}

export const START_CLEAR_RADIUS = 7.5;
export const NODE_CLEAR_RADIUS = 1.9;

export function isExcluded(map: GameMap, x: number, y: number): boolean {
  for (const s of map.starts) if ((s.x + 0.5 - x) ** 2 + (s.y + 0.5 - y) ** 2 <= START_CLEAR_RADIUS ** 2) return true;
  for (const n of map.nodes) if ((n.x + 0.5 - x) ** 2 + (n.y + 0.5 - y) ** 2 <= NODE_CLEAR_RADIUS ** 2) return true;
  for (const c of map.camps ?? []) if ((c.x + 0.5 - x) ** 2 + (c.y + 0.5 - y) ** 2 <= (2.5 + c.strength * 0.5) ** 2) return true;
  return false;
}

function nearTerrain(map: GameMap, tx: number, ty: number, terrain: number, r: number): boolean {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const x = tx + dx;
      const y = ty + dy;
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      if (map.terrain[y * map.width + x] === terrain) return true;
    }
  }
  return false;
}

/** Deterministic for a given map and salt. Items are returned sorted by y so ids are stable. */
export function scatterDecor(map: GameMap, salt = 0): DecorItem[] {
  const out: DecorItem[] = [];
  const { width, height } = map;
  const push = (kind: DecorKind, x: number, y: number, h: number, scaleLo: number, scaleHi: number): void => {
    if (isExcluded(map, x, y)) return;
    out.push({
      kind, x, y,
      variant: (h >>> 8) % 4,
      scale: scaleLo + ((h >>> 12) % 100) / 100 * (scaleHi - scaleLo),
      flip: (h & 1) === 0 ? 1 : -1,
    });
  };

  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const t = map.terrain[ty * width + tx];
      const h = hash2(tx, ty, 9001 + salt);
      const jx = tx + 0.15 + ((h & 255) / 255) * 0.7;
      const jy = ty + 0.2 + (((h >>> 8) & 255) / 255) * 0.7;
      const forest = fbm(tx * 0.11 + 3.1 + salt, ty * 0.11 + 8.7, 3);
      const meadow = fbm(tx * 0.19 + 40, ty * 0.19 + 11, 2);
      const r1 = hashf(tx, ty, 11 + salt);
      const r2 = hashf(tx, ty, 23 + salt);
      const r3 = hashf(tx, ty, 37 + salt);

      if (t === GRASS) {
        const nearWater = nearTerrain(map, tx, ty, WATER, 1);
        const dens = smoothstep(0.5, 0.68, forest);
        if (!nearWater && r1 < dens * 0.62) {
          // mixed forest: pines on the high side of the noise, oaks elsewhere
          const kind: DecorKind = forest > 0.6 && hashf(tx, ty, 5) < 0.55 ? 'pine' : 'oak';
          push(kind, jx, jy, h, 0.85, 1.2);
        } else if (!nearWater && r2 < 0.018 + dens * 0.035) {
          push('bush', jx, jy, hash2(tx, ty, 3 + salt), 0.8, 1.15);
        } else if (nearWater && r2 < 0.26) {
          push('reeds', jx, jy, hash2(tx, ty, 4 + salt), 0.8, 1.2);
        } else if (nearTerrain(map, tx, ty, CLIFF, 1) && r3 < 0.3) {
          push('rock', jx, jy, hash2(tx, ty, 6 + salt), 0.6, 1.1);
        } else if (r3 < 0.14 * clamp01((meadow - 0.35) * 4)) {
          push('flowers', jx, jy, hash2(tx, ty, 7 + salt), 0.8, 1.2);
        } else if (r3 > 0.8 && r1 > 0.5) {
          push('tuft', jx, jy, hash2(tx, ty, 8 + salt), 0.7, 1.2);
        }
      } else if (t === CLIFF) {
        if (r1 < 0.5) push('rock', jx, jy, hash2(tx, ty, 6 + salt), 0.8, 1.5);
      } else if (t === WATER) {
        // lily-pad free: only reeds poking out at the very edge
        if (r1 < 0.07 && nearTerrain(map, tx, ty, GRASS, 1)) push('reeds', jx, jy, hash2(tx, ty, 4 + salt), 0.7, 1.0);
      }
    }
  }
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return out;
}
