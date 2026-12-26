import { h } from '../kit/h';
import { Card, SectionHead } from '../kit/components';
import type { IconName } from '../kit/icons';
import { focusFirst, screenFrame } from './common';
import type { ScreenContext, ScreenInstance } from './types';

interface Entry {
  name: string;
  by?: string;
  licence: string;
  note?: string;
  href?: string;
}
interface Section {
  title: string;
  icon: IconName;
  intro?: string;
  entries: Entry[];
  /** marked so the integrator can remove it if the samples are not shipped */
  removable?: string;
}

const SECTIONS: Section[] = [
  {
    title: 'Typefaces',
    icon: 'book',
    intro: 'Bundled with the game through Fontsource. No fonts load from the network.',
    entries: [
      { name: 'Cinzel', by: 'Natanael Gama', licence: 'SIL Open Font License 1.1', note: 'Titles, buttons and headings.' },
      { name: 'Crimson Pro', by: 'Jacques Le Bailly', licence: 'SIL Open Font License 1.1', note: 'Body text and tooltips.' },
      { name: 'Fira Code', by: 'Nikita Prokopov and contributors', licence: 'SIL Open Font License 1.1', note: 'Numbers, timers and hotkeys.' },
    ],
  },
  {
    title: 'Icons',
    icon: 'layers',
    entries: [
      { name: 'Font Awesome Free', by: 'Fonticons, Inc.', licence: 'Icons CC BY 4.0, fonts SIL OFL 1.1, code MIT', note: 'Crown, skull and a few interface glyphs. Icons are licensed under CC BY 4.0: fontawesome.com/license/free.' },
      { name: 'Bootstrap Icons', by: 'The Bootstrap Authors', licence: 'MIT', note: 'Most interface glyphs.' },
    ],
  },
  {
    title: 'Engine and tools',
    icon: 'gear',
    entries: [
      { name: 'PixiJS', by: 'The PixiJS Authors', licence: 'MIT', note: 'Map and unit rendering.' },
      { name: 'Vite and TypeScript', licence: 'MIT and Apache 2.0', note: 'Build and language.' },
    ],
  },
  {
    title: 'Art',
    icon: 'film',
    intro: 'Unit, terrain and key art are AI-generated and edited; no artist\'s work was copied.',
    entries: [],
  },
  {
    title: 'Sound',
    icon: 'volume',
    intro: 'Sound is procedural, synthesized in your browser as the game runs. There are no recorded samples to license.',
    entries: [],
    removable: 'Some sounds rendered with earshot (Leonxlnx/earshot).',
  },
  {
    title: 'Design inspiration',
    icon: 'sliders',
    intro: 'Patterns only. No code was copied from these projects.',
    entries: [
      { name: 'shadcn/ui', licence: 'Token-first theming and composable parts' },
      { name: 'Magic UI', licence: 'The border-beam shimmer idea' },
      { name: 'ComfyUI and AUTOMATIC1111 web UI', licence: 'Dense tool-panel layout' },
      { name: 'Ant Design', licence: 'Table and form conventions' },
    ],
  },
];

export function createCreditsScreen(ctx: ScreenContext): ScreenInstance {
  const blocks = SECTIONS.map((s) =>
    h(
      'section',
      { class: 'dk-credit' },
      SectionHead(s.title, s.intro, s.icon),
      s.entries.length
        ? h(
            'div',
            { class: 'dk-credit__grid' },
            ...s.entries.map((e) =>
              Card(
                { class: 'dk-credit__card' },
                h('h3', { class: 'dk-credit__name' }, e.name),
                e.by && h('p', { class: 'dk-credit__by' }, `By ${e.by}`),
                h('p', { class: 'dk-credit__licence' }, e.licence),
                e.note && h('p', { class: 'dk-credit__note' }, e.note),
              ),
            ),
          )
        : null,
      s.removable ? h('p', { class: 'dk-credit__extra', 'data-removable': 'earshot' }, s.removable) : null,
    ),
  );
  const { el } = screenFrame(
    { title: 'Credits', subtitle: 'The people and tools behind the game, and their licences.', ctx, class: 'dk-credits' },
    h('div', { class: 'dk-credits__inner' }, ...blocks),
  );
  return { el, onShow: () => focusFirst(el, '.dk-btn') };
}
