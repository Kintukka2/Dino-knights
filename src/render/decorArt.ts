// Procedural decoration sprites baked once into canvases (used when no painted decor art exists).
import { Rng } from '../sim/core';
import type { DecorKind } from './scatter';

/** Bake resolution multiplier: sprites are drawn at 1 world px = BAKE canvas px and scaled back down. */
export const BAKE = 1.5;

export interface Baked {
  canvas: HTMLCanvasElement;
  /** anchor in 0..1 (base of the trunk / object) */
  ax: number;
  ay: number;
  /** logical (world px) size */
  w: number;
  h: number;
}

function make(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * BAKE);
  c.height = Math.ceil(h * BAKE);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.scale(BAKE, BAKE);
  return { c, g };
}

function shadow(g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, a = 0.3): void {
  g.save();
  g.translate(cx + rx * 0.18, cy);
  g.scale(1, ry / rx);
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  grd.addColorStop(0, `rgba(10,14,6,${a})`);
  grd.addColorStop(0.7, `rgba(10,14,6,${a * 0.7})`);
  grd.addColorStop(1, 'rgba(10,14,6,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, rx, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, r: number, lit: string, mid: string, dark: string): void {
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grd.addColorStop(0, lit);
  grd.addColorStop(0.55, mid);
  grd.addColorStop(1, dark);
  g.fillStyle = grd;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function trunk(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const grd = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  grd.addColorStop(0, '#6b4a2c');
  grd.addColorStop(0.5, '#4a3320');
  grd.addColorStop(1, '#2c1d12');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(x - w * 0.6, y);
  g.lineTo(x - w * 0.35, y - h);
  g.lineTo(x + w * 0.35, y - h);
  g.lineTo(x + w * 0.6, y);
  g.closePath();
  g.fill();
}

function pine(v: number): Baked {
  const rng = new Rng(1000 + v);
  const w = 96;
  const h = 156;
  const { c, g } = make(w, h);
  shadow(g, w / 2, h - 8, 34, 10);
  trunk(g, w / 2, h - 10, 9, 28);
  const tiers = 4 + (v & 1);
  const greens: [string, string, string][] = [
    ['#6aa04a', '#3f7438', '#1f4a2b'],
    ['#5f9a58', '#35704a', '#1a463a'],
    ['#7aa84a', '#477a35', '#26502a'],
    ['#58944a', '#2f6a40', '#183f32'],
  ];
  const [lit, mid, dark] = greens[v % 4] as [string, string, string];
  for (let i = 0; i < tiers; i++) {
    const by = h - 26 - i * (92 / tiers);
    const half = 38 - i * (30 / tiers);
    const th = 46 - i * 3;
    const grd = g.createLinearGradient(w / 2 - half, 0, w / 2 + half, 0);
    grd.addColorStop(0, lit);
    grd.addColorStop(0.45, mid);
    grd.addColorStop(1, dark);
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(w / 2, by - th);
    const n = 6;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const x = w / 2 + half - t * half * 2;
      const wob = (rng.next() - 0.5) * 3.5;
      // scalloped lower edge
      g.quadraticCurveTo(w / 2 + half * (1 - t * 2 + 0.17) + wob, by + (k % 2 === 0 ? 5 : -2), x, by + (k % 2 === 0 ? 2 : 6));
    }
    g.lineTo(w / 2 - half, by + 2);
    g.closePath();
    g.fill();
    // lit needles on the left edge
    g.strokeStyle = 'rgba(190,225,140,0.28)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(w / 2 - 1, by - th + 3);
    g.lineTo(w / 2 - half + 4, by);
    g.stroke();
  }
  return { canvas: c, ax: 0.5, ay: (h - 10) / h, w, h };
}

function oak(v: number): Baked {
  const rng = new Rng(2000 + v);
  const w = 124;
  const h = 132;
  const { c, g } = make(w, h);
  shadow(g, w / 2, h - 8, 44, 13);
  trunk(g, w / 2, h - 10, 12, 44);
  const palettes: [string, string, string][] = [
    ['#8cb55a', '#4f8a3c', '#244d2a'],
    ['#9ab85a', '#5a8c3a', '#2a5028'],
    ['#78ab5c', '#3f7a42', '#1f4a30'],
    ['#b5b862', '#74903c', '#3c5a28'],
  ];
  const [lit, mid, dark] = palettes[v % 4] as [string, string, string];
  const cx = w / 2;
  const cy = 58;
  const lumps: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng.next();
    const d = 14 + rng.next() * 16;
    lumps.push([cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d * 0.8, 19 + rng.next() * 8]);
  }
  lumps.sort((a, b) => a[1] - b[1]);
  blob(g, cx, cy + 6, 38, mid, dark, dark);
  for (const [x, y, r] of lumps) blob(g, x, y, r, lit, mid, dark);
  for (let i = 0; i < 7; i++) blob(g, cx - 12 + rng.next() * 18, cy - 24 + rng.next() * 18, 8 + rng.next() * 6, '#d7e48a', lit, mid);
  return { canvas: c, ax: 0.5, ay: (h - 10) / h, w, h };
}

function bush(v: number): Baked {
  const rng = new Rng(3000 + v);
  const w = 64;
  const h = 48;
  const { c, g } = make(w, h);
  shadow(g, w / 2, h - 7, 24, 7);
  const [lit, mid, dark] = (['#86b058', '#4e8238', '#244a2a'] as const);
  for (let i = 0; i < 5; i++) blob(g, 16 + i * 8 + rng.next() * 4, 30 - Math.abs(i - 2) * 3 + rng.next() * 4, 11 + rng.next() * 3, lit, mid, dark);
  const berry = ['#c44a3a', '#e0b84a', '#8a4a9a', '#e8e0d0'][v % 4] as string;
  if (v !== 3 || true) {
    g.fillStyle = berry;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(14 + rng.next() * 36, 20 + rng.next() * 14, 1.7, 0, Math.PI * 2);
      g.fill();
    }
  }
  return { canvas: c, ax: 0.5, ay: (h - 7) / h, w, h };
}

function rock(v: number): Baked {
  const rng = new Rng(4000 + v);
  const w = 72;
  const h = 56;
  const { c, g } = make(w, h);
  shadow(g, w / 2, h - 8, 28, 8, 0.34);
  const pts: [number, number][] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([w / 2 + Math.cos(a) * (24 + rng.next() * 8), h - 22 + Math.sin(a) * (14 + rng.next() * 5) * 1.1]);
  }
  const cxp = w / 2;
  const cyp = h - 26;
  const cols = ['#a39a88', '#7a7164', '#4e473f'];
  for (let i = 0; i < n; i++) {
    const p = pts[i] as [number, number];
    const q = pts[(i + 1) % n] as [number, number];
    const mid = (Math.atan2((p[1] + q[1]) / 2 - cyp, (p[0] + q[0]) / 2 - cxp) + Math.PI * 2) % (Math.PI * 2);
    // light from upper left: faces pointing up-left are bright
    const light = Math.cos(mid - Math.PI * 1.25) * 0.5 + 0.5;
    g.fillStyle = light > 0.66 ? (cols[0] as string) : light > 0.33 ? (cols[1] as string) : (cols[2] as string);
    g.beginPath();
    g.moveTo(cxp, cyp - 6);
    g.lineTo(p[0], p[1]);
    g.lineTo(q[0], q[1]);
    g.closePath();
    g.fill();
  }
  g.fillStyle = 'rgba(96,130,60,0.55)';
  g.beginPath();
  g.ellipse(cxp - 8, cyp - 10, 9, 4, -0.4, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 1;
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1])));
  g.closePath();
  g.stroke();
  return { canvas: c, ax: 0.5, ay: (h - 12) / h, w, h };
}

function reeds(v: number): Baked {
  const rng = new Rng(5000 + v);
  const w = 52;
  const h = 70;
  const { c, g } = make(w, h);
  shadow(g, w / 2, h - 6, 18, 5, 0.22);
  for (let i = 0; i < 9; i++) {
    const x0 = 12 + rng.next() * 28;
    const hh = 34 + rng.next() * 28;
    const lean = (rng.next() - 0.5) * 16;
    g.strokeStyle = i % 3 === 0 ? '#9aa85a' : '#6f8e46';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x0, h - 8);
    g.quadraticCurveTo(x0 + lean * 0.3, h - 8 - hh * 0.6, x0 + lean, h - 8 - hh);
    g.stroke();
    if (i % 4 === 1) {
      g.fillStyle = '#5a3a22';
      g.beginPath();
      g.ellipse(x0 + lean, h - 8 - hh + 2, 2.2, 6, lean * 0.02, 0, Math.PI * 2);
      g.fill();
    }
  }
  return { canvas: c, ax: 0.5, ay: (h - 8) / h, w, h };
}

function flowers(v: number): Baked {
  const rng = new Rng(6000 + v);
  const w = 56;
  const h = 26;
  const { c, g } = make(w, h);
  const cols = [['#f2ecd8', '#e8c84a'], ['#d96a5a', '#f2ecd8'], ['#9a7ac8', '#e8c84a'], ['#e8b84a', '#f0e8c8']][v % 4] as string[];
  for (let i = 0; i < 12; i++) {
    const x = 6 + rng.next() * (w - 12);
    const y = 6 + rng.next() * (h - 10);
    g.strokeStyle = 'rgba(40,80,30,0.8)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y + 6);
    g.lineTo(x, y);
    g.stroke();
    g.fillStyle = cols[i % 2] as string;
    g.beginPath();
    g.arc(x, y, 2 + rng.next() * 1.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,240,160,0.9)';
    g.beginPath();
    g.arc(x, y, 0.8, 0, Math.PI * 2);
    g.fill();
  }
  return { canvas: c, ax: 0.5, ay: 0.7, w, h };
}

function tuft(v: number): Baked {
  const rng = new Rng(7000 + v);
  const w = 36;
  const h = 26;
  const { c, g } = make(w, h);
  for (let i = 0; i < 9; i++) {
    const x = 18 + (rng.next() - 0.5) * 12;
    const lean = (rng.next() - 0.5) * 14;
    g.strokeStyle = ['#7aa04a', '#5a8a3a', '#9ab45a'][i % 3] as string;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x, h - 4);
    g.quadraticCurveTo(x + lean * 0.2, h - 12, x + lean, h - 8 - rng.next() * 12);
    g.stroke();
  }
  return { canvas: c, ax: 0.5, ay: (h - 4) / h, w, h };
}

const makers: Record<DecorKind, (v: number) => Baked> = { pine, oak, bush, rock, reeds, flowers, tuft };

export function bakeDecor(): Record<DecorKind, Baked[]> {
  const out = {} as Record<DecorKind, Baked[]>;
  for (const k of Object.keys(makers) as DecorKind[]) out[k] = [0, 1, 2, 3].map((v) => makers[k](v));
  return out;
}
