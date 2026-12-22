// Resource nodes: a carcass-and-bones feed cache and an iron outcrop. They shrink as they deplete and glint.
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { ResourceNode } from '../sim/map';
import { TILE } from './terrainLayer';

interface NodeView {
  root: Container;
  body: Graphics;
  glints: Sprite[];
  node: ResourceNode;
  max: number;
  fade: number;
  phase: number;
}

function glintTexture(): Texture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,250,225,1)');
  grd.addColorStop(0.25, 'rgba(255,240,190,0.5)');
  grd.addColorStop(1, 'rgba(255,230,160,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  g.strokeStyle = 'rgba(255,255,240,0.95)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(16, 1);
  g.lineTo(16, 31);
  g.moveTo(1, 16);
  g.lineTo(31, 16);
  g.stroke();
  return Texture.from(c);
}

function drawFeed(g: Graphics): void {
  g.clear();
  g.ellipse(0, 6, 34, 16).fill({ color: 0x2a0e0a, alpha: 0.45 });
  g.ellipse(4, 3, 30, 14).fill({ color: 0x4a1a12, alpha: 0.5 });
  // flesh mound
  g.ellipse(-4, -3, 24, 14).fill(0x7a2e22);
  g.ellipse(-8, -6, 16, 9).fill(0x9c4332);
  g.ellipse(-12, -9, 8, 4).fill({ color: 0xd2705a, alpha: 0.8 });
  g.ellipse(10, 0, 9, 6).fill(0x6a2a20);
  // ribcage: upturned arcs
  for (let i = 0; i < 5; i++) {
    const x = -22 + i * 9;
    g.moveTo(x - 8, -2);
    g.arc(x, -2, 8, Math.PI, 0);
    g.stroke({ width: 3.2, color: 0xe7ddc2, cap: 'round' });
    g.moveTo(x - 7, -3);
    g.arc(x, -3, 7, Math.PI * 1.05, Math.PI * 1.5);
    g.stroke({ width: 1, color: 0xffffff, alpha: 0.5 });
  }
  g.moveTo(-30, -2).lineTo(18, -2).stroke({ width: 3, color: 0xcfc4a6, cap: 'round' });
  // loose bones
  g.moveTo(22, 8).lineTo(36, 4).stroke({ width: 3.6, color: 0xe3d8bb, cap: 'round' });
  g.circle(36, 3, 2.6).fill(0xe3d8bb);
  g.circle(21, 9, 2.6).fill(0xe3d8bb);
  // skull
  g.ellipse(26, -9, 8, 6.5).fill(0xe9e0c6);
  g.ellipse(34, -7, 5, 3.4).fill(0xd8cdb0);
  g.circle(25, -10, 1.8).fill(0x2a1c12);
  g.circle(29, -10, 1.6).fill(0x2a1c12);
  g.moveTo(30, -4).lineTo(37, -4).stroke({ width: 1, color: 0x6a5a40 });
}

function drawIron(g: Graphics): void {
  g.clear();
  g.ellipse(2, 8, 36, 12).fill({ color: 0x0a0c0a, alpha: 0.4 });
  // back shards (dark), front shards (lit), each with a bright left facet
  const shard = (cx: number, base: number, w: number, h: number, dark: number, mid: number, lit: number): void => {
    g.poly([cx - w, base, cx - w * 0.55, base - h * 0.62, cx - w * 0.1, base - h, cx + w * 0.5, base - h * 0.7, cx + w, base]).fill(dark);
    g.poly([cx - w, base, cx - w * 0.55, base - h * 0.62, cx - w * 0.1, base - h, cx + w * 0.08, base]).fill(mid);
    g.poly([cx - w * 0.55, base - h * 0.62, cx - w * 0.1, base - h, cx - w * 0.02, base - h * 0.55]).fill(lit);
  };
  shard(14, 6, 15, 34, 0x3b434d, 0x59636f, 0x8c98a6);
  shard(-14, 7, 17, 30, 0x424b56, 0x69747f, 0xa3afbd);
  shard(0, 10, 20, 42, 0x4a535e, 0x79848f, 0xb8c3cf);
  // rust streaks and ore flecks
  g.moveTo(-3, -4).lineTo(2, 8).stroke({ width: 2.2, color: 0x9a5a34, alpha: 0.75 });
  g.moveTo(8, -2).lineTo(12, 6).stroke({ width: 1.6, color: 0x7a4428, alpha: 0.7 });
  g.circle(-16, 6, 3).fill(0xb18a49);
  g.circle(-11, 8, 2).fill(0xc9a45c);
  g.circle(17, 7, 2.4).fill(0xb18a49);
}

export class NodeLayer {
  private views: NodeView[] = [];
  private glintTex: Texture | null = null;

  constructor(private sorted: Container) {}

  build(nodes: ResourceNode[]): void {
    this.clear();
    const glintTex = glintTexture();
    this.glintTex = glintTex;
    nodes.forEach((n, idx) => {
      const root = new Container();
      const body = new Graphics();
      if (n.kind === 'feed') drawFeed(body);
      else drawIron(body);
      root.addChild(body);
      const glints: Sprite[] = [];
      const gc = n.kind === 'iron' ? 3 : 0;
      for (let i = 0; i < gc; i++) {
        const s = new Sprite(glintTex);
        s.anchor.set(0.5);
        s.blendMode = 'add';
        s.position.set((i - 1) * 15 + ((idx * 7 + i * 5) % 7) - 3, -16 - i * 9 + (i === 1 ? -8 : 0));
        s.alpha = 0;
        root.addChild(s);
        glints.push(s);
      }
      const cx = (n.x + 0.5) * TILE;
      const cy = (n.y + 0.68) * TILE;
      root.position.set(cx, cy);
      root.zIndex = cy;
      this.sorted.addChild(root);
      this.views.push({ root, body, glints, node: n, max: Math.max(1, n.amount), fade: 1, phase: idx * 1.7 });
    });
  }

  update(timeMs: number, dtMs: number): void {
    const t = timeMs / 1000;
    for (const v of this.views) {
      const frac = Math.max(0, v.node.amount) / v.max;
      if (v.node.amount <= 0) {
        v.fade = Math.max(0, v.fade - dtMs / 900);
        v.root.visible = v.fade > 0;
        v.root.alpha = v.fade;
        v.root.scale.set(0.7 * (0.6 + 0.4 * v.fade));
        continue;
      }
      v.root.visible = true;
      v.root.alpha = 1;
      const k = 0.62 + 0.62 * Math.min(1, frac);
      v.root.scale.set(k);
      for (let i = 0; i < v.glints.length; i++) {
        const s = v.glints[i] as Sprite;
        const w = Math.sin(t * 0.7 + v.phase + i * 2.3);
        const a = w > 0.82 ? (w - 0.82) / 0.18 : 0;
        s.alpha = a;
        s.scale.set(0.3 + a * 0.55);
        s.rotation = t * 0.5 + i;
      }
    }
  }

  private clear(): void {
    for (const v of this.views) v.root.destroy({ children: true });
    this.views = [];
  }
}
