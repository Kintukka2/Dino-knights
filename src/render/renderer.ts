import { Application, Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import index from '../data/assetIndex.json';
import { BASE_TIERS, PLANT_TICKS, REALMS, UNITS, type Realm } from '../data/defs';
import type { Game } from '../game';
import { MT, toTiles } from '../sim/core';
import { CLIFF, WATER, hash2, tileIndex } from '../sim/map';
import type { Entity } from '../sim/world';

export const TILE = 64;
const ANCHOR_Y = 0.92; // sprites are bottom-aligned in their square; feet sit near the bottom

interface AssetIndex {
  units: Record<string, Record<string, string>>;
  tiers: Record<string, Record<string, string>>;
}
const assets = index as AssetIndex;

interface View {
  root: Container;
  sprite: Sprite;
  ring: Graphics;
  hp: Graphics;
  zone: Graphics | null;
  texKey: string;
}

const spriteUrl = (file: string): string => `${import.meta.env.BASE_URL}sprites/${file}`;

export class GameRenderer {
  readonly app = new Application();
  readonly world = new Container();
  private terrainLayer = new Container();
  private entityLayer = new Container();
  private overlay = new Graphics(); // screen-space (box select)
  private views = new Map<number, View>();
  private textures = new Map<string, Texture>();
  zoom = 0.75;

  async init(): Promise<void> {
    await this.app.init({ resizeTo: window, background: '#161d0f', antialias: true, resolution: window.devicePixelRatio || 1, autoDensity: true });
    document.body.appendChild(this.app.canvas);
    this.entityLayer.sortableChildren = true;
    this.world.addChild(this.terrainLayer, this.entityLayer);
    this.app.stage.addChild(this.world, this.overlay);
  }

  /** Load the sprites needed for the realms in play. */
  async loadAssets(realms: Realm[]): Promise<void> {
    const files = new Set<string>();
    for (const realm of realms) {
      for (const id of Object.keys(UNITS)) {
        const f = assets.units[id]?.[realm];
        if (f) files.add(f);
      }
      for (const f of Object.values(assets.tiers[realm] ?? {})) files.add(f);
    }
    await Promise.all(
      [...files].map(async (file) => {
        const tex = await Assets.load<Texture>(spriteUrl(file));
        tex.source.autoGenerateMipmaps = true;
        this.textures.set(file, tex);
      }),
    );
  }

  buildTerrain(game: Game): void {
    const { map } = game.world;
    this.terrainLayer.removeChildren().forEach((c) => c.destroy());
    const g = new Graphics();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = map.terrain[tileIndex(map, x, y)];
        const v = hash2(x, y, 77) % 16;
        let color: number;
        if (t === WATER) color = 0x2a5675 + v * 0x010201;
        else if (t === CLIFF) color = 0x5e5446 + v * 0x010101;
        else color = 0x38562a + v * 0x010200;
        g.rect(x * TILE, y * TILE, TILE, TILE).fill(color);
      }
    }
    this.terrainLayer.addChild(g);
    // Resource nodes are drawn into their own graphics so they can shrink as they deplete.
    const nodes = new Graphics();
    nodes.label = 'nodes';
    this.terrainLayer.addChild(nodes);
  }

  private drawNodes(game: Game): void {
    const g = this.terrainLayer.getChildByLabel('nodes') as Graphics | null;
    if (!g) return;
    g.clear();
    for (const n of game.world.map.nodes) {
      if (n.amount <= 0) continue;
      const cx = (n.x + 0.5) * TILE;
      const cy = (n.y + 0.5) * TILE;
      const k = 0.45 + 0.55 * Math.min(1, n.amount / 2500);
      if (n.kind === 'feed') {
        g.ellipse(cx, cy + 4, 20 * k, 13 * k).fill(0x7a3a2a);
        g.ellipse(cx - 6 * k, cy, 11 * k, 8 * k).fill(0xa8523a);
        g.circle(cx + 8 * k, cy - 4 * k, 5 * k).fill(0xe0cfa0);
      } else {
        g.poly([cx - 20 * k, cy + 10 * k, cx - 8 * k, cy - 14 * k, cx + 6 * k, cy - 4 * k, cx + 20 * k, cy + 10 * k]).fill(0x7d8794);
        g.poly([cx - 4 * k, cy + 10 * k, cx + 6 * k, cy - 18 * k, cx + 16 * k, cy + 10 * k]).fill(0xaab4c0);
        g.circle(cx - 12 * k, cy + 6 * k, 3 * k).fill(0xb18a49);
      }
    }
  }

  private textureFor(e: Entity, realm: Realm): { key: string; tex: Texture } | null {
    const def = UNITS[e.defId];
    if (!def) return null;
    const file = def.isCarrier ? assets.tiers[realm]?.[String(e.tier)] : assets.units[e.defId]?.[realm];
    if (!file) return null;
    const tex = this.textures.get(file);
    return tex ? { key: file, tex } : null;
  }

  private makeView(e: Entity): View {
    const root = new Container();
    const ring = new Graphics();
    const sprite = new Sprite();
    sprite.anchor.set(0.5, ANCHOR_Y);
    const hp = new Graphics();
    root.addChild(ring, sprite, hp);
    this.entityLayer.addChild(root);
    const def = UNITS[e.defId];
    let zone: Graphics | null = null;
    if (def?.isCarrier) {
      zone = new Graphics();
      this.entityLayer.addChild(zone);
      zone.zIndex = -1;
    }
    return { root, sprite, ring, hp, zone, texKey: '' };
  }

  /** Per-frame: sync views to simulation state, interpolating between ticks. */
  render(game: Game, timeMs: number): void {
    const w = game.world;
    const realms = w.players.map((p) => p.realm);
    this.drawNodes(game);
    const live = new Set<number>();
    for (const e of w.entities.values()) {
      live.add(e.id);
      const def = UNITS[e.defId];
      if (!def) continue;
      let v = this.views.get(e.id);
      if (!v) {
        v = this.makeView(e);
        this.views.set(e.id, v);
      }
      const realm = realms[e.owner] as Realm;
      const t = this.textureFor(e, realm);
      if (t && v.texKey !== t.key) {
        v.sprite.texture = t.tex;
        v.texKey = t.key;
      }
      const a = game.alpha;
      const x = toTiles(e.px + (e.x - e.px) * a) * TILE;
      const y = toTiles(e.py + (e.y - e.py) * a) * TILE;
      v.root.position.set(x, y);
      v.root.zIndex = y;

      const drawPx = def.drawTiles * TILE;
      const base = t ? drawPx / t.tex.width : 1;
      // "Kneel" while planting; slightly lowered once planted; bob while moving.
      let squash = 1;
      if (e.state === 'planting') squash = 1 - 0.08 * (1 - e.timer / PLANT_TICKS);
      else if (e.state === 'planted') squash = 0.92;
      else if (e.state === 'unplanting') squash = 0.92 + 0.08 * (1 - e.timer / PLANT_TICKS);
      const bob = e.state === 'moving' ? Math.sin(timeMs * 0.014 + e.id) * 2 : 0;
      v.sprite.scale.set(base * e.facing, base * squash);
      v.sprite.y = bob;

      // Owner-coloured selection/ownership ring under the feet.
      const selected = e.owner === game.localPlayer && game.selected.has(e.id);
      v.ring.clear();
      const rx = drawPx * 0.3;
      const ry = rx * 0.45;
      const ownerColor = REALMS[realm].color;
      if (selected) v.ring.ellipse(0, 0, rx, ry).stroke({ width: 3, color: 0xffffff, alpha: 0.95 });
      else v.ring.ellipse(0, 0, rx * 0.8, ry * 0.8).stroke({ width: 2, color: ownerColor, alpha: 0.55 });

      v.hp.clear();
      if (selected || e.hp < e.maxHp) {
        const bw = Math.max(34, drawPx * 0.4);
        const by = -drawPx * 0.95;
        v.hp.rect(-bw / 2, by, bw, 5).fill({ color: 0x000000, alpha: 0.7 });
        const frac = e.hp / e.maxHp;
        v.hp.rect(-bw / 2, by, bw * frac, 5).fill(frac > 0.5 ? 0x6bbf4a : frac > 0.25 ? 0xd2a63a : 0xc4452f);
      }

      if (v.zone) {
        v.zone.clear();
        v.zone.position.set(x, y);
        v.zone.zIndex = -1;
        if (e.state === 'planted') {
          const tier = BASE_TIERS[e.tier - 1];
          if (tier && (selected || e.owner === game.localPlayer)) {
            v.zone.circle(0, 0, tier.buildRadius * TILE).fill({ color: ownerColor, alpha: selected ? 0.1 : 0.04 })
              .stroke({ width: 2, color: ownerColor, alpha: selected ? 0.55 : 0.2 });
          }
        }
      }
    }
    for (const [id, v] of this.views) {
      if (live.has(id)) continue;
      v.root.destroy({ children: true });
      v.zone?.destroy();
      this.views.delete(id);
    }
  }

  // ---- camera ---------------------------------------------------------------------------

  applyCamera(): void {
    this.world.scale.set(this.zoom);
  }

  screenToTile(sx: number, sy: number): { x: number; y: number } {
    return {
      x: (sx - this.world.x) / this.zoom / TILE,
      y: (sy - this.world.y) / this.zoom / TILE,
    };
  }

  centerOnTile(tx: number, ty: number, game: Game): void {
    this.applyCamera();
    this.world.position.set(this.app.screen.width / 2 - tx * TILE * this.zoom, this.app.screen.height / 2 - ty * TILE * this.zoom);
    this.clampCamera(game);
  }

  pan(dxPx: number, dyPx: number, game: Game): void {
    this.world.x -= dxPx;
    this.world.y -= dyPx;
    this.clampCamera(game);
  }

  zoomAt(sx: number, sy: number, factor: number, game: Game): void {
    const before = this.screenToTile(sx, sy);
    this.zoom = Math.max(0.35, Math.min(1.6, this.zoom * factor));
    this.applyCamera();
    this.world.x = sx - before.x * TILE * this.zoom;
    this.world.y = sy - before.y * TILE * this.zoom;
    this.clampCamera(game);
  }

  private clampCamera(game: Game): void {
    const { width, height } = game.world.map;
    const ww = width * TILE * this.zoom;
    const wh = height * TILE * this.zoom;
    const sw = this.app.screen.width;
    const sh = this.app.screen.height;
    const margin = 48;
    this.world.x = ww < sw ? (sw - ww) / 2 : Math.min(margin, Math.max(sw - ww - margin, this.world.x));
    this.world.y = wh < sh ? (sh - wh) / 2 : Math.min(margin, Math.max(sh - wh - margin, this.world.y));
  }

  drawSelectionBox(box: { x0: number; y0: number; x1: number; y1: number } | null): void {
    this.overlay.clear();
    if (!box) return;
    const x = Math.min(box.x0, box.x1);
    const y = Math.min(box.y0, box.y1);
    this.overlay.rect(x, y, Math.abs(box.x1 - box.x0), Math.abs(box.y1 - box.y0)).fill({ color: 0xe8d7af, alpha: 0.1 })
      .stroke({ width: 1, color: 0xe8d7af, alpha: 0.9 });
  }

  /** Tile-space centre-of-mass hit test used by input picking. */
  static hitRadiusTiles(drawTiles: number): number {
    return drawTiles * 0.42;
  }
}

export { MT };
