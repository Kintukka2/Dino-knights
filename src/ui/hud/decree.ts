// The decree choice: three cards, clock stopped. Appears once per new base tier.
import { DECREES, type DecreeId } from '../../data/decrees';
import { h } from '../kit/h';
import type { Component, HudCtx } from './component';
import { kbd } from './dom';
import { hudIcon, type HudIconName } from './icons';
import { tierName } from './logic';
import type { IconName } from '../kit/icons';

const ICON: Record<DecreeId, HudIconName | IconName> = {
  sharp: 'sword', hides: 'shield', swift: 'speed', harvest: 'feed', muster: 'hourglass', thrift: 'coins',
  walls: 'bricks', mending: 'heart', warcry: 'roar', spoils: 'skull', windfall: 'iron', levy: 'people',
};
/** Ignore keys for a moment so a player mid-fight does not choose by accident. */
const GUARD_MS = 450;

export interface DecreeComponent extends Component {
  readonly open: boolean;
}

export function createDecree({ game, sfx }: HudCtx): DecreeComponent {
  const title = h('h2', { class: 'hud-decree__title' }, 'Choose a decree');
  const sub = h('p', { class: 'hud-decree__sub' });
  const cards = h('div', { class: 'hud-decree__cards' });
  const el = h('div', { class: 'hud-decree', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Choose a decree', hidden: true }, h('div', { class: 'hud-decree__box' }, title, sub, cards));
  let open = false;
  let answered = 1;
  let shownAt = 0;
  let wasPaused = false;

  const choose = (id: DecreeId): void => {
    if (!open || performance.now() - shownAt < GUARD_MS) return;
    open = false;
    el.hidden = true;
    answered = game.world.players[game.localPlayer]?.decreeTier ?? answered;
    sfx('confirm');
    game.issue({ type: 'decree', player: game.localPlayer, id });
    game.paused = wasPaused;
  };
  const onKey = (ev: KeyboardEvent): void => {
    if (!open) return;
    const n = Number(ev.key);
    const id = game.world.players[game.localPlayer]?.offer?.[n - 1];
    if (id) {
      ev.preventDefault();
      ev.stopPropagation();
      choose(id);
    } else if (ev.key === 'Escape') ev.preventDefault();
  };
  window.addEventListener('keydown', onKey, true);

  return {
    el,
    get open() {
      return open;
    },
    update() {
      const p = game.world.players[game.localPlayer];
      if (open || game.isReplay || game.world.over || !p?.offer || p.decreeTier <= answered) return;
      open = true;
      shownAt = performance.now();
      wasPaused = game.paused;
      game.paused = true;
      game.setCommandMode('none');
      sub.textContent = `Your first ${tierName(p.decreeTier)} earns one of these. It lasts the whole battle, and the clock waits for you.`;
      cards.replaceChildren(
        ...p.offer.map((id, i) => {
          const d = DECREES[id];
          const b = h('button', { type: 'button', class: 'hud-decree__card', 'data-decree': id }, h('span', { class: 'hud-decree__ic', html: hudIcon(ICON[id]) }), h('span', { class: 'hud-decree__kind' }, d.kind), h('span', { class: 'hud-decree__name' }, d.name), h('span', { class: 'hud-decree__desc' }, d.desc), kbd(String(i + 1)));
          b.addEventListener('mouseenter', () => sfx('hover'));
          b.addEventListener('click', () => choose(id));
          return b;
        }),
      );
      el.hidden = false;
      sfx('open');
      cards.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    },
    dispose() {
      window.removeEventListener('keydown', onKey, true);
    },
  };
}
