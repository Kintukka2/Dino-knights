import { h } from '../kit/h';
import type { HudServices } from './types';

export type Sfx = (name: string) => void;

/** Rate-limited audio hook so hover sweeps stay quiet. */
export function makeSfx(services: HudServices): Sfx {
  const last = new Map<string, number>();
  return (name) => {
    const gap = name === 'hover' || name === 'tick' ? 80 : 0;
    const t = performance.now();
    if (gap && t - (last.get(name) ?? 0) < gap) return;
    last.set(name, t);
    try {
      services.audio.ui(name);
    } catch {
      /* audio must never break the HUD */
    }
  };
}

export function setText(el: Node, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function setAttr(el: Element, name: string, value: string): void {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

export function toggle(el: Element, cls: string, on: boolean): void {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
}

export function setWidth(el: HTMLElement, frac: number): void {
  const v = `${(Math.max(0, Math.min(1, frac)) * 100).toFixed(1)}%`;
  if (el.style.width !== v) el.style.width = v;
}

export function img(url: string | null, cls: string, alt = ''): HTMLElement {
  if (!url) return h('span', { class: `${cls} is-missing`, 'aria-hidden': 'true' });
  return h('img', { class: cls, src: url, alt, draggable: 'false', loading: 'eager' });
}

/** A bar made of a track and a fill. Returns the root and a setter. */
export function bar(cls: string): { el: HTMLElement; fill: HTMLElement; set(frac: number): void } {
  const fill = h('span', { class: 'hud-bar__fill' });
  const el = h('span', { class: `hud-bar ${cls}`, 'aria-hidden': 'true' }, fill);
  return { el, fill, set: (f) => setWidth(fill, f) };
}

export const kbd = (text: string): HTMLElement => h('kbd', { class: 'hud-kbd' }, text);
export const num = (n: number): string => String(Math.floor(n));
