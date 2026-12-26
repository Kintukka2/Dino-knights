// Decrees: each time a side first reaches a new base tier it picks one of three. They last the whole battle.

export type DecreeId = 'sharp' | 'hides' | 'swift' | 'harvest' | 'muster' | 'thrift' | 'walls' | 'mending' | 'warcry' | 'spoils' | 'windfall' | 'levy';

export interface DecreeDef {
  id: DecreeId;
  name: string;
  desc: string;
  /** what it is for, in one or two words */
  kind: 'Army' | 'Economy' | 'Defence' | 'Champion' | 'Right now';
}

export const DECREES: Record<DecreeId, DecreeDef> = {
  sharp: { id: 'sharp', name: 'Sharpened steel', kind: 'Army', desc: 'Your units deal 15% more damage.' },
  hides: { id: 'hides', name: 'Thick hides', kind: 'Army', desc: 'Your units have 20% more health, starting now.' },
  swift: { id: 'swift', name: 'Long strides', kind: 'Army', desc: 'Your units move 15% faster.' },
  harvest: { id: 'harvest', name: 'Second harvest', kind: 'Economy', desc: 'Your bases gather 25% more from every node.' },
  muster: { id: 'muster', name: 'Early muster', kind: 'Economy', desc: 'Units train 25% faster.' },
  thrift: { id: 'thrift', name: 'Thrift', kind: 'Economy', desc: 'Units cost 15% less.' },
  walls: { id: 'walls', name: 'Double walls', kind: 'Defence', desc: 'Your bases have 30% more health and hit 30% harder.' },
  mending: { id: 'mending', name: 'Field surgeons', kind: 'Defence', desc: 'Units heal anywhere once out of a fight, and twice as fast at a base.' },
  warcry: { id: 'warcry', name: 'War drums', kind: 'Champion', desc: 'Champion powers recharge 30% faster.' },
  spoils: { id: 'spoils', name: 'Spoils', kind: 'Economy', desc: 'Every kill pays a quarter of the victim\'s cost as feed.' },
  windfall: { id: 'windfall', name: 'Open the vaults', kind: 'Right now', desc: 'Gain 400 feed and 400 iron at once.' },
  levy: { id: 'levy', name: 'Levy', kind: 'Right now', desc: 'Three Flankers report to your base at once, free of charge.' },
};

export const DECREE_IDS = Object.keys(DECREES) as DecreeId[];
