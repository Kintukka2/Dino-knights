import { h } from '../kit/h';
import { Button } from '../kit/components';
import { icon, type IconName } from '../kit/icons';
import { focusFirst } from './common';
import type { ScreenContext, ScreenId, ScreenInstance } from './types';

const ITEMS: { id: ScreenId; label: string; icon: IconName; hint: string }[] = [
  { id: 'skirmish', label: 'Skirmish', icon: 'play', hint: 'One map, up to three enemies' },
  { id: 'campaign', label: 'Campaign', icon: 'flag', hint: 'Missions in order' },
  { id: 'codex', label: 'Codex', icon: 'book', hint: 'Units, bases, realms, damage' },
  { id: 'help', label: 'Help', icon: 'help', hint: 'Controls and core rules' },
  { id: 'settings', label: 'Settings', icon: 'gear', hint: 'Scale, sound, input' },
  { id: 'credits', label: 'Credits', icon: 'award', hint: 'Fonts, icons, licences' },
];

export function createTitleScreen(ctx: ScreenContext): ScreenInstance {
  const buttons = ITEMS.map((it) =>
    Button({
      label: it.label,
      icon: it.icon,
      variant: it.id === 'skirmish' ? 'primary' : 'secondary',
      size: 'lg',
      class: 'dk-menu__item',
      onClick: () => ctx.go(it.id),
    }),
  );
  const menu = h('nav', { class: 'dk-menu', 'aria-label': 'Main menu' }, ...buttons);
  menu.addEventListener('keydown', (ev) => {
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let n = -1;
    if (ev.key === 'ArrowDown') n = (i + 1) % buttons.length;
    else if (ev.key === 'ArrowUp') n = (i - 1 + buttons.length) % buttons.length;
    else if (ev.key === 'Home') n = 0;
    else if (ev.key === 'End') n = buttons.length - 1;
    if (n < 0) return;
    ev.preventDefault();
    buttons[n]?.focus();
  });

  const el = h(
    'section',
    { class: 'dk-screen dk-title' },
    h(
      'div',
      { class: 'dk-title__col' },
      h('div', { class: 'dk-title__crest', html: icon('dragon') }),
      h('h1', { class: 'dk-title__name' }, 'Dino Knights'),
      h('p', { class: 'dk-title__tag' }, 'Plant a fortress on a dinosaur. Take theirs.'),
      menu,
    ),
  );
  return { el, onShow: () => focusFirst(el, '.dk-menu__item') };
}
