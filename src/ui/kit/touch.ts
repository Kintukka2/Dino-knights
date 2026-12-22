/** Tracks whether the player is using touch, and rewrites mouse and keyboard wording for them. */

let touch = false;

function set(v: boolean): void {
  touch = v;
  document.documentElement.dataset.touch = String(v);
}

if (typeof document !== 'undefined' && typeof matchMedia !== 'undefined') {
  set(matchMedia('(pointer: coarse)').matches);
  // Laptops with touch screens switch as the player does.
  window.addEventListener('pointerdown', (ev) => {
    const now = ev.pointerType !== 'mouse';
    if (now !== touch) set(now);
  }, true);
}

export const isTouch = (): boolean => touch;

/** Small screens get the compact HUD. Keep in step with the media query in hud.css. */
export const isCompact = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 900px), (max-height: 500px)').matches;

const SWAPS: readonly [RegExp, string][] = [
  [/ or the minimap/g, ''],
  [/press U to upgrade/g, 'tap Upgrade'],
  [/press P\b/g, 'tap Plant'],
  [/press A\b/g, 'tap Attack'],
  [/Press Y\b/g, 'Tap Rally'],
  [/ and click the map/g, ' and tap the map'],
  [/ Esc cancels\./g, ' Tap the button again to cancel.'],
  [/Shift-click [^.]*\.|Ctrl-click [^.]*\./g, ''],
  [/\b(?:Right|Left)-click\b/g, 'Tap'],
  [/\b(?:right|left)-click\b/g, 'tap'],
  [/\bClick\b/g, 'Tap'],
  [/\bclick\b/g, 'tap'],
];

export function toTouchCopy(text: string): string {
  return SWAPS.reduce((s, [from, to]) => s.replace(from, to), text).trim();
}

/** Player-facing copy, worded for the input in use. */
export const inputCopy = (text: string): string => (touch ? toTouchCopy(text) : text);
