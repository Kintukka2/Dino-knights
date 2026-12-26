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
  hides: { id: 'hides', name: 'Thick hides', kind: 'Army', desc: 'Your units have 20% more health.' },
  swift: { id: 'swift', name: 'Long strides', kind: 'Army', desc: 'Your units move 15% faster.' },
  harvest: { id: 'harvest', name: 'Second harvest', kind: 'Economy', desc: 'Your bases gather 25% more from every node.' },
  muster: { id: 'muster', name: 'Early muster', kind: 'Economy', desc: 'Units train 25% faster.' },
  thrift: { id: 'thrift', name: 'Thrift', kind: 'Economy', desc: 'Units cost 15% less.' },
  walls: { id: 'walls', name: 'Double walls', kind: 'Defence', desc: 'Your bases have 30% more health and deal 30% more damage.' },
  mending: { id: 'mending', name: 'Field surgeons', kind: 'Defence', desc: 'Units heal anywhere when out of combat, and twice as fast near a base.' },
  warcry: { id: 'warcry', name: 'War drums', kind: 'Champion', desc: 'Your champion\'s powers recharge 30% faster.' },
  spoils: { id: 'spoils', name: 'Spoils', kind: 'Economy', desc: 'Every kill earns feed worth 25% of the enemy\'s cost.' },
  windfall: { id: 'windfall', name: 'Open the vaults', kind: 'Right now', desc: 'Get 400 feed and 400 iron right now.' },
  levy: { id: 'levy', name: 'Levy', kind: 'Right now', desc: 'Get three free Flankers right now.' },
};

export const DECREE_IDS = Object.keys(DECREES) as DecreeId[];
