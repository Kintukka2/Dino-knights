// Data-driven game content. Adding a unit means adding an entry here (and art in assets/).
// Combat/economy numbers are first-pass placeholders to be tuned with AI-vs-AI headless runs.

export type Realm = 'crown' | 'horde' | 'marsh';
export type Layer = 'land' | 'amphibious' | 'air';
export type ArmorType = 'light' | 'medium' | 'heavy' | 'structure';

export interface Cost {
  feed: number;
  iron: number;
}

export interface UnitDef {
  id: string;
  name: string;
  dino: string;
  role: string;
  layer: Layer;
  hp: number;
  /** tiles per second */
  speed: number;
  /** how many tiles wide the sprite is drawn */
  drawTiles: number;
  cost: Cost;
  armor: ArmorType;
  attack: { damage: number; range: number; cooldown: number } | null;
  /** abilities are declared now and implemented as the combat milestone lands */
  abilities: string[];
  isCarrier?: boolean;
}

export const REALMS: Record<Realm, { name: string; blurb: string; color: number }> = {
  crown: { name: 'The Crown', blurb: 'Royal, disciplined, defensive.', color: 0x3a63b8 },
  horde: { name: 'The Horde', blurb: 'Savage raiders. The grittiest realm.', color: 0xb23a2a },
  marsh: { name: 'The Marsh Lords', blurb: 'Cunning swamp hunters.', color: 0x2c8a80 },
};

export const UNITS: Record<string, UnitDef> = {
  tyrant_rider: {
    id: 'tyrant_rider', name: 'Tyrant Rider', dino: 'Tyrannosaurus', role: 'Shock cavalry',
    layer: 'land', hp: 600, speed: 2.4, drawTiles: 2.6, cost: { feed: 300, iron: 200 }, armor: 'heavy',
    attack: { damage: 60, range: 1.5, cooldown: 1.2 }, abilities: ['charge', 'roar'],
  },
  flanker: {
    id: 'flanker', name: 'Flanker', dino: 'Raptor', role: 'Fast raider',
    layer: 'land', hp: 180, speed: 4.5, drawTiles: 2.0, cost: { feed: 120, iron: 60 }, armor: 'light',
    attack: { damage: 14, range: 1.2, cooldown: 0.6 }, abilities: ['harass'],
  },
  breacher: {
    id: 'breacher', name: 'Breacher', dino: 'Triceratops', role: 'Wall breaker',
    layer: 'land', hp: 900, speed: 1.6, drawTiles: 2.8, cost: { feed: 350, iron: 300 }, armor: 'heavy',
    attack: { damage: 80, range: 1.2, cooldown: 2.0 }, abilities: ['ram'],
  },
  royal_guard: {
    id: 'royal_guard', name: 'Royal Guard', dino: 'Allosaurus', role: 'Elite defender',
    layer: 'land', hp: 450, speed: 2.6, drawTiles: 2.4, cost: { feed: 250, iron: 250 }, armor: 'heavy',
    attack: { damage: 35, range: 1.5, cooldown: 1.0 }, abilities: ['guard'],
  },
  skyback: {
    id: 'skyback', name: 'Skyback', dino: 'Pteranodon', role: 'Aerial scout',
    layer: 'air', hp: 150, speed: 5.0, drawTiles: 2.8, cost: { feed: 200, iron: 150 }, armor: 'light',
    attack: { damage: 20, range: 1.5, cooldown: 1.0 }, abilities: ['scout', 'bombing_run'],
  },
  powderback: {
    id: 'powderback', name: 'Powderback', dino: 'Ankylosaurus', role: 'Mobile artillery',
    layer: 'land', hp: 400, speed: 1.2, drawTiles: 2.6, cost: { feed: 350, iron: 350 }, armor: 'medium',
    attack: { damage: 90, range: 8, cooldown: 3.0 }, abilities: ['siege_fire'],
  },
  marsh_ranger: {
    id: 'marsh_ranger', name: 'Marsh Ranger', dino: 'Plesiosaurus', role: 'Amphibious raider',
    layer: 'amphibious', hp: 260, speed: 3.4, drawTiles: 2.6, cost: { feed: 180, iron: 120 }, armor: 'medium',
    attack: { damage: 22, range: 2.0, cooldown: 1.0 }, abilities: ['amphibious_raid'],
  },
  shade_agent: {
    id: 'shade_agent', name: 'Shade Agents', dino: 'Velociraptor', role: 'Infiltrator',
    layer: 'land', hp: 120, speed: 3.8, drawTiles: 2.2, cost: { feed: 150, iron: 150 }, armor: 'light',
    attack: { damage: 10, range: 1.0, cooldown: 0.8 }, abilities: ['cloak', 'capture'],
  },
  river_reaper: {
    id: 'river_reaper', name: 'River Reaper', dino: 'Spinosaurus', role: 'Coastal heavy cavalry',
    layer: 'amphibious', hp: 700, speed: 2.2, drawTiles: 2.8, cost: { feed: 320, iron: 280 }, armor: 'heavy',
    attack: { damage: 55, range: 1.6, cooldown: 1.3 }, abilities: ['river_assault'],
  },
  siege_corps: {
    id: 'siege_corps', name: 'Siege Corps', dino: 'Brachiosaurus', role: 'Base carrier',
    layer: 'land', hp: 3000, speed: 0.9, drawTiles: 6.0, cost: { feed: 0, iron: 0 }, armor: 'structure',
    attack: null, abilities: ['plant', 'unplant', 'upgrade'], isCarrier: true,
  },
};

export interface TierDef {
  tier: 1 | 2 | 3 | 4;
  name: string;
  /** cost to upgrade INTO this tier (null for tier 1) */
  upgradeCost: Cost | null;
  /** tiles within which the planted base harvests resource nodes */
  buildRadius: number;
  /** resource harvested per node per second */
  income: number;
  hpMultiplier: number;
}

export const BASE_TIERS: TierDef[] = [
  { tier: 1, name: 'Outpost', upgradeCost: null, buildRadius: 6, income: 2, hpMultiplier: 1 },
  { tier: 2, name: 'Keep', upgradeCost: { feed: 200, iron: 150 }, buildRadius: 8, income: 3, hpMultiplier: 1.5 },
  { tier: 3, name: 'Fortress', upgradeCost: { feed: 400, iron: 350 }, buildRadius: 10, income: 4, hpMultiplier: 2.2 },
  { tier: 4, name: 'Citadel', upgradeCost: { feed: 800, iron: 700 }, buildRadius: 12, income: 6, hpMultiplier: 3 },
];

export const PLANT_TICKS = 60; // 3 seconds at 20 ticks/s
export const START_RESOURCES: Cost = { feed: 300, iron: 200 };
