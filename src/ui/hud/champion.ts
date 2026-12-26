// Champion panel: portrait, health, experience, and three powers that are always one click away.
import { CHAMPIONS, LEVEL_XP, MAX_LEVEL, POWERS } from '../../data/champions';
import { TICK_RATE } from '../../sim/core';
import { championOf } from '../../sim/champion';
import { h } from '../kit/h';
import { attachTooltip } from '../kit/tooltip';
import { castPower } from './actions';
import type { Component, HudCtx } from './component';
import { bar, img, kbd, setAttr, setText, toggle } from './dom';
import { jumpToChampion } from './hotkeys';
import { iconSpan } from './icons';
import { setHp } from './selection';

export function createChampion({ game, services, sfx }: HudCtx): Component {
  const realm = game.localRealm;
  const who = CHAMPIONS[realm];
  const state = () => game.world.players[game.localPlayer]?.champion ?? null;

  const lvl = h('span', { class: 'hud-hero__lvl num' }, '1');
  const wait = h('span', { class: 'hud-hero__wait num', hidden: true });
  const pic = h('button', { type: 'button', class: 'hud-hero__pic', 'aria-label': `Select ${who.name}`, 'data-coach': 'champion' }, img(services.portraitFor('champion', realm) ?? services.spriteFor('champion', realm), 'hud-hero__img'), lvl, wait);
  pic.addEventListener('mouseenter', () => sfx('hover'));
  pic.addEventListener('click', () => {
    sfx('click');
    jumpToChampion(game, (x, y) => game.camera?.centerOnTile(x, y), performance.now());
  });
  attachTooltip(pic, () => {
    const c = state();
    if (!c) return null;
    const next = LEVEL_XP[c.level];
    return {
      title: who.name, body: who.line, hotkey: 'C',
      stats: [{ label: 'Level', value: `${c.level} of ${MAX_LEVEL}` }, ...(next ? [{ label: 'Experience', value: `${c.xp} / ${next}` }] : [])],
      note: 'Gains experience from every enemy killed nearby. Comes back to a planted base after falling.',
    };
  });

  const hp = bar('');
  const xp = bar('hud-bar--thin hud-bar--brass');
  const name = h('div', { class: 'hud-hero__name' }, who.name);

  const powers = POWERS.map((p, i) => {
    const sweep = h('span', { class: 'hud-pow__sweep' });
    const cd = h('span', { class: 'hud-pow__cd num' });
    const lock = h('span', { class: 'hud-pow__lock' }, `Lv ${p.level}`);
    const b = h('button', { type: 'button', class: 'hud-pow', 'data-coach': `power-${p.id}`, 'aria-label': `${p.name} (${p.hotkey})` }, iconSpan(p.id), sweep, cd, lock, h('span', { class: 'hud-pow__name' }, p.name), h('span', { class: 'hud-pow__key' }, kbd(p.hotkey)));
    b.addEventListener('mouseenter', () => sfx('hover'));
    b.addEventListener('click', () => {
      const r = castPower(game, p.id);
      if (!r.enabled) {
        sfx('error');
        if (r.reason) game.toast?.(r.reason, 'error');
      }
      // Keep Space and Enter for the game, not for the last button clicked.
      b.blur();
    });
    attachTooltip(b, () => ({ title: p.name, body: p.desc, hotkey: p.hotkey, stats: [{ label: 'Recharge', value: `${p.cooldown} s` }], note: (state()?.level ?? 1) < p.level ? `Unlocks at champion level ${p.level}.` : undefined }));
    return { p, i, b, sweep, cd };
  });

  const el = h('div', { class: 'hud-panel hud-panel--realm hud-hero', role: 'group', 'aria-label': 'Champion' }, pic, h('div', { class: 'hud-hero__info' }, name, hp.el, xp.el), h('div', { class: 'hud-hero__pows' }, ...powers.map((x) => x.b)));

  return {
    el,
    update() {
      const c = state();
      el.hidden = !c;
      if (!c) return;
      const e = championOf(game.world, game.localPlayer);
      setText(lvl, String(c.level));
      const lo = LEVEL_XP[c.level - 1] ?? 0;
      const hi = LEVEL_XP[c.level];
      xp.set(hi ? (c.xp - lo) / (hi - lo) : 1);
      setHp(hp.fill, e ? e.hp / e.maxHp : 0);
      wait.hidden = !!e;
      if (!e) setText(wait, c.respawn > 0 ? String(Math.ceil(c.respawn / TICK_RATE)) : '...');
      toggle(el, 'is-down', !e);
      toggle(pic, 'is-on', !!e && game.selected.has(e.id));
      for (const { p, i, b, sweep, cd } of powers) {
        const left = c.cooldowns[i] as number;
        const locked = c.level < p.level;
        const full = p.cooldown * TICK_RATE;
        toggle(b, 'is-locked', locked);
        toggle(b, 'is-ready', !locked && left <= 0 && !!e);
        setAttr(b, 'aria-disabled', String(locked || left > 0 || !e));
        const ht = left > 0 ? `${Math.min(100, (left / full) * 100).toFixed(0)}%` : '0%';
        if (sweep.style.height !== ht) sweep.style.height = ht;
        setText(cd, left > 0 ? String(Math.ceil(left / TICK_RATE)) : '');
      }
    },
  };
}
