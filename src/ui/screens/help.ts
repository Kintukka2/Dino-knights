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
      [['0'], 'Select your whole army'],
      [['C'], 'Select your champion (press twice to centre)'],
      [['Ctrl', '1-9'], 'Set a control group'],
      [['1-9'], 'Recall a control group (press twice to centre)'],
    ],
  },
  {
    title: 'Orders',
    icon: 'flag',
    rows: [
      [['Right click'], 'Go there and fight whatever is on the way. On an enemy: attack it'],
      [['Double right click'], 'Run there without stopping to fight'],
      [['S'], 'Stop'],
      [['P'], 'Plant a Siege Corps'],
      [['Q', 'W', 'E'], 'Champion powers: Stomp, Banner, Roar'],
      [['U'], 'Upgrade the selected base'],
      [['K'], 'Pack up a planted base'],
      [['Y', 'Left click'], 'Set where the base sends new units'],
      [['Q W E R T'], 'With a base selected: train from the top row of the card'],
      [['A S D F G'], 'With a base selected: train from the bottom row'],
    ],
  },
  {
    title: 'Camera',
    icon: 'map',
    rows: [
      [['Arrow keys'], 'Pan the camera'],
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
      [['B'], 'Pause. You can still look around and give orders'],
      [['1', '2', '3'], 'Choose a decree when one is offered'],
      [['Esc'], 'Cancel a command, then open the menu'],
      [['+', '-'], 'Faster and slower game speed'],
    ],
  },
];

const TOUCH: (typeof GROUPS)[number] = {
  title: 'Touch',
  icon: 'crosshair',
  rows: [
    [['Tap'], 'Select a unit or base. With units selected: go there and fight, or attack an enemy'],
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
    { icon: 'arrowup', title: 'Tiers', text: `A planted base upgrades in place: ${tiers}. Higher tiers harvest more, take more punishment and unlock heavier units. Breachers wait for tier ${UNITS['breacher']?.minTier ?? 3}.` },
    { icon: 'people', title: 'Population', text: `Every unit uses population. Each planted base raises your cap: ${BASE_TIERS.map((t) => t.popCap).join(', ')} by tier, to a hard limit of ${MAX_POP}. At the cap you cannot train more.` },
    { icon: 'dragon', title: 'Champion', text: 'One per side. It gains levels from kills nearby, up to level 5, and learns Stomp, then Banner, then Roar. If it falls it returns at your base after a wait.' },
    { icon: 'award', title: 'Decrees', text: 'Each time you reach a new tier for the first time, you choose one of three bonuses. It lasts the whole battle. The clock waits while you read.' },
    { icon: 'heart', title: 'Healing and veterans', text: 'Units out of a fight heal beside your base. Two kills make a unit Seasoned, five a Veteran, nine Elite. Each rank adds health and damage, so retreating pays.' },
    { icon: 'eye', title: 'Fog', text: 'You see what your units and bases see. Ground you have seen stays on the map but dimmed, and enemies there are hidden. Skybacks see furthest.' },
    { icon: 'lock', title: 'Capture', text: `${UNITS['shade_agent']?.name ?? 'Shade Agents'} that stand beside an enemy planted base for a few seconds flip it to your side. Cloaked, they are seen only up close.` },
    { icon: 'shield', title: 'Last Stand', text: 'Waves walk at your base and keep growing. Every fifth one brings a champion. It ends when your last base falls, and your best wave is remembered.' },
    { icon: 'crown', title: 'Realms', text: `${REALMS.crown.name} out-last, ${REALMS.horde.name} out-run and ${REALMS.marsh.name} out-flank. All three field the same ten units, with one rule bent each.` },
  ];

  const { el } = screenFrame(
    { title: 'How to play', subtitle: 'The rules that matter, then every control.', ctx, class: 'dk-help' },
    SectionHead('Rules', undefined, 'book'),
    h(
      'div',
      { class: 'dk-concepts' },
      ...concepts.map((c) => Card({ class: 'dk-concept' }, h('div', { class: 'dk-concept__icon' }, iconEl(c.icon)), h('h3', { class: 'dk-concept__title' }, c.title), h('p', { class: 'dk-concept__text' }, c.text))),
    ),
    h('div', { style: 'height:24px' }),
    SectionHead('Controls', undefined, 'keyboard'),
    h('div', { class: 'dk-controls dk-controls--touch' }, group(TOUCH)),
    h('div', { class: 'dk-controls dk-controls--keys' }, h('div', { class: 'dk-controls__col' }, ...[0, 2].map((i) => group(GROUPS[i]))), h('div', { class: 'dk-controls__col' }, ...[1, 3].map((i) => group(GROUPS[i])))),
  );
  return { el, onShow: () => focusFirst(el, '.dk-btn') };
}
