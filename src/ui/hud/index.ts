// In-game HUD. mountHud() renders into the full-screen root and returns update/dispose.
import type { Game } from '../../game';
import { h } from '../kit/h';
import { createAlerts } from './alerts';
import { createBanner } from './banner';
import { createCommandCard } from './commandcard';
import type { Component, HudCtx } from './component';
import { makeSfx } from './dom';
import { createMinimap } from './minimap';
import { createObjectives } from './objectives';
import { createSelection } from './selection';
import { createTopbar } from './topbar';
import { createTouchbar } from './touchbar';
import type { Hud, HudServices } from './types';
import './hud.css';

export type { Hud, HudServices } from './types';
export { createHotkeys, HOTKEY_TABLE, type HotkeyCtx, type HotkeyRow, type Hotkeys } from './hotkeys';

export function mountHud(root: HTMLElement, game: Game, services: HudServices): Hud {
  const ctx: HudCtx = { game, services, sfx: makeSfx(services) };
  const wrap = h('div', { class: 'dk-shell hud', 'data-realm': game.localRealm });

  const { top, ctl } = createTopbar(ctx);
  const minimap = createMinimap(ctx);
  const selection = createSelection(ctx);
  const card = createCommandCard(ctx);
  const touchbar = createTouchbar(ctx);
  const objectives = createObjectives(ctx);
  const alerts = createAlerts(ctx);
  const banner = createBanner(ctx);

  const parts: Component[] = [top, ctl, objectives, banner, alerts, minimap, selection, card, touchbar];
  const bottom = h('div', { class: 'hud-bottom' }, touchbar.el, minimap.el, selection.el, card.el);
  wrap.append(top.el, ctl.el, objectives.el, banner.el, alerts.el, bottom);
  root.appendChild(wrap);

  return {
    update(timeMs) {
      for (const p of parts) p.update(timeMs);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      wrap.remove();
    },
  };
}
