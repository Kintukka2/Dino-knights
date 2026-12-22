// A mesh puppet: the flat sprite is a small grid whose vertices are displaced each frame so the unit
// appears to walk (legs shear in alternation), bob, lean into its movement, breathe, and lunge.
import { Mesh, MeshGeometry, Texture } from 'pixi.js';
import type { UnitDef } from '../data/defs';
import { smoothstep } from './noise';

export const COLS = 4;
export const ROWS = 8;
const VERTS = (COLS + 1) * (ROWS + 1);

export interface GaitParams {
  /** leg shear as a fraction of sprite width */
  stride: number;
  /** body bob as a fraction of sprite height */
  bob: number;
  /** forward lean of the top as a fraction of width at full speed */
  lean: number;
  /** foot lift as a fraction of height */
  lift: number;
  /** idle breathing amplitude (fraction of height) */
  breathe: number;
  /** rider sway (fraction of width) */
  sway: number;
  /** flying units float this far above their shadow (fraction of height) and flap */
  hover: number;
  /** where the leg zone starts (0 top .. 1 bottom) */
  legStart: number;
}

export function gaitFor(def: UnitDef): GaitParams {
  if (def.isCarrier) return { stride: 0.012, bob: 0.004, lean: 0.01, lift: 0.004, breathe: 0.008, sway: 0.004, hover: 0, legStart: 0.7 };
  if (def.layer === 'air') return { stride: 0.0, bob: 0.03, lean: 0.07, lift: 0, breathe: 0.025, sway: 0.03, hover: 0.1, legStart: 0.9 };
  if (def.layer === 'amphibious') return { stride: 0.035, bob: 0.02, lean: 0.045, lift: 0.012, breathe: 0.02, sway: 0.025, hover: 0, legStart: 0.62 };
  const light = def.hp < 300;
  return { stride: light ? 0.075 : 0.06, bob: light ? 0.028 : 0.018, lean: light ? 0.09 : 0.05, lift: 0.03, breathe: 0.018, sway: 0.03, hover: 0, legStart: 0.6 };
}

/** Walk cycle angular speed (rad/s) for a unit def. */
export function gaitFreq(def: UnitDef): number {
  const f = (def.speed / def.drawTiles) * 6;
  return Math.max(1.6, Math.min(16, f));
}

export interface Pose {
  phase: number;
  /** 0 idle .. 1 moving */
  move: number;
  t: number;
  p: GaitParams;
  W: number;
  H: number;
  /** anchor y (feet) as a fraction of H */
  ay: number;
  /** vertical scale about the feet (planting kneel, death collapse) */
  squash: number;
  /** attack lunge 0..1 (forward lean) */
  lunge: number;
  /** hit shake amplitude in px */
  flinch: number;
}

export function newPose(p: GaitParams, W: number, H: number, ay: number): Pose {
  return { phase: 0, move: 0, t: 0, p, W, H, ay, squash: 1, lunge: 0, flinch: 0 };
}

/** Displaced position of the grid vertex at (nx in -0.5..0.5, ny in 0..1). Pure, so it can be unit tested. */
export function deformVertex(nx: number, ny: number, s: Pose, out: { x: number; y: number }): void {
  const { p, W, H, ay } = s;
  let x = nx * W;
  let y = (ny - ay) * H;
  const lw = smoothstep(p.legStart, 1, ny);
  const m = s.move;
  // legs: a travelling shear so the two sides alternate
  if (m > 0 && p.stride > 0) {
    const a = s.phase + nx * 2.7;
    x += Math.sin(a) * p.stride * W * lw * m;
    y -= Math.max(0, Math.cos(a)) * p.lift * H * lw * m;
  }
  // body bob, strongest above the legs
  y -= Math.abs(Math.sin(s.phase)) * p.bob * H * m * (1 - lw * 0.8);
  // flying: gentle float whether moving or not
  if (p.hover > 0) {
    y -= p.hover * H * (0.7 + 0.3 * Math.sin(s.t * 2.2 + 1)) * (1 - 0.0);
    y -= Math.sin(s.phase * 1.6) * p.bob * H * 0.6 * m;
  }
  // lean into the direction of travel (+x; the mesh is mirrored by facing)
  x += (p.lean * W * m + s.lunge * W * 0.1) * (1 - ny) * (1 - ny + 0.4);
  // breathing: squash/stretch about the feet while idle
  const breath = Math.sin(s.t * 1.9) * p.breathe * (1 - m);
  y += (ny - ay) * H * breath * -1;
  // rider sway in the upper part
  const up = smoothstep(0.5, 0, ny);
  x += Math.sin(s.phase * 0.5 + 1.1 + s.t * 0.7 * (1 - m)) * p.sway * W * up * (0.35 + 0.65 * m);
  // planting kneel / collapse
  if (s.squash !== 1) {
    y *= s.squash; // the origin is the feet, so this squashes toward the ground
    x *= 1 + (1 - s.squash) * 0.35;
  }
  if (s.flinch > 0) x += Math.sin(s.t * 70 + ny * 3) * s.flinch;
  out.x = x;
  out.y = y;
}

const sil = new Map<Texture, Texture>();
/** A pure-white copy of a sprite's silhouette, for the hit flash. Falls back to the sprite itself. */
export function silhouetteFor(tex: Texture): Texture {
  const hit = sil.get(tex);
  if (hit) return hit;
  let out = tex;
  try {
    const res = tex.source.resource as CanvasImageSource | undefined;
    const w = tex.source.pixelWidth;
    const h = tex.source.pixelHeight;
    if (res && w > 0) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.drawImage(res, 0, 0, w, h);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      out = Texture.from(c);
    }
  } catch {
    out = tex;
  }
  sil.set(tex, out);
  return out;
}

export class Puppet {
  readonly geometry: MeshGeometry;
  readonly mesh: Mesh;
  readonly flash: Mesh;
  readonly pose: Pose;
  private pos: Float32Array;
  private tmp = { x: 0, y: 0 };
  private texW = 1;

  constructor(gait: GaitParams, ay: number) {
    const positions = new Float32Array(VERTS * 2);
    const uvs = new Float32Array(VERTS * 2);
    const indices = new Uint32Array(COLS * ROWS * 6);
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLS; c++) {
        const i = (r * (COLS + 1) + c) * 2;
        uvs[i] = c / COLS;
        uvs[i + 1] = r / ROWS;
      }
    }
    let k = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const a = r * (COLS + 1) + c;
        const b = a + 1;
        const d = a + COLS + 1;
        const e = d + 1;
        indices[k++] = a; indices[k++] = b; indices[k++] = d;
        indices[k++] = b; indices[k++] = e; indices[k++] = d;
      }
    }
    this.geometry = new MeshGeometry({ positions, uvs, indices });
    this.geometry.batchMode = 'no-batch';
    this.pos = this.geometry.positions;
    this.mesh = new Mesh({ geometry: this.geometry, texture: Texture.WHITE });
    this.flash = new Mesh({ geometry: this.geometry, texture: Texture.WHITE });
    this.flash.blendMode = 'add';
    this.flash.visible = false;
    this.pose = newPose(gait, 1, 1, ay);
  }

  setTexture(tex: Texture): void {
    this.mesh.texture = tex;
    this.flash.texture = silhouetteFor(tex);
    this.texW = tex.width;
  }

  /** Recompute the vertex grid for the current pose. `W`/`H` are the drawn size in px. */
  apply(W: number, H: number): void {
    const s = this.pose;
    s.W = W;
    s.H = H;
    const pos = this.pos;
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLS; c++) {
        deformVertex(c / COLS - 0.5, r / ROWS, s, this.tmp);
        const i = (r * (COLS + 1) + c) * 2;
        pos[i] = this.tmp.x;
        pos[i + 1] = this.tmp.y;
      }
    }
    this.geometry.getBuffer('aPosition').update();
  }

  destroy(): void {
    this.mesh.destroy();
    this.flash.destroy();
    this.geometry.destroy();
  }
}
