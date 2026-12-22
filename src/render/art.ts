// Optional painted art from src/data/artIndex.json. Everything here fails soft: no entry, no problem.
import { Assets, Texture } from 'pixi.js';
import { artIndex, artUrl } from '../data/artIndex';
import { artDetailFrom, type ArtDetails } from './terrain';

export interface LoadedArt {
  details: ArtDetails;
  /** painted decor textures by kind ('tree_pine', 'bush', ...), several variants allowed */
  decor: Record<string, Texture[]>;
}

export const emptyArt = (): LoadedArt => ({ details: {}, decor: {} });

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

const DETAIL_SIZE = 512;
const DECOR_KEYS = ['tree_pine', 'tree_oak', 'bush', 'rock', 'reeds'];

export async function loadArt(enabled = true): Promise<LoadedArt> {
  const art = emptyArt();
  if (!enabled) return art;
  for (const key of ['grass', 'dirt', 'rock', 'water'] as const) {
    const url = artUrl('terrain', key);
    if (!url) continue;
    const img = await loadImage(url);
    if (!img) continue;
    const c = document.createElement('canvas');
    c.width = DETAIL_SIZE;
    c.height = DETAIL_SIZE;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) continue;
    g.drawImage(img, 0, 0, DETAIL_SIZE, DETAIL_SIZE);
    art.details[key] = artDetailFrom(g.getImageData(0, 0, DETAIL_SIZE, DETAIL_SIZE).data, DETAIL_SIZE);
  }
  for (const name of DECOR_KEYS) {
    const keys = Object.keys(artIndex.decor).filter((k) => k === name || k.startsWith(`${name}_`) || /^.+_\d+$/.test(k) && k.replace(/_\d+$/, '') === name);
    for (const k of keys) {
      const url = artUrl('decor', k);
      if (!url) continue;
      try {
        const tex = await Assets.load<Texture>(url);
        (art.decor[name] ??= []).push(tex);
      } catch {
        /* missing file: fall back to procedural */
      }
    }
  }
  return art;
}
