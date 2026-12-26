// Data-driven game content. Adding a unit means adding an entry here (and art in assets/).
// Numbers are first-pass and are tuned with headless AI-vs-AI runs (tools/balance).
// Copy in this file follows docs/VOICE.md: plain, specific, no hype.

export type Realm = 'crown' | 'horde' | 'marsh';
export type Layer = 'land' | 'amphibious' | 'air';
export type ArmorType = 'light' | 'medium' | 'heavy' | 'structure';
export type DamageType = 'slash' | 'pierce' | 'crush' | 'blast';

export interface Cost {
  feed: number;
  iron: number;
}

export interface Trait {
  id: string;
  name: string;
  desc: string;
}

export interface UnitDef {
  id: string;
  name: string;
  dino: string;
  role: string;
  /** one plain sentence for the codex and tooltips */
  blurb: string;
  layer: Layer;
  hp: number;
  /** tiles per second */
  speed: number;
  /** sight radius in tiles (fog of war) */
  sight: number;
  /** how many tiles wide the sprite is drawn */
  drawTiles: number;
  /** collision radius in tiles */
  radius: number;
  cost: Cost;
  /** seconds to train */
  buildTime: number;
  /** base tier required to train this unit */
  minTier: 1 | 2 | 3 | 4;
  /** population used */
  pop: number;
  armor: ArmorType;
  attack: {
    damage: number;
    damageType: DamageType;
    /** tiles */
    range: number;
    /** seconds */
    cooldown: number;
    /** artillery cannot fire inside this many tiles */
    minRange?: number;
    /** blast radius in tiles */
    splash?: number;
    canHitAir: boolean;
  } | null;
  traits: Trait[];
  isCarrier?: boolean;
  /** the one hero per side; never trained */
  isChampion?: boolean;
  /** label for small buttons, when the full name does not fit */
  short?: string;
}

export interface RealmDef {
  id: Realm;
  name: string;
  tagline: string;
  playstyle: string;
  color: number;
  perks: Trait[];
  /** multiplier on base structure HP */
  baseHpMult: number;
  /** multiplier on base defence damage */
  baseDefMult: number;
  /** multiplier on unit training time */
  trainTimeMult: number;
  /** fraction of a killed unit's cost returned to the killer as feed */
  plunder: number;
  /** land units may wade through water at reduced speed */
  wadeLandUnits: boolean;
  /** multiplier on resources harvested by planted bases */
  harvestMult: number;
  /** multiplier on unit costs */
  costMult: number;
}

export const REALMS: Record<Realm, RealmDef> = {
  crown: {
    id: 'crown', name: 'The Crown', color: 0x3a63b8,
    tagline: 'Walls first. Then the war.',
    playstyle: 'Slow, sturdy, hard to dislodge. Wins by out-lasting you.',
    perks: [
      { id: 'fortified', name: 'Fortified', desc: 'Planted bases have 20% more health and their defences hit 15% harder.' },
      { id: 'drilled', name: 'Drilled', desc: 'Units take 10% longer to train.' },
    ],
    baseHpMult: 1.2, baseDefMult: 1.15, trainTimeMult: 1.1, plunder: 0, wadeLandUnits: false, harvestMult: 1, costMult: 1,
  },
  horde: {
    id: 'horde', name: 'The Horde', color: 0xb23a2a,
    tagline: 'Take it before they finish building it.',
    playstyle: 'Fast, cheap, brutal. Wins early or not at all.',
    perks: [
      { id: 'raiders', name: 'Raiders', desc: 'Units train 30% faster and cost 10% less.' },
      { id: 'plunder', name: 'Plunder', desc: 'Every kill returns 20% of the victim\'s cost as feed.' },
      { id: 'brittle', name: 'Brittle walls', desc: 'Planted bases have 10% less health.' },
    ],
    baseHpMult: 0.9, baseDefMult: 1, trainTimeMult: 0.7, plunder: 0.2, wadeLandUnits: false, harvestMult: 1, costMult: 0.9,
  },
  marsh: {
    id: 'marsh', name: 'The Marsh Lords', color: 0x2c8a80,
    tagline: 'The water is a road. Theirs is not.',
    playstyle: 'Mobile and patient. Strikes from places you cannot follow.',
    perks: [
      { id: 'fording', name: 'Fording', desc: 'Land units can wade through water at 70% speed.' },
      { id: 'deep-roots', name: 'Deep roots', desc: 'Planted bases harvest 30% more from nearby nodes, and units cost 5% less.' },
    ],
    baseHpMult: 1, baseDefMult: 1, trainTimeMult: 1, plunder: 0, wadeLandUnits: true, harvestMult: 1.3, costMult: 0.95,
  },
};

export const UNITS: Record<string, UnitDef> = {
  flanker: {
    id: 'flanker', name: 'Flanker', dino: 'Raptor', role: 'Fast raider',
    blurb: 'Light riders on feathered raptors. They arrive first and leave the same way.',
    layer: 'land', hp: 190, speed: 4.6, sight: 8, drawTiles: 2.0, radius: 0.4,
    cost: { feed: 120, iron: 60 }, buildTime: 7, minTier: 1, pop: 1, armor: 'light',
    attack: { damage: 15, damageType: 'slash', range: 1.3, cooldown: 0.7, canHitAir: false },
    traits: [{ id: 'flank', name: 'Flank', desc: '+50% damage against a target that is busy fighting someone else.' }],
  },
  royal_guard: {
    id: 'royal_guard', name: 'Royal Guard', short: 'Guard', dino: 'Allosaurus', role: 'Line defender',
    blurb: 'Plate-armored lancers on allosaurs. They hold ground and hurt whatever charges them.',
    layer: 'land', hp: 480, speed: 2.6, sight: 7, drawTiles: 2.4, radius: 0.55,
    cost: { feed: 250, iron: 250 }, buildTime: 14, minTier: 1, pop: 2, armor: 'heavy',
    attack: { damage: 34, damageType: 'pierce', range: 1.8, cooldown: 1.1, canHitAir: false },
    traits: [{ id: 'brace', name: 'Brace', desc: 'Takes 30% less damage while standing still.' }],
  },
  tyrant_rider: {
    id: 'tyrant_rider', name: 'Tyrant Rider', short: 'Tyrant', dino: 'Tyrannosaurus', role: 'Shock cavalry',
    blurb: 'Armored knights on tyrannosaurs. They break formations and die to massed spears.',
    layer: 'land', hp: 650, speed: 2.4, sight: 7, drawTiles: 2.6, radius: 0.65,
    cost: { feed: 300, iron: 200 }, buildTime: 16, minTier: 2, pop: 3, armor: 'heavy',
    attack: { damage: 60, damageType: 'crush', range: 1.6, cooldown: 1.3, canHitAir: false },
    traits: [{ id: 'charge', name: 'Charge', desc: 'The first hit after running 3 or more tiles deals 80% extra damage.' }],
  },
  shade_agent: {
    id: 'shade_agent', name: 'Shade Agents', short: 'Agents', dino: 'Velociraptor', role: 'Infiltrator',
    blurb: 'Hooded operatives with raptor hounds. They can turn a planted base against its owner.',
    layer: 'land', hp: 130, speed: 3.9, sight: 7, drawTiles: 2.2, radius: 0.45,
    cost: { feed: 150, iron: 150 }, buildTime: 12, minTier: 2, pop: 2, armor: 'light',
    attack: { damage: 11, damageType: 'slash', range: 1.1, cooldown: 0.8, canHitAir: false },
    traits: [
      { id: 'cloak', name: 'Cloak', desc: 'Unseen by enemies beyond 2.5 tiles unless attacking.' },
      { id: 'capture', name: 'Capture', desc: 'Standing beside an enemy planted base for a few seconds flips it to your side.' },
    ],
  },
  marsh_ranger: {
    id: 'marsh_ranger', name: 'Marsh Ranger', short: 'Ranger', dino: 'Plesiosaurus', role: 'Amphibious raider',
    blurb: 'Spear-bearers on long-necked swimmers. The only early unit that can hit flyers.',
    layer: 'amphibious', hp: 270, speed: 3.4, sight: 7, drawTiles: 2.6, radius: 0.5,
    cost: { feed: 180, iron: 120 }, buildTime: 12, minTier: 2, pop: 2, armor: 'medium',
    attack: { damage: 20, damageType: 'pierce', range: 3.5, cooldown: 1.1, canHitAir: true },
    traits: [{ id: 'swimmer', name: 'Swimmer', desc: '+35% speed while in water.' }],
  },
  powderback: {
    id: 'powderback', name: 'Powderback', dino: 'Ankylosaurus', role: 'Mobile artillery',
    blurb: 'A cannon strapped to an armored ankylosaur. Slow, loud, and wasted on anything that is already close.',
    layer: 'land', hp: 420, speed: 1.2, sight: 8, drawTiles: 2.6, radius: 0.7,
    cost: { feed: 350, iron: 350 }, buildTime: 22, minTier: 2, pop: 3, armor: 'medium',
    attack: { damage: 85, damageType: 'blast', range: 8, cooldown: 3.2, minRange: 2.5, splash: 1.8, canHitAir: false },
    traits: [{ id: 'siege-fire', name: 'Siege fire', desc: 'Shells splash 1.8 tiles. Cannot fire at targets closer than 2.5 tiles or at flyers.' }],
  },
  siege_corps: {
    id: 'siege_corps', name: 'Siege Corps', dino: 'Brachiosaurus', role: 'Base carrier',
    blurb: 'A brachiosaur with a fortress on its back. Plant it to found a base; lose the last one and you lose the war.',
    layer: 'land', hp: 3000, speed: 0.9, sight: 9, drawTiles: 6.0, radius: 1.4,
    cost: { feed: 700, iron: 600 }, buildTime: 45, minTier: 2, pop: 0, armor: 'structure',
    attack: null,
    traits: [
      { id: 'plant', name: 'Plant', desc: 'Takes 3 seconds to plant or pack up. Planted bases harvest nearby nodes, train units and shoot back.' },
    ],
    isCarrier: true,
  },
  breacher: {
    id: 'breacher', name: 'Breacher', dino: 'Triceratops', role: 'Wall breaker',
    blurb: 'Iron-plated triceratops with a ram frill. Walls are what they are for.',
    layer: 'land', hp: 950, speed: 1.6, sight: 6, drawTiles: 2.8, radius: 0.7,
    cost: { feed: 350, iron: 300 }, buildTime: 20, minTier: 3, pop: 3, armor: 'heavy',
    attack: { damage: 70, damageType: 'crush', range: 1.4, cooldown: 2.0, canHitAir: false },
    traits: [{ id: 'ram', name: 'Ram', desc: '150% extra damage against planted bases.' }],
  },
  river_reaper: {
    id: 'river_reaper', name: 'River Reaper', short: 'Reaper', dino: 'Spinosaurus', role: 'Coastal heavy cavalry',
    blurb: 'Knights on sail-backed spinosaurs. They ignore the shoreline and hit harder in it.',
    layer: 'amphibious', hp: 720, speed: 2.2, sight: 7, drawTiles: 2.8, radius: 0.65,
    cost: { feed: 320, iron: 280 }, buildTime: 18, minTier: 3, pop: 3, armor: 'heavy',
    attack: { damage: 55, damageType: 'slash', range: 1.7, cooldown: 1.3, canHitAir: false },
    traits: [{ id: 'river-assault', name: 'River assault', desc: '+25% damage while standing in water.' }],
  },
  skyback: {
    id: 'skyback', name: 'Skyback', dino: 'Pteranodon', role: 'Aerial scout',
    blurb: 'Lancers on pteranodons. Nothing on the ground can reach them except spears and bases.',
    layer: 'air', hp: 160, speed: 5.2, sight: 10, drawTiles: 2.8, radius: 0.5,
    cost: { feed: 200, iron: 150 }, buildTime: 12, minTier: 3, pop: 2, armor: 'light',
    attack: { damage: 22, damageType: 'pierce', range: 1.6, cooldown: 1.0, canHitAir: true },
    traits: [{ id: 'far-sight', name: 'Far sight', desc: 'Sees 10 tiles and ignores terrain.' }],
  },
  champion: {
    id: 'champion', name: 'Champion', dino: 'Tyrannosaurus', role: 'Hero',
    blurb: 'One per side. Gains levels from nearby kills, and returns to your base after falling.',
    layer: 'land', hp: 850, speed: 3.0, sight: 9, drawTiles: 3.5, radius: 0.7,
    cost: { feed: 300, iron: 200 }, buildTime: 30, minTier: 1, pop: 0, armor: 'heavy',
    attack: { damage: 46, damageType: 'slash', range: 1.7, cooldown: 1.0, canHitAir: true },
    traits: [{ id: 'hero', name: 'Hero', desc: 'Stomp, Banner and Roar unlock at levels 1, 2 and 3. Every level adds health and damage.' }],
    isChampion: true,
  },
};

/** Damage multiplier by damage type against armor type. */
export const DAMAGE_MATRIX: Record<DamageType, Record<ArmorType, number>> = {
  slash: { light: 1.25, medium: 1.0, heavy: 0.6, structure: 0.35 },
  pierce: { light: 1.1, medium: 1.0, heavy: 0.85, structure: 0.4 },
  crush: { light: 0.9, medium: 1.1, heavy: 1.15, structure: 1.4 },
  blast: { light: 0.8, medium: 1.1, heavy: 1.3, structure: 1.6 },
};

export interface TierDef {
  tier: 1 | 2 | 3 | 4;
  name: string;
  /** cost to upgrade INTO this tier (null for tier 1) */
  upgradeCost: Cost | null;
  /** seconds to upgrade into this tier */
  upgradeTime: number;
  /** tiles within which the planted base harvests resource nodes */
  buildRadius: number;
  /** resource harvested per node per second */
  income: number;
  hpMultiplier: number;
  /** population this base supports */
  popCap: number;
  /** base defence */
  defense: { damage: number; damageType: DamageType; range: number; cooldown: number; splash?: number };
  /** veteran bonus applied to units trained here */
  veteran: { hp: number; damage: number };
  blurb: string;
}

export const BASE_TIERS: TierDef[] = [
  { tier: 1, name: 'Outpost', upgradeCost: null, upgradeTime: 0, buildRadius: 6, income: 2, hpMultiplier: 1, popCap: 12,
    defense: { damage: 10, damageType: 'pierce', range: 5, cooldown: 1 }, veteran: { hp: 0, damage: 0 },
    blurb: 'A timber platform with a few archers. Enough to found a base.' },
  { tier: 2, name: 'Keep', upgradeCost: { feed: 200, iron: 150 }, upgradeTime: 15, buildRadius: 8, income: 3, hpMultiplier: 1.5, popCap: 20,
    defense: { damage: 18, damageType: 'pierce', range: 6, cooldown: 1 }, veteran: { hp: 0, damage: 0 },
    blurb: 'A palisade and a watchtower. Unlocks cavalry, artillery and a second Siege Corps.' },
  { tier: 3, name: 'Fortress', upgradeCost: { feed: 400, iron: 350 }, upgradeTime: 25, buildRadius: 10, income: 4, hpMultiplier: 2.2, popCap: 30,
    defense: { damage: 28, damageType: 'blast', range: 7, cooldown: 1.2, splash: 1.2 }, veteran: { hp: 0.1, damage: 0 },
    blurb: 'Stone walls and cannon. Unlocks Breachers, River Reapers and Skybacks. New units start 10% tougher.' },
  { tier: 4, name: 'Citadel', upgradeCost: { feed: 800, iron: 700 }, upgradeTime: 40, buildRadius: 12, income: 6, hpMultiplier: 3, popCap: 40,
    defense: { damage: 40, damageType: 'blast', range: 8, cooldown: 1.2, splash: 1.5 }, veteran: { hp: 0.2, damage: 0.1 },
    blurb: 'A castle on a living beast. New units start 20% tougher and hit 10% harder.' },
];

export const PLANT_TICKS = 60; // 3 seconds at 20 ticks/s
export const MAX_POP = 100;

export interface StartResources extends Cost {}
export const START_RESOURCES: Record<'standard' | 'rich', StartResources> = {
  standard: { feed: 400, iron: 300 },
  rich: { feed: 1200, iron: 1000 },
};

export const UNIT_ORDER: string[] = [
  'flanker', 'royal_guard', 'tyrant_rider', 'shade_agent', 'marsh_ranger', 'powderback',
  'breacher', 'river_reaper', 'skyback', 'siege_corps',
];
