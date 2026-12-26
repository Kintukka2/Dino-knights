// Wave counter for Last Stand and siege missions.
import { TICK_RATE } from '../../sim/core';
import { isBossWave } from '../../sim/siege';
import { h, mmss } from '../kit/h';
import type { Component, HudCtx } from './component';
import { setText, toggle } from './dom';
import { iconSpan } from './icons';

export function createSiege({ game }: HudCtx): Component {
  const wave = h('b', { class: 'num' });
  const next = h('span', { class: 'hud-siege__next' });
  const el = h('div', { class: 'hud-panel hud-siege', role: 'status', hidden: true }, iconSpan('skull'), wave, next);
  return {
    el,
    update() {
      const s = game.world.siege;
      el.hidden = !s;
      if (!s) return;
      setText(wave, s.wave === 0 ? 'Get ready' : s.total ? `Wave ${s.wave} of ${s.total}` : `Wave ${s.wave}`);
      let left = 0;
      for (const e of game.world.entities.values()) if (e.owner === s.player) left++;
      const last = s.total > 0 && s.wave >= s.total;
      const boss = !last && isBossWave(s.wave + 1);
      const due = `${boss ? 'champion wave ' : 'next wave '}in ${mmss(Math.ceil(s.timer / TICK_RATE))}`;
      const foes = `${left} ${left === 1 ? 'enemy' : 'enemies'} left`;
      setText(next, last ? foes : left ? `${foes}, ${due}` : due);
      toggle(el, 'is-boss', boss || (isBossWave(s.wave) && left > 0));
    },
  };
}
