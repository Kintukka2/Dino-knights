// Typed loader over the generated artIndex.json (painted textures from the art pipeline).
// The index may be empty or partial; every consumer must have a procedural fallback.
import raw from './artIndex.json';

export type ArtGroup = 'terrain' | 'decor' | 'ui';
export type ArtEntry = string | { path: string; [k: string]: unknown };

export interface ArtIndex {
  terrain: Record<string, ArtEntry>;
  decor: Record<string, ArtEntry>;
  ui: Record<string, ArtEntry>;
}

const src = raw as Partial<Record<ArtGroup, Record<string, ArtEntry>>>;

export const artIndex: ArtIndex = {
  terrain: src.terrain ?? {},
  decor: src.decor ?? {},
  ui: src.ui ?? {},
};

const base = (): string => {
  const b = import.meta.env?.BASE_URL ?? './';
  return b.endsWith('/') ? b : `${b}/`;
};

/** Relative URL for an art entry, or null when the index has no such entry. */
export function artUrl(group: ArtGroup, name: string): string | null {
  const e = artIndex[group][name];
  if (!e) return null;
  const path = typeof e === 'string' ? e : e.path;
  if (!path) return null;
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  return `${base()}${path.replace(/^\.?\//, '')}`;
}

export function hasArt(group: ArtGroup, name: string): boolean {
  return artUrl(group, name) !== null;
}
