// Minimap coordinate transforms. Tiles <-> canvas pixels, no DOM.

export interface MapDims {
  width: number;
  height: number;
}

export interface Pt {
  x: number;
  y: number;
}

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Tile position to minimap pixel, for a square minimap of `size` px. */
export function tileToMini(map: MapDims, size: number, tx: number, ty: number): Pt {
  return { x: (tx / map.width) * size, y: (ty / map.height) * size };
}

/** Minimap pixel to tile position, clamped to the map. */
export function miniToTile(map: MapDims, size: number, px: number, py: number): Pt {
  return {
    x: clamp((px / size) * map.width, 0, map.width - 0.001),
    y: clamp((py / size) * map.height, 0, map.height - 0.001),
  };
}

/** Camera rectangle in tiles to minimap pixels, clipped to the minimap. */
export function viewToMini(map: MapDims, size: number, v: Rect): Rect {
  const a = tileToMini(map, size, v.x0, v.y0);
  const b = tileToMini(map, size, v.x1, v.y1);
  return { x0: clamp(a.x, 0, size), y0: clamp(a.y, 0, size), x1: clamp(b.x, 0, size), y1: clamp(b.y, 0, size) };
}

/** Tile -> milli-tiles for commands. */
export const tilesToMilli = (t: number): number => Math.round(t * 1000);

/** Pointer position inside an element's box to canvas-space pixels (handles css scale and ui scale). */
export function pointerToMini(clientX: number, clientY: number, box: { left: number; top: number; width: number; height: number }, size: number): Pt {
  return { x: ((clientX - box.left) / box.width) * size, y: ((clientY - box.top) / box.height) * size };
}
