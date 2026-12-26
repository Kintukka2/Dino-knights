// Quick selection buttons. Base and Army are always there; Box and Clear stand in for the mouse on touch screens.
import { attachTooltip } from '../kit/tooltip';
import { h } from '../kit/h';
import type { IconName } from '../kit/icons';
import { selectArmy, showChip } from './actions';
import type { Component, HudCtx } from './component';
import { kbd, setAttr, toggle } from './dom';
import { iconSpan } from './icons';
import { jumpToNextBase } from './hotkeys';

export function createTouchbar({ game, sfx }: HudCtx): Component {
  const mk = (icon: IconName, label: string, aria: string, run: () => void, key = ''): HTMLButtonElement => {
    const b = h('button', { type: 'button', class: 'hud-tbtn', 'aria-label': aria }, iconSpan(icon), h('span', null, label), key ? kbd(key) : null);
    if (key) {
      b.dataset.coach = label.toLowerCase();
      attachTooltip(b, { title: aria, hotkey: key });
    } else b.classList.add('is-touch');
    b.addEventListener('click', () => {
      sfx('click');
      run();
    });
    return b;
  };
  const base = mk('house', 'Base', 'Go to your next base', () => jumpToNextBase(game, (x, y) => game.camera?.centerOnTile(x, y)), 'H');
  const army = mk('people', 'Army', 'Select all your units', () => {
    if (selectArmy(game) === 0) game.toast?.('You have no units yet. Train some at a planted base.', 'info');
  }, '0');
  const box = mk('crosshair', 'Box', 'Draw a selection box', () => {
    game.boxSelect = !game.boxSelect;
    if (game.boxSelect) showChip(game, 'Drag across your units to select them.');
  });
  const clear = mk('close', 'Clear', 'Clear the selection', () => {
    game.setCommandMode('none');
    game.boxSelect = false;
    game.selected.clear();
  });
  const el = h('div', { class: 'hud-touch', role: 'group', 'aria-label': 'Quick selection' }, base, army, box, clear);
  return {
    el,
    update() {
      setAttr(box, 'aria-pressed', String(game.boxSelect));
      toggle(clear, 'is-off', game.selected.size === 0 && game.commandMode === 'none' && !game.boxSelect);
    },
  };
}
