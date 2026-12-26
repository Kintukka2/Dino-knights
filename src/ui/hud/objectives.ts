import { h } from '../kit/h';
import { inputCopy, isCompact } from '../kit/touch';
import type { Component, HudCtx } from './component';
import { hudIcon, iconSpan } from './icons';

export function createObjectives({ game, sfx }: HudCtx): Component {
  const note = h('div', { class: 'hud-note', role: 'note', hidden: true });
  const noteText = h('span');
  const noteX = h('button', { type: 'button', class: 'hud-note__x', 'aria-label': 'Dismiss hint' }, iconSpan('x'));
  note.append(noteText, noteX);
  let dismissed: string | null = null;
  noteX.addEventListener('click', () => {
    if (game.guide) {
      game.skipGuide();
      game.toast?.('Tips closed. You can turn them off for good in Settings.', 'info');
    }
    dismissed = game.hint;
    note.hidden = true;
    sfx('back');
  });

  const list = h('ul', { class: 'hud-obj__list' });
  const count = h('span', { class: 'hud-obj__count num' });
  const head = h('button', { type: 'button', class: 'hud-obj__head', 'aria-expanded': 'true' }, h('span', { class: 'hud-eyebrow' }, 'Objectives'), count, iconSpan('down'));
  const panel = h('div', { class: 'hud-panel hud-obj__panel' }, head, list);
  const el = h('div', { class: 'hud-obj', hidden: true }, panel, note);
  head.addEventListener('click', () => {
    const c = el.classList.toggle('is-collapsed');
    head.setAttribute('aria-expanded', String(!c));
    sfx('tab');
  });

  if (isCompact()) {
    el.classList.add('is-collapsed');
    head.setAttribute('aria-expanded', 'false');
  }

  let sig = '';
  let lastHint: string | null = null;
  return {
    el,
    update() {
      const objs = game.objectives.filter((o) => !o.hidden);
      const s = objs.map((o) => `${o.id}${o.done ? 1 : 0}${o.progress}`).join('|');
      if (s !== sig) {
        sig = s;
        list.replaceChildren(
          ...objs.map((o) =>
            h(
              'li',
              { class: `hud-obj__item${o.done ? ' is-done' : ''}` },
              h('span', { class: 'hud-obj__mark', html: hudIcon('tick') }),
              h('span', null, h('span', { class: 'hud-obj__text' }, o.text), !o.done && o.progress && h('b', { class: 'hud-obj__prog num' }, o.progress), o.optional && h('span', { class: 'hud-obj__opt' }, 'Optional')),
            ),
          ),
        );
        const req = objs.filter((o) => !o.optional);
        count.textContent = req.length ? `${req.filter((o) => o.done).length}/${req.length}` : '';
      }
      panel.hidden = objs.length === 0;
      const text = game.guide?.text ?? game.hint;
      if (text !== lastHint) {
        lastHint = text;
        noteText.textContent = inputCopy(text ?? '');
        note.hidden = !text || text === dismissed;
        note.classList.toggle('is-guide', !!game.guide);
        if (text && text !== dismissed) {
          note.style.animation = 'none';
          void note.offsetWidth;
          note.style.animation = '';
        }
      }
      el.hidden = objs.length === 0 && note.hidden;
    },
  };
}
