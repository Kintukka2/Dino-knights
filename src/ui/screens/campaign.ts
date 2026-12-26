import { REALMS } from '../../data/defs';
import { h } from '../kit/h';
import { Button, Card, Badge } from '../kit/components';
import { iconEl } from '../kit/icons';
import { focusFirst, realmMark, screenFrame, starRow } from './common';
import type { MissionInfo, ScreenContext, ScreenInstance } from './types';

function missionCard(m: MissionInfo, index: number, ctx: ScreenContext): HTMLElement {
  const status = m.completed ? starRow(m.stars) : m.locked ? Badge('Locked', 'neutral', 'lock') : Badge('Available', 'brass');
  const portrait = m.art ?? ctx.services.portraitFor('tyrant_rider', m.realm);
  const start = Button({
    label: m.completed ? 'Play again' : 'Start mission',
    icon: 'play',
    variant: m.locked ? 'secondary' : 'primary',
    disabled: m.locked,
    disabledReason: 'Finish the mission before this one to unlock it.',
    onClick: () => ctx.hooks.startMission(m.id),
  });
  return Card(
    { realm: m.realm, class: `dk-mission ${m.locked ? 'is-locked' : ''}` },
    h('div', { class: 'dk-mission__art' }, portrait && h('img', { src: portrait, alt: '', draggable: 'false' }), h('span', { class: 'dk-mission__num num' }, String(index + 1).padStart(2, '0'))),
    h(
      'div',
      { class: 'dk-mission__body' },
      h('div', { class: 'dk-mission__top' }, h('span', { class: 'dk-mission__realm' }, realmMark(ctx.services, m.realm), REALMS[m.realm].name), status),
      h('h3', { class: 'dk-mission__title' }, m.title),
      h('p', { class: 'dk-mission__blurb' }, m.blurb),
      h('ul', { class: 'dk-objectives' }, ...m.objectives.map((o) => h('li', null, h('span', { class: 'dk-objectives__tick' }, iconEl(m.completed ? 'check' : 'target')), o))),
      m.locked ? null : h('p', { class: 'dk-mission__par' }, `One star for winning, one for doing it inside ${m.par} minutes, one for a bonus objective.`),
      h('div', { class: 'dk-mission__foot' }, start),
    ),
  );
}

export function createCampaignScreen(ctx: ScreenContext): ScreenInstance {
  const list = h('div', { class: 'dk-missions' });
  const build = () => {
    const ms = ctx.services.missions;
    list.replaceChildren(
      ...(ms.length
        ? ms.map((m, i) => missionCard(m, i, ctx))
        : [h('p', { class: 'dk-empty' }, 'No missions are installed. Quick battle is still available from the main menu.')]),
    );
  };
  const { el } = screenFrame(
    { title: 'Campaign', subtitle: 'Win a mission to open the next one.', ctx, class: 'dk-campaign' },
    list,
  );
  build();
  return {
    el,
    onShow: () => {
      build();
      focusFirst(el, '.dk-mission .dk-btn--primary');
    },
  };
}
