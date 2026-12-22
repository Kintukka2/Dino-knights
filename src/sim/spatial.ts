import { MT } from './core';
import type { Entity, World } from './types';

/** Uniform grid over entities, rebuilt once per tick. Cells are 2 tiles wide. */
const CELL = 2 * MT;

export interface Grid {
  cols: number;
  rows: number;
  cells: number[][];
}

export function buildGrid(world: World): Grid {
  const cols = Math.ceil((world.map.width * MT) / CELL);
  const rows = Math.ceil((world.map.height * MT) / CELL);
  const cells: number[][] = Array.from({ length: cols * rows }, () => []);
  const ids = [...world.entities.keys()].sort((a, b) => a - b);
  for (const id of ids) {
    const e = world.entities.get(id) as Entity;
    const cx = Math.max(0, Math.min(cols - 1, Math.floor(e.x / CELL)));
    const cy = Math.max(0, Math.min(rows - 1, Math.floor(e.y / CELL)));
    (cells[cy * cols + cx] as number[]).push(id);
  }
  return { cols, rows, cells };
}

/** Visit every entity within `r` milli-tiles of (x, y), in ascending id order within each cell, cells row-major. */
export function queryRadius(world: World, grid: Grid, x: number, y: number, r: number, visit: (e: Entity) => void): void {
  const x0 = Math.max(0, Math.floor((x - r) / CELL));
  const x1 = Math.min(grid.cols - 1, Math.floor((x + r) / CELL));
  const y0 = Math.max(0, Math.floor((y - r) / CELL));
  const y1 = Math.min(grid.rows - 1, Math.floor((y + r) / CELL));
  const r2 = r * r;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      for (const id of grid.cells[cy * grid.cols + cx] as number[]) {
        const e = world.entities.get(id);
        if (!e) continue;
        const dx = e.x - x;
        const dy = e.y - y;
        if (dx * dx + dy * dy <= r2) visit(e);
      }
    }
  }
}
