import { h } from '../kit/h';
import { Button, Panel, Segmented, Slider, Toggle } from '../kit/components';
import { UI_SCALE_RANGE, SPEEDS, settings, type Volumes } from '../kit/settings';
import { sfx } from '../kit/audio';
import { iconEl } from '../kit/icons';
import { focusFirst, screenFrame } from './common';
import type { ScreenContext, ScreenInstance } from './types';

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function createSettingsScreen(ctx: ScreenContext): ScreenInstance {
  const s = settings.get();
  const audio = ctx.services.audio;
  const startVolumes: Volumes = audio.volumes ?? s.volumes;

  const scale = Slider({
    label: 'Interface scale',
    min: UI_SCALE_RANGE.min,
    max: UI_SCALE_RANGE.max,
    step: UI_SCALE_RANGE.step,
    value: s.uiScale,
    format: (v) => `${Math.round(v * 100)}%`,
    onInput: (v) => settings.set({ uiScale: v }),
  });
  const vol = (key: keyof Volumes, label: string) =>
    Slider({
      label,
      icon: 'volume',
      min: 0,
      max: 1,
      step: 0.05,
      value: startVolumes[key],
      format: pct,
      onInput: (v) => {
        settings.set({ volumes: { [key]: v } });
        if (key === 'sfx' || key === 'master') sfx('click');
      },
    });
  const volumes = (['master', 'sfx', 'music', 'ambient'] as const).map((k) => [k, vol(k, { master: 'Master', sfx: 'Effects', music: 'Music', ambient: 'Ambience' }[k])] as const);

  const edge = Toggle({ label: 'Edge scrolling', hint: 'Move the mouse to a screen edge to pan.', checked: s.edgeScroll, onChange: (v) => settings.set({ edgeScroll: v }) });
  const fps = Toggle({ label: 'Show frame rate', hint: 'A small counter in the top corner during play.', checked: s.showFps, onChange: (v) => settings.set({ showFps: v }) });
  const tips = Toggle({ label: 'Show tips', hint: 'Step-by-step advice in battles and Last Stand.', checked: s.showTips, onChange: (v) => settings.set({ showTips: v }) });
  const motion = Toggle({ label: 'Reduce motion', hint: 'Fades only. No drifting embers or sliding panels.', checked: s.reducedMotion, onChange: (v) => settings.set({ reducedMotion: v }) });
  const speed = Segmented(
    SPEEDS.map((v) => ({ value: v, label: `${v}x` })),
    (SPEEDS as readonly number[]).includes(s.defaultSpeed) ? s.defaultSpeed : 1,
    (v) => settings.set({ defaultSpeed: v }),
    'Default game speed',
  );

  const preview = h(
    'div',
    { class: 'dk-preview' },
    h('div', { class: 'dk-preview__bar' }, h('span', { class: 'num' }, 'Feed 400'), h('span', { class: 'num' }, 'Iron 300'), h('span', { class: 'num' }, 'Pop 4 of 12')),
    h('p', { class: 'dk-preview__text' }, 'The whole interface resizes as you drag. Text stays sharp and nothing wraps off screen.'),
    h('div', { class: 'dk-preview__row' }, Button({ label: 'Primary', variant: 'primary', onClick: () => undefined }), Button({ label: 'Secondary', onClick: () => undefined })),
  );

  const reset = Button({
    label: 'Reset to defaults',
    icon: 'restart',
    onClick: () => {
      settings.reset();
      const n = settings.get();
      scale.set(n.uiScale);
      for (const [k, sl] of volumes) sl.set(n.volumes[k]);
      edge.set(n.edgeScroll);
      fps.set(n.showFps);
      tips.set(n.showTips);
      motion.set(n.reducedMotion);
      speed.set(n.defaultSpeed as (typeof SPEEDS)[number]);
      ctx.toast('Settings are back to their defaults.', 'ok');
    },
  });

  const { el } = screenFrame(
    { title: 'Settings', subtitle: 'Changes apply at once and are saved on this device.', ctx, actions: reset, class: 'dk-settings' },
    h(
      'div',
      { class: 'dk-settings__grid' },
      h(
        'div',
        { class: 'dk-settings__col' },
        Panel({ title: 'Interface', icon: 'layers' }, scale.el, h('div', { class: 'dk-rule dk-rule--soft' }), preview),
        Panel({ title: 'Game', icon: 'gear' }, edge.el, tips.el, fps.el, motion.el, h('div', { class: 'dk-field' }, h('span', { class: 'dk-field__label' }, 'Default game speed'), speed.el)),
      ),
      h('div', { class: 'dk-settings__col' }, Panel({ title: 'Sound', icon: 'volume' }, ...volumes.map(([, sl]) => sl.el), h('p', { class: 'dk-field__hint' }, iconEl('info'), 'Sound starts after your first click, as browsers require.'))),
    ),
  );
  return { el, onShow: () => focusFirst(el, '.dk-slider__input') };
}
