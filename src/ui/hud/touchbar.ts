// Buttons that stand in for the keyboard and mouse shortcuts a touch screen lacks. Hidden unless touch is in use.
import { UNITS } from '../../data/defs';
import type { Game } from '../../game';
import { h } from '../kit/h';
import type { IconName } from '../kit/icons';
import { showChip } from './actions';
import type { Component, HudCtx } from './component';
import { setAttr, toggle } from './dom';
import { iconSpan } from './icons';
import { jumpToNextBase } from './hotkeys';

/** Every unit that can fight or act; bases and base carriers stay where they are. */
export function selectArmy(game: Game): number {
  const army = [...game.world.entities.values()].filter((e) => e.owner === game.localPlayer && !UNITS[e.defId]?.isCarrier);
  if (army.length === 0) return 0;
  game.selected.clear();
  for (const e of army) game.selected.add(e.id);
  return army.length;
}

export function createTouchbar({ game, sfx }: HudCtx): Component {
  const mk = (icon: IconName, label: string, aria: string, run: () => void): HTMLButtonElement => {
    const b = h('button', { type: 'button', class: 'hud-tbtn', 'aria-label': aria }, iconSpan(icon), h('span', null, label));
    b.addEventListener('click', () => {
      sfx('click');
      run();
    });
    return b;
  };
  const base = mk('house', 'Base', 'Go to your next base', () => jumpToNextBase(game, (x, y) => game.camera?.centerOnTile(x, y)));
  const army = mk('people', 'Army', 'Select all your units', () => {
    if (selectArmy(game) === 0) game.toast?.('You have no units yet. Train some at a planted base.', 'info');
  });
  const box = mk('crosshair', 'Box', 'Draw a selection box', () => {
    game.boxSelect = !game.boxSelect;
    if (game.boxSelect) showChip(game, 'Drag across your units to select them.');
  });
  const clear = mk('close', 'Clear', 'Clear the selection', () => {
    game.setCommandMode('none');
    game.boxSelect = false;
    game.selected.clear();
  });
  const el = h('div', { class: 'hud-touch', role: 'group', 'aria-label': 'Touch controls' }, base, army, box, clear);
  return {
    el,
    update() {
      setAttr(box, 'aria-pressed', String(game.boxSelect));
      toggle(clear, 'is-off', game.selected.size === 0 && game.commandMode === 'none' && !game.boxSelect);
    },
  };
}
