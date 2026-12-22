import type { Realm } from '../../data/defs';
import { h } from '../kit/h';
import { settings } from '../kit/settings';
import type { ShellServices } from './types';

export type BackdropMode = 'title' | 'menu' | 'none';

export interface Backdrop {
  el: HTMLElement;
  setMode(mode: BackdropMode): void;
  setRealm(realm: Realm): void;
}

interface Ember {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  life: number;
}

/** Painted backdrop (key art, else realm portrait, else gradient) with a slow Ken Burns and drifting embers. */
export function createBackdrop(services: ShellServices): Backdrop {
  const keyart = services.artFor('keyart');
  const art = h('img', { class: 'dk-backdrop__art', alt: '', draggable: 'false' });
  const canvas = h('canvas', { class: 'dk-embers', 'aria-hidden': 'true' });
  const el = h(
    'div',
    { class: `dk-backdrop ${keyart ? 'is-keyart' : 'is-portrait'}`, 'data-mode': 'none', 'aria-hidden': 'true' },
    h('div', { class: 'dk-backdrop__sky' }),
    h('div', { class: 'dk-backdrop__artwrap' }, art),
    h('div', { class: 'dk-backdrop__wash' }),
    canvas,
  );

  let realm: Realm = 'crown';
  let mode: BackdropMode = 'none';
  const setArt = () => {
    const src = keyart ?? services.portraitFor('tyrant_rider', realm);
    if (!src) {
      el.classList.add('is-gradient');
      return;
    }
    el.classList.remove('is-gradient');
    if (art.getAttribute('src') !== src) {
      art.classList.add('is-swapping');
      window.setTimeout(() => {
        art.src = src;
        art.classList.remove('is-swapping');
      }, 160);
    }
  };

  // Embers
  const ctx = canvas.getContext('2d');
  const embers: Ember[] = [];
  let raf = 0;
  let last = 0;
  let w = 0;
  let hgt = 0;
  const spawn = (initial: boolean): Ember => ({
    x: Math.random() * w,
    y: initial ? Math.random() * hgt : hgt + 10,
    r: 0.8 + Math.random() * 2,
    vy: 14 + Math.random() * 26,
    vx: -6 + Math.random() * 14,
    phase: Math.random() * 6.28,
    life: 0.4 + Math.random() * 0.6,
  });
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = el.clientWidth || 1280;
    hgt = el.clientHeight || 800;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const reduced = () => settings.get().reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    if (!ctx) return;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    ctx.clearRect(0, 0, w, hgt);
    const colour = getComputedStyle(el).getPropertyValue('--ember').trim() || '#d9b46a';
    ctx.fillStyle = colour;
    for (const e of embers) {
      e.y -= e.vy * dt;
      e.x += (e.vx + Math.sin(t / 900 + e.phase) * 10) * dt;
      if (e.y < -10) Object.assign(e, spawn(false));
      const fade = Math.min(1, e.y / (hgt * 0.5));
      ctx.globalAlpha = Math.max(0, fade) * e.life * (0.55 + 0.45 * Math.sin(t / 300 + e.phase));
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  const sync = () => {
    const run = mode === 'title' && !reduced();
    if (run && !raf) {
      resize();
      if (!embers.length) for (let i = 0; i < 46; i++) embers.push(spawn(true));
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      ctx?.clearRect(0, 0, w, hgt);
    }
  };
  window.addEventListener('resize', () => raf && resize());
  settings.subscribe((_s, changed) => changed.includes('reducedMotion') && sync());

  setArt();
  return {
    el,
    setMode(m) {
      mode = m;
      el.dataset.mode = m;
      sync();
    },
    setRealm(r) {
      if (r === realm) return;
      realm = r;
      setArt();
    },
  };
}
