import { REALMS } from '../../data/defs';
import type { Realm } from '../../data/defs';
import type { GameSummary } from '../../app/config';
import { h, mmss } from '../kit/h';
import { Button, Modal, Badge, Kbd } from '../kit/components';
import { settings } from '../kit/settings';
import { realmMark } from './common';
import type { ScreenContext, ShellServices } from './types';

export interface Overlay {
  el: HTMLElement;
  show(): void;
  hide(): void;
  readonly visible: boolean;
}

function shell(): HTMLElement | undefined {
  return document.querySelector<HTMLElement>('#ui-root .dk-shell, .dk-shell:not(.hud)') ?? undefined;
}

function makeOverlay(el: HTMLElement, onShow?: () => void): Overlay {
  let visible = false;
  return {
    el,
    get visible() {
      return visible;
    },
    show() {
      visible = true;
      el.classList.add('is-on');
      onShow?.();
    },
    hide() {
      visible = false;
      el.classList.remove('is-on');
    },
  };
}

/** Pause menu. `openFrom` launches Settings or Help with a way back to this menu. */
export function createPauseOverlay(ctx: ScreenContext, openFrom: (screen: 'settings' | 'help') => void, resume: () => void): Overlay {
  const withClose = (title: string, body: string, yes: string, run: () => void) => {
    const m = Modal({
      title,
      body: h('p', null, body),
      host: shell(),
      actions: [],
    });
    const foot = h(
      'footer',
      { class: 'dk-modal__foot' },
      Button({ label: 'Cancel', variant: 'ghost', sound: 'back', onClick: () => m.close() }),
      Button({
        label: yes,
        variant: 'danger',
        onClick: () => {
          m.close();
          run();
        },
      }),
    );
    m.el.querySelector('.dk-modal__box')?.appendChild(foot);
    foot.querySelector<HTMLElement>('.dk-btn--ghost')?.focus();
  };

  const resumeBtn = Button({ label: 'Resume', icon: 'play', variant: 'primary', size: 'lg', hotkey: 'Esc', onClick: resume });
  const items = [
    resumeBtn,
    Button({ label: 'Restart', icon: 'restart', size: 'lg', onClick: () => withClose('Restart this game', 'The map restarts with the same seed. Progress in this game is lost.', 'Restart', () => ctx.hooks.restart()) }),
    Button({ label: 'Settings', icon: 'gear', size: 'lg', onClick: () => openFrom('settings') }),
    Button({ label: 'Controls', icon: 'keyboard', size: 'lg', onClick: () => openFrom('help') }),
    Button({ label: 'Quit to menu', icon: 'exit', variant: 'danger', size: 'lg', onClick: () => withClose('Quit to menu', 'This game ends and is not saved.', 'Quit', () => ctx.hooks.quitToMenu()) }),
  ];
  const menu = h('nav', { class: 'dk-pause__menu', 'aria-label': 'Pause menu' }, ...items);
  menu.addEventListener('keydown', (ev) => {
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const n = ev.key === 'ArrowDown' ? (i + 1) % items.length : ev.key === 'ArrowUp' ? (i - 1 + items.length) % items.length : -1;
    if (n >= 0) {
      ev.preventDefault();
      items[n]?.focus();
    }
  });
  const el = h(
    'div',
    { class: 'dk-overlay dk-pause', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paused' },
    h('div', { class: 'dk-overlay__scrim' }),
    h(
      'div',
      { class: 'dk-pause__box dk-panel' },
      h('p', { class: 'dk-pause__kicker' }, 'Game paused'),
      h('h2', { class: 'dk-pause__title' }, 'Paused'),
      h('div', { class: 'dk-rule' }),
      menu,
      h('p', { class: 'dk-pause__foot' }, Kbd('F'), ' pauses and resumes. ', Kbd('Esc'), ' opens this menu.'),
    ),
  );
  return makeOverlay(el, () => window.setTimeout(() => resumeBtn.focus(), 60));
}

const ROWS: { key: keyof GameSummary['stats'][number]; label: string; lowerIsBetter?: boolean }[] = [
  { key: 'unitsTrained', label: 'Units trained' },
  { key: 'unitsKilled', label: 'Units killed' },
  { key: 'unitsLost', label: 'Units lost', lowerIsBetter: true },
  { key: 'structuresDestroyed', label: 'Structures destroyed' },
  { key: 'basesCaptured', label: 'Bases captured' },
  { key: 'feedGathered', label: 'Feed gathered' },
  { key: 'ironGathered', label: 'Iron gathered' },
  { key: 'peakPopulation', label: 'Peak population' },
];

export function reasonLine(s: GameSummary): string {
  const t = mmss(s.ticks / 20);
  if (s.outcome === 'victory') {
    return s.reason === 'objective' ? `The last objective was met at ${t}.` : `Their last Siege Corps fell at ${t}.`;
  }
  return s.reason === 'resign' ? `You resigned at ${t}.` : `Your last base fell at ${t}.`;
}

function tick(el: HTMLElement, to: number, ms: number): void {
  if (settings.get().reducedMotion || ms <= 0 || to === 0) {
    el.textContent = Math.round(to).toLocaleString('en-US');
    return;
  }
  const t0 = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / ms);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US');
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export interface GameOverOverlay extends Overlay {
  showSummary(s: GameSummary): void;
}

export function createGameOverOverlay(ctx: ScreenContext, services: ShellServices, setRealm: (r: Realm) => void): GameOverOverlay {
  const root = h('div', { class: 'dk-overlay dk-over', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Game over' });
  const base = makeOverlay(root);
  let primary: HTMLElement | null = null;

  const build = (s: GameSummary) => {
    const you = s.stats[0];
    const them = s.stats[1];
    const youRealm = s.config.playerRealm;
    const foeRealm = s.config.enemyRealm;
    const win = s.outcome === 'victory';
    setRealm(youRealm);
    const table = h(
      'table',
      { class: 'dk-over__table' },
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          h('th', { scope: 'col' }, ''),
          h('th', { scope: 'col', class: 'is-you' }, h('span', { class: 'dk-over__who', 'data-realm': youRealm }, realmMark(services, youRealm), 'You'), h('span', { class: 'dk-over__realm' }, REALMS[youRealm].name)),
          h('th', { scope: 'col', class: 'is-foe' }, h('span', { class: 'dk-over__who', 'data-realm': foeRealm }, realmMark(services, foeRealm), 'Enemy'), h('span', { class: 'dk-over__realm' }, REALMS[foeRealm].name)),
        ),
      ),
      h(
        'tbody',
        null,
        ...ROWS.map((r, i) => {
          const a = you?.[r.key] ?? 0;
          const b = them?.[r.key] ?? 0;
          const better = a === b ? 0 : (a > b) !== !!r.lowerIsBetter ? 1 : 2;
          const ca = h('td', { class: `num ${better === 1 ? 'is-better' : ''}` }, '0');
          const cb = h('td', { class: `num ${better === 2 ? 'is-better' : ''}` }, '0');
          window.setTimeout(() => {
            tick(ca, a, 700);
            tick(cb, b, 700);
          }, 500 + i * 60);
          return h('tr', null, h('th', { scope: 'row' }, r.label), ca, cb);
        }),
      ),
    );
    const again = Button({ label: 'Play again', icon: 'restart', variant: 'primary', size: 'lg', onClick: () => ctx.hooks.restart() });
    primary = again;
    root.replaceChildren(
      h('div', { class: 'dk-overlay__scrim' }),
      h(
        'div',
        { class: `dk-over__box dk-panel ${win ? 'is-win' : 'is-loss'}` },
        h('p', { class: 'dk-over__kicker' }, s.config.mode === 'mission' ? 'Mission ended' : 'Skirmish ended'),
        h('h2', { class: 'dk-over__outcome' }, win ? 'Victory' : 'Defeat'),
        h('p', { class: 'dk-over__reason' }, reasonLine(s)),
        h('div', { class: 'dk-over__time' }, Badge('Time', 'brass', 'hourglass'), h('span', { class: 'num dk-over__clock' }, mmss(s.ticks / 20))),
        table,
        h(
          'div',
          { class: 'dk-over__actions' },
          Button({ label: 'Watch replay', icon: 'film', onClick: () => ctx.hooks.watchReplay() }),
          again,
          Button({ label: 'Main menu', icon: 'house', onClick: () => ctx.hooks.quitToMenu() }),
        ),
      ),
    );
  };

  return {
    ...base,
    get visible() {
      return base.visible;
    },
    showSummary(s) {
      build(s);
      base.show();
      services.audio.ui(s.outcome === 'victory' ? 'victory' : 'defeat');
      window.setTimeout(() => primary?.focus(), 700);
    },
  };
}
