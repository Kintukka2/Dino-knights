import { UNITS } from './data/defs';
import type { Game } from './game';
import { GameRenderer } from './render/renderer';
import { toMT, toTiles } from './sim/core';
import type { Entity } from './sim/world';

/** Centre of an entity's sprite in tile coordinates (sprites stand on their feet position). */
function spriteCentre(e: Entity): { x: number; y: number } {
  const def = UNITS[e.defId];
  return { x: toTiles(e.x), y: toTiles(e.y) - (def ? def.drawTiles * 0.3 : 0) };
}

export function pickEntity(game: Game, tx: number, ty: number, ownOnly: boolean): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  for (const e of game.world.entities.values()) {
    if (ownOnly && e.owner !== game.localPlayer) continue;
    const def = UNITS[e.defId];
    if (!def) continue;
    const c = spriteCentre(e);
    const d = Math.hypot(c.x - tx, c.y - ty);
    if (d <= GameRenderer.hitRadiusTiles(def.drawTiles) && d < bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}

export interface InputHandle {
  /** Call once per frame for keyboard panning. */
  update(dtMs: number): void;
  dispose(): void;
}

export function attachInput(game: Game, view: GameRenderer): InputHandle {
  const canvas = view.app.canvas;
  const keys = new Set<string>();
  let drag: { x0: number; y0: number; x1: number; y1: number } | null = null;
  let panning: { x: number; y: number } | null = null;

  const onDown = (ev: PointerEvent): void => {
    if (ev.button === 0) {
      drag = { x0: ev.clientX, y0: ev.clientY, x1: ev.clientX, y1: ev.clientY };
    } else if (ev.button === 1) {
      panning = { x: ev.clientX, y: ev.clientY };
      ev.preventDefault();
    } else if (ev.button === 2) {
      const t = view.screenToTile(ev.clientX, ev.clientY);
      const ids = game.selectedEntities().map((e) => e.id);
      if (ids.length > 0) game.issue({ type: 'move', player: game.localPlayer, ids, x: toMT(t.x), y: toMT(t.y) });
    }
  };
  const onMove = (ev: PointerEvent): void => {
    if (drag) {
      drag.x1 = ev.clientX;
      drag.y1 = ev.clientY;
      view.drawSelectionBox(Math.hypot(drag.x1 - drag.x0, drag.y1 - drag.y0) > 6 ? drag : null);
    }
    if (panning) {
      view.pan(-(ev.clientX - panning.x), -(ev.clientY - panning.y), game);
      panning = { x: ev.clientX, y: ev.clientY };
    }
  };
  const onUp = (ev: PointerEvent): void => {
    if (ev.button === 1) panning = null;
    if (ev.button !== 0 || !drag) return;
    const d = drag;
    drag = null;
    view.drawSelectionBox(null);
    const additive = ev.shiftKey;
    if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) <= 6) {
      const t = view.screenToTile(d.x1, d.y1);
      const hit = pickEntity(game, t.x, t.y, true);
      if (!additive) game.selected.clear();
      if (hit) {
        if (additive && game.selected.has(hit.id)) game.selected.delete(hit.id);
        else game.selected.add(hit.id);
      }
      return;
    }
    const a = view.screenToTile(Math.min(d.x0, d.x1), Math.min(d.y0, d.y1));
    const b = view.screenToTile(Math.max(d.x0, d.x1), Math.max(d.y0, d.y1));
    if (!additive) game.selected.clear();
    for (const e of game.world.entities.values()) {
      if (e.owner !== game.localPlayer) continue;
      const c = spriteCentre(e);
      if (c.x >= a.x && c.x <= b.x && c.y >= a.y && c.y <= b.y) game.selected.add(e.id);
    }
  };
  const onWheel = (ev: WheelEvent): void => {
    ev.preventDefault();
    view.zoomAt(ev.clientX, ev.clientY, ev.deltaY < 0 ? 1.12 : 1 / 1.12, game);
  };
  const onContext = (ev: Event): void => ev.preventDefault();

  const carriers = (): Entity[] => game.selectedEntities().filter((e) => UNITS[e.defId]?.isCarrier);
  const onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.repeat && ['p', 'u', 'x'].includes(ev.key.toLowerCase())) return;
    keys.add(ev.key.toLowerCase());
    const k = ev.key.toLowerCase();
    if (k === 'escape') game.selected.clear();
    if (k === 'p') for (const c of carriers()) game.issue({ type: 'plant', player: game.localPlayer, id: c.id });
    if (k === 'x') for (const c of carriers()) game.issue({ type: 'unplant', player: game.localPlayer, id: c.id });
    if (k === 'u') for (const c of carriers()) game.issue({ type: 'upgrade', player: game.localPlayer, id: c.id });
    if (k === 'b') {
      // jump to the local base carrier
      const base = [...game.world.entities.values()].find((e) => e.owner === game.localPlayer && UNITS[e.defId]?.isCarrier);
      if (base) view.centerOnTile(toTiles(base.x), toTiles(base.y), game);
    }
  };
  const onKeyUp = (ev: KeyboardEvent): void => void keys.delete(ev.key.toLowerCase());

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContext);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const update = (dtMs: number): void => {
    const speed = (900 * dtMs) / 1000;
    let dx = 0;
    let dy = 0;
    if (keys.has('a') || keys.has('arrowleft')) dx -= speed;
    if (keys.has('d') || keys.has('arrowright')) dx += speed;
    if (keys.has('w') || keys.has('arrowup')) dy -= speed;
    if (keys.has('s') || keys.has('arrowdown')) dy += speed;
    if (dx !== 0 || dy !== 0) view.pan(dx, dy, game);
  };

  const dispose = (): void => {
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('contextmenu', onContext);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
  return { update, dispose };
}
