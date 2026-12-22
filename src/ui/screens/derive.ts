import { DAMAGE_MATRIX, UNITS, UNIT_ORDER, type ArmorType, type DamageType, type UnitDef } from '../../data/defs';

export const ARMOR_TYPES: ArmorType[] = ['light', 'medium', 'heavy', 'structure'];
export const DAMAGE_TYPES: DamageType[] = ['slash', 'pierce', 'crush', 'blast'];

export const STRONG_AT = 1.1;
export const WEAK_AT = 0.7;

export interface MatchupLine {
  /** short heading such as "Heavy armor" */
  label: string;
  /** damage multiplier */
  mult: number;
  /** plain explanation */
  text: string;
  /** units this applies to */
  units: UnitDef[];
}

export interface Matchups {
  strong: MatchupLine[];
  weak: MatchupLine[];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const all = UNIT_ORDER.map((id) => UNITS[id]).filter((u): u is UnitDef => !!u);

/**
 * Derived entirely from DAMAGE_MATRIX and the unit's own types:
 * strong = armor classes its damage type beats, and damage types its armor shrugs off;
 * weak = armor classes its damage type struggles against, and damage types that beat its armor.
 */
export function matchups(unit: UnitDef): Matchups {
  const strong: MatchupLine[] = [];
  const weak: MatchupLine[] = [];
  if (unit.attack) {
    const dt = unit.attack.damageType;
    for (const armor of ARMOR_TYPES) {
      const mult = DAMAGE_MATRIX[dt][armor];
      const targets = all.filter((u) => u.armor === armor && u.id !== unit.id);
      const line = { label: `${cap(armor)} armor`, mult, units: targets };
      if (mult >= STRONG_AT) strong.push({ ...line, text: `${cap(dt)} deals ×${mult} to ${armor} armor.` });
      else if (mult <= WEAK_AT) weak.push({ ...line, text: `${cap(dt)} deals ×${mult} to ${armor} armor.` });
    }
  }
  for (const dt of DAMAGE_TYPES) {
    const mult = DAMAGE_MATRIX[dt][unit.armor];
    const dealers = all.filter((u) => u.attack?.damageType === dt && u.id !== unit.id);
    const line = { label: `${cap(dt)} damage`, mult, units: dealers };
    if (mult >= STRONG_AT) weak.push({ ...line, text: `Takes ×${mult} from ${dt}.` });
    else if (mult <= WEAK_AT) strong.push({ ...line, text: `Takes ×${mult} from ${dt}.` });
  }
  const extreme = (l: MatchupLine) => Math.abs(Math.log(l.mult));
  strong.sort((a, b) => extreme(b) - extreme(a));
  weak.sort((a, b) => extreme(b) - extreme(a));
  return { strong, weak };
}

export const dps = (u: UnitDef): number => (u.attack ? u.attack.damage / u.attack.cooldown : 0);

export interface StatRange {
  hp: number;
  speed: number;
  sight: number;
  damage: number;
  dps: number;
  range: number;
  pop: number;
  cost: number;
  buildTime: number;
}

/** Maximum of each stat across all units; used to normalise StatBars. */
export function statMax(): StatRange {
  const m: StatRange = { hp: 0, speed: 0, sight: 0, damage: 0, dps: 0, range: 0, pop: 0, cost: 0, buildTime: 0 };
  for (const u of all) {
    m.hp = Math.max(m.hp, u.hp);
    m.speed = Math.max(m.speed, u.speed);
    m.sight = Math.max(m.sight, u.sight);
    m.damage = Math.max(m.damage, u.attack?.damage ?? 0);
    m.dps = Math.max(m.dps, dps(u));
    m.range = Math.max(m.range, u.attack?.range ?? 0);
    m.pop = Math.max(m.pop, u.pop);
    m.cost = Math.max(m.cost, u.cost.feed + u.cost.iron);
    m.buildTime = Math.max(m.buildTime, u.buildTime);
  }
  return m;
}
