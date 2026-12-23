import { BASE_TIERS, MAX_POP, PLANT_TICKS, REALMS, UNITS } from '../../data/defs';
import { h } from '../kit/h';
import { Kbd, Panel, SectionHead, Card } from '../kit/components';
import { iconEl, type IconName } from '../kit/icons';
import { focusFirst, screenFrame } from './common';
import type { ScreenContext, ScreenInstance } from './types';

type Row = [keys: string[], action: string];

const GROUPS: { title: string; icon: IconName; rows: Row[] }[] = [
  {
    title: 'Select',
    icon: 'crosshair',
    rows: [
      [['Left click'], 'Select a unit or base'],
      [['Drag'], 'Draw a selection box'],
      [['Double click'], 'Select every unit of that type on screen'],
      [['Shift', 'Click'], 'Add or remove one unit from the selection'],
      [['Tab'], 'Switch the active type in a mixed selection'],
      [['Ctrl', '1-9'], 'Set a control group'],
      [['1-9'], 'Recall a control group (press twice to centre)'],
    ],
  },
  {
    title: 'Orders',
    icon: 'flag',
    rows: [
      [['Right click'], 'Move, attack or capture, depending on the target'],
      [['A', 'Left click'], 'Attack-move: fight anything met on the way'],
      [['S'], 'Stop'],
      [['P'], 'Plant a Siege Corps'],
      [['K'], 'Pack up a planted base'],
      [['U'], 'Upgrade the selected base'],
      [['Y', 'Left click'], 'Set the base rally point'],
      [['Q W E R'], 'Train: Flanker, Royal Guard, Tyrant Rider, Shade Agents'],
      [['A S D F'], 'Train: Marsh Ranger, Powderback, Breacher, River Reaper'],
      [['Z X'], 'Train: Skyback, Siege Corps'],
    ],
  },
  {
    title: 'Camera',
    icon: 'map',
    rows: [
      [['Arrow keys'], 'Pan the camera (WASD belongs to the command grid)'],
      [['Middle drag'], 'Pan the camera'],
      [['Screen edge'], 'Pan with the mouse (a setting)'],
      [['Wheel'], 'Zoom'],
      [['H'], 'Jump to your home base'],
      [['Space'], 'Jump to the last alert'],
      [['Minimap click'], 'Move the camera there'],
      [['Minimap right click'], 'Order the selection to go there'],
    ],
  },
  {
    title: 'Game',
    icon: 'gear',
    rows: [
      [['Esc'], 'Cancel a command, then open the menu'],
      [['+', '-'], 'Faster and slower game speed'],
    ],
  },
];

const TOUCH: (typeof GROUPS)[number] = {
  title: 'Touch',
  icon: 'crosshair',
  rows: [
    [['Tap'], 'Select a unit or base. With units selected: move there, or attack an enemy'],
    [['Double tap'], 'Select every unit of that type on screen'],
    [['Drag'], 'Pan the camera'],
    [['Pinch'], 'Zoom'],
    [['Hold', 'Release'], 'Add or remove one unit from the selection'],
    [['Hold', 'Drag'], 'Draw a selection box. The Box button does the same'],
    [['Army'], 'Select all your units'],
    [['Base'], 'Jump to your next base'],
    [['Hold a button'], 'Read what it does'],
  ],
};

const ticks = 20;

function group(g: (typeof GROUPS)[number] | undefined): HTMLElement | null {
  if (!g) return null;
  return Panel(
    { title: g.title, icon: g.icon, tight: true },
    h(
      'table',
      { class: 'dk-keys' },
      h('tbody', null, ...g.rows.map(([keys, action]) => h('tr', null, h('th', { scope: 'row' }, h('span', { class: 'dk-keys__combo' }, ...keys.flatMap((k, i) => (i ? [h('span', { class: 'dk-keys__plus' }, '+'), Kbd(k)] : [Kbd(k)])))), h('td', null, action)))),
    ),
  );
}

export function createHelpScreen(ctx: ScreenContext): ScreenInstance {
  const tiers = BASE_TIERS.map((t) => t.name).join(', ');
  const concepts: { icon: IconName; title: string; text: string }[] = [
    { icon: 'bricks', title: 'Planting', text: `A Siege Corps carries a base on its back. Plant it and it takes ${PLANT_TICKS / ticks} seconds to become a base that harvests, trains and shoots. Dotted lines show which feed and iron it is collecting. Pack it up to move on. Lose the last one and you lose the war.` },
    { icon: 'arrowup', title: 'Tiers', text: `A planted base upgrades in place: ${tiers}. Higher tiers harvest more, take more punishment and unlock heavier units. ${UNITS['breacher']?.name ?? 'Breachers'} wait for tier ${UNITS['breacher']?.minTier ?? 3}.` },
    { icon: 'people', title: 'Population', text: `Every unit uses population. Each planted base raises your cap: ${BASE_TIERS.map((t) => t.popCap).join(', ')} by tier, to a hard limit of ${MAX_POP}. At the cap you cannot train more.` },
    { icon: 'eye', title: 'Fog', text: 'You see what your units and bases see. Ground you have seen stays on the map but dimmed, and enemies there are hidden. Skybacks see furthest.' },
    { icon: 'lock', title: 'Capture', text: `${UNITS['shade_agent']?.name ?? 'Shade Agents'} that stand beside an enemy planted base for a few seconds flip it to your side. Cloaked, they are seen only up close.` },
    { icon: 'crown', title: 'Realms', text: `${REALMS.crown.name} out-last, ${REALMS.horde.name} out-run and ${REALMS.marsh.name} out-flank. All three field the same ten units, with one rule bent each.` },
  ];

  const { el } = screenFrame(
    { title: 'Help', subtitle: 'Controls, then the six rules that matter.', ctx, class: 'dk-help' },
    SectionHead('Controls', undefined, 'keyboard'),
    h('div', { class: 'dk-controls dk-controls--touch' }, group(TOUCH)),
    h('div', { class: 'dk-controls dk-controls--keys' }, h('div', { class: 'dk-controls__col' }, ...[0, 2].map((i) => group(GROUPS[i]))), h('div', { class: 'dk-controls__col' }, ...[1, 3].map((i) => group(GROUPS[i])))),
    h('div', { style: 'height:24px' }),
    SectionHead('Concepts', undefined, 'book'),
    h(
      'div',
      { class: 'dk-concepts' },
      ...concepts.map((c) => Card({ class: 'dk-concept' }, h('div', { class: 'dk-concept__icon' }, iconEl(c.icon)), h('h3', { class: 'dk-concept__title' }, c.title), h('p', { class: 'dk-concept__text' }, c.text))),
    ),
  );
  return { el, onShow: () => focusFirst(el, '.dk-btn') };
}
