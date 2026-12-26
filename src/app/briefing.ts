import type { Mission } from '../campaign/types';
import { Button, Modal, h } from '../ui/kit';

export interface BriefingOptions {
  mission: Mission;
  /** painted backdrop url, or null */
  art: string | null;
  mode: 'intro' | 'outro';
  /** fires when the player accepts; the modal is already closed */
  onContinue(): void;
  /** fires if the player dismisses an intro without starting */
  onCancel?(): void;
}

/** A mission briefing (before) or debrief (after), built from the kit's modal. */
export function showBriefing(o: BriefingOptions): void {
  const m = o.mission;
  const lines = o.mode === 'intro' ? m.intro : [m.outro];
  const body = h(
    'div',
    { class: 'dk-brief' },
    o.art ? h('div', { class: 'dk-brief__art', style: `background-image:url('${o.art}')` }) : null,
    o.mode === 'intro' ? null : h('p', { class: 'dk-brief__sub' }, 'Mission complete.'),
    ...lines.map((t) => h('p', { class: 'dk-brief__line' }, t)),
    o.mode === 'intro'
      ? h(
          'div',
          { class: 'dk-brief__objectives' },
          h('h3', { class: 'dk-brief__head' }, 'Objectives'),
          h('ul', null, ...m.objectives.filter((x) => !x.hidden).map((x) => h('li', null, x.optional ? 'Bonus: ' : '', x.text))),
          h('p', { class: 'dk-brief__par' }, `One star for winning, one for doing it inside ${m.par} minutes, one for a bonus objective.`),
        )
      : null,
  );
  let accepted = false;
  const start = Button({
    label: o.mode === 'intro' ? 'Start mission' : 'Continue',
    variant: 'primary',
    size: 'lg',
    sound: 'confirm',
    onClick: () => {
      accepted = true;
      modal.close();
      o.onContinue();
    },
  });
  const modal = Modal({
    title: m.title,
    body,
    actions: [start],
    wide: true,
    onClose: () => {
      if (!accepted) o.onCancel?.();
    },
  });
  requestAnimationFrame(() => start.focus());
}

const css = `
.dk-brief { display: grid; gap: 12px; max-width: 760px; }
.dk-brief__art { height: 150px; background-size: cover; background-position: 50% 30%; border: 1px solid var(--edge); box-shadow: var(--inset-hi), var(--shadow-float); }
.dk-brief__sub { margin: 0; font-style: italic; color: var(--ink-dim); font-size: 17px; }
.dk-brief__line { margin: 0; font-size: 17px; line-height: 1.5; color: var(--ink); }
.dk-brief__head { margin: 8px 0 4px; font: 600 13px var(--font-display); letter-spacing: .1em; text-transform: uppercase; color: var(--brass); }
.dk-brief__par { margin: 8px 0 0; color: var(--brass-hi); font-size: 15px; }
.dk-shell .dk-brief__objectives ul { list-style: disc; margin: 0; padding-left: 20px; display: grid; gap: 4px; color: var(--ink); }
`;
if (typeof document !== 'undefined' && !document.getElementById('dk-brief-css')) {
  const s = document.createElement('style');
  s.id = 'dk-brief-css';
  s.textContent = css;
  document.head.appendChild(s);
}
