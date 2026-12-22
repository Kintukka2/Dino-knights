// Three missions that teach the game in order: found a base, take someone else's, win a real war.
// All text follows docs/VOICE.md. Objective checks are pure reads of the world.
import { BASE_TIERS, PLANT_TICKS, UNITS } from '../data/defs';
import { MT, TICK_RATE, toMT } from '../sim/core';
import { carriersOf, setFootprint } from '../sim/entities';
import { spawn } from '../sim/world';
import { GRASS, inBounds, tileIndex } from '../sim/map';
import { findTilePath, nearestPassable } from '../sim/pathfinding';
import type { Entity, World } from '../sim/types';
import type { Mission, Objective } from './types';

const PLAYER = 0;
const ENEMY = 1;
const minutes = (m: number): number => m * 60 * TICK_RATE;

// ---- shared reads ----------------------------------------------------------------------------------------

const mine = (w: World, player: number, defId: string): Entity[] => [...w.entities.values()].filter((e) => e.owner === player && e.defId === defId);
const plantedBases = (w: World, player: number): Entity[] => carriersOf(w, player).filter((c) => c.state === 'planted');
const topTier = (w: World, player: number): number => plantedBases(w, player).reduce((t, c) => Math.max(t, c.tier), 0);

/** Any live node within a planted base's build radius. */
function harvestsSomething(w: World, player: number): boolean {
  return plantedBases(w, player).some((c) => {
    const radius = (BASE_TIERS[c.tier - 1]?.buildRadius ?? 0) * MT;
    return w.map.nodes.some((n) => n.amount > 0 && Math.hypot(toMT(n.x + 0.5) - c.x, toMT(n.y + 0.5) - c.y) <= radius);
  });
}

/** Neutral units that call this camp home, wherever they have wandered. */
function campGarrison(w: World, campX: number, campY: number): number {
  let n = 0;
  for (const e of w.entities.values()) {
    if (e.owner !== w.neutral || !e.home) continue;
    if (Math.hypot(e.home.x / MT - (campX + 0.5), e.home.y / MT - (campY + 0.5)) <= 3) n++;
  }
  return n;
}

function clearedCamps(w: World): number {
  if (w.neutral < 0) return 0;
  return w.map.camps.filter((c) => campGarrison(w, c.x, c.y) === 0).length;
}

const lostAllBases = (w: World, player: number): boolean => carriersOf(w, player).length === 0;

const obj = (id: string, text: string, check: Objective['check'], extra: Partial<Objective> = {}): Objective => ({ id, text, check, ...extra });

// ---- mission 1: First Roots -----------------------------------------------------------------------------

const KEEP = BASE_TIERS[1];
const OUTPOST = BASE_TIERS[0];
const FLANKER = UNITS.flanker;

/** Remove every neutral unit and camp, then plant one small warband about 20 tiles from the player's start (start armies stand up to 8 tiles out and camps aggro at 7). */
const CAMP_DISTANCE = 20;

function placeTutorialCamp(w: World): void {
  for (const e of [...w.entities.values()]) if (e.owner === w.neutral) w.entities.delete(e.id);
  w.map.camps.length = 0;
  const start = w.map.starts[PLAYER];
  const away = w.map.starts[ENEMY];
  if (!start || !away || w.neutral < 0) return;
  const dx = away.x - start.x;
  const dy = away.y - start.y;
  const len = Math.hypot(dx, dy);
  const want = { x: Math.round(start.x + (dx / len) * CAMP_DISTANCE), y: Math.round(start.y + (dy / len) * CAMP_DISTANCE) };
  // Open ground for the camp, and a road to it if a lake or ridge is in the way.
  for (let y = want.y - 2; y <= want.y + 2; y++) for (let x = want.x - 2; x <= want.x + 2; x++) if (inBounds(w.map, x, y)) w.map.terrain[tileIndex(w.map, x, y)] = GRASS;
  if (findTilePath(w.map, 'land', start.x, start.y, want.x, want.y).length === 0) {
    const steps = Math.ceil(len);
    for (let i = 0; i <= steps; i++) {
      const px = Math.round(start.x + (dx / len) * Math.min(CAMP_DISTANCE, i));
      const py = Math.round(start.y + (dy / len) * Math.min(CAMP_DISTANCE, i));
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (inBounds(w.map, px + ox, py + oy)) w.map.terrain[tileIndex(w.map, px + ox, py + oy)] = GRASS;
    }
  }
  w.map.camps.push({ x: want.x, y: want.y, strength: 1 });
  const roster = ['royal_guard', 'flanker', 'flanker'];
  roster.forEach((defId, i) => {
    const spot = nearestPassable(w.map, 'land', want.x + (i % 2) * 2 - 1, want.y + Math.floor(i / 2) * 2 - 1) ?? want;
    const e = spawn(w, w.neutral, defId, spot.x, spot.y);
    e.home = { x: toMT(want.x + 0.5), y: toMT(want.y + 0.5) };
  });
}

function setupFirstRoots(w: World): void {
  placeTutorialCamp(w);
  // The enemy side stays on the map (a player with no Siege Corps counts as eliminated) but does nothing.
  for (const e of [...w.entities.values()]) if (e.owner === ENEMY && !UNITS[e.defId]?.isCarrier) w.entities.delete(e.id);
  // Starting Flankers would make "train three Flankers" a free tick. Keep the Royal Guards.
  for (const e of [...w.entities.values()]) if (e.owner === PLAYER && e.defId === 'flanker') w.entities.delete(e.id);
  const p = w.players[PLAYER];
  if (p) {
    p.feed = 500;
    p.iron = 320;
  }
}

const firstRoots: Mission = {
  id: 'first-roots',
  title: 'First Roots',
  realm: 'crown',
  enemyRealm: 'horde',
  blurb: 'A quiet valley, one Siege Corps, and a mercenary camp that has not been asked to leave. Learn to plant, upgrade, train and fight.',
  config: { seed: 31, mapSize: 'small', fog: false, neutrals: true, difficulty: 'recruit', startingResources: 'standard' },
  enemyAi: false,
  intro: [
    'You have one Siege Corps, two Royal Guards and nobody shooting at you. Use the quiet.',
    'A Siege Corps is a base that walks. Plant it beside resource nodes, upgrade it, and it feeds the army that comes out of it.',
    'A mercenary camp sits north-east of your start. It has been there a while. Clear it and keep the bounty.',
  ],
  outro: 'Camp cleared. The bounty covered the Flankers and part of the Keep. A base that harvests, trains and removes whatever is in the way is the whole job, repeated at larger scale.',
  hints: [
    {
      atTick: 0,
      text: `Select the Siege Corps and press P on open grass, close to the feed and iron nodes. Planting takes ${PLANT_TICKS / TICK_RATE} seconds.`,
    },
    {
      when: (w) => w.tick > minutes(1) && plantedBases(w, PLAYER).length === 0,
      text: 'Still walking. A base only harvests nodes inside its build radius, so plant where the nodes are. Open ground only: water and cliffs do not count.',
    },
    {
      when: (w) => plantedBases(w, PLAYER).length > 0 && topTier(w, PLAYER) < 2 && !harvestsSomething(w, PLAYER),
      text: `No node is inside this base's build radius (${OUTPOST?.buildRadius} tiles at an Outpost). Pack it up with K and plant closer.`,
    },
    {
      when: (w) => topTier(w, PLAYER) === 1 && harvestsSomething(w, PLAYER),
      text: `Income is running. Select the base and press U to upgrade. A Keep costs ${KEEP?.upgradeCost?.feed} feed and ${KEEP?.upgradeCost?.iron} iron, takes ${KEEP?.upgradeTime} seconds, widens the build radius to ${KEEP?.buildRadius} tiles and lifts the population cap to ${KEEP?.popCap}.`,
    },
    {
      when: (w) => topTier(w, PLAYER) >= 2,
      text: `Train three Flankers from the base's command card. Each costs ${FLANKER?.cost.feed} feed and ${FLANKER?.cost.iron} iron. Press Y and click the map to set where new units gather.`,
    },
    {
      when: (w) => mine(w, PLAYER, 'flanker').length >= 3,
      text: 'Select the Flankers and the Royal Guards, press A, then click the camp. Attack-move fights whatever it meets on the way. A plain move does not.',
    },
    {
      atTick: minutes(5),
      text: 'Five minutes in. The camp is only three units. If the Flankers keep dying, bring the Guards and attack together.',
    },
  ],
  objectives: [
    obj('plant', 'Plant the Siege Corps next to a resource', (w, p) => harvestsSomething(w, p)),
    obj('keep', 'Upgrade the base to a Keep', (w, p) => topTier(w, p) >= 2),
    obj('flankers', 'Train three Flankers', (w, p) => mine(w, p, 'flanker').length >= 3),
    obj('camp', 'Clear the mercenary camp', (w) => {
      const camp = w.map.camps[0];
      return camp !== undefined && w.neutral >= 0 && campGarrison(w, camp.x, camp.y) === 0;
    }),
  ],
  setup: setupFirstRoots,
  failure: (w, p) => (lostAllBases(w, p) ? 'Your Siege Corps fell. Start again and keep it away from the camp.' : null),
};

// ---- mission 2: The Raid ----------------------------------------------------------------------------------

/** Plant the enemy's carrier where it stands and thin out its garrison. */
function setupTheRaid(w: World): void {
  const enemyCarrier = carriersOf(w, ENEMY)[0];
  if (enemyCarrier) {
    enemyCarrier.state = 'planted';
    setFootprint(w, enemyCarrier, true);
  }
  const garrison = [...w.entities.values()].filter((e) => e.owner === ENEMY && !UNITS[e.defId]?.isCarrier).sort((a, b) => a.id - b.id);
  // Three guards and nothing else.
  let guards = 0;
  for (const e of garrison) {
    if (e.defId === 'royal_guard' && guards < 2) guards++;
    else w.entities.delete(e.id);
  }
  const start = w.map.starts[ENEMY];
  const toward = w.map.starts[PLAYER];
  if (start && toward && guards < 3) {
    const spot = nearestPassable(w.map, 'land', start.x + Math.sign(toward.x - start.x) * 4, start.y + Math.sign(toward.y - start.y) * 4) ?? start;
    spawn(w, ENEMY, 'royal_guard', spot.x, spot.y);
  }
  // The ground around the Outpost is poor: whatever the Crown harvests there runs out early.
  if (start) {
    for (const n of w.map.nodes) if (Math.hypot(n.x - start.x, n.y - start.y) <= 12) n.amount = Math.round(n.amount * 0.35);
  }
  const foe = w.players[ENEMY];
  if (foe) {
    foe.incomeMult = 0.5;
    foe.feed = 250;
    foe.iron = 150;
  }
  const p = w.players[PLAYER];
  if (p) {
    p.feed = 800;
    p.iron = 650;
  }
  // Two spare Flankers to play the diversion.
  const home = w.map.starts[PLAYER];
  if (home) {
    for (let i = 0; i < 2; i++) {
      const spot = nearestPassable(w.map, 'land', home.x + 3 + i, home.y - 4) ?? home;
      spawn(w, PLAYER, 'flanker', spot.x, spot.y);
    }
  }
}

const SHADE = UNITS.shade_agent;

const theRaid: Mission = {
  id: 'the-raid',
  title: 'The Raid',
  realm: 'horde',
  enemyRealm: 'crown',
  blurb: 'A Crown outpost, three guards and very little income. Do not knock the walls down. Take the base itself.',
  config: { seed: 77, mapSize: 'small', fog: true, neutrals: false, difficulty: 'recruit', startingResources: 'standard' },
  intro: [
    'The Crown planted an Outpost where it had no business. It has three guards, a thin income and a firm belief that nobody will come.',
    `You will come. Shade Agents turn a planted base against its owner, but they train only at a Keep. Get one, train a few, and send Flankers ahead to pull the guards away.`,
    'Lose your Siege Corps and the raid is over.',
  ],
  outro: 'Outpost captured. The guards arrived two seconds after the new owner. Your Siege Corps now has a second base and the Crown has one fewer.',
  hints: [
    { atTick: 0, text: 'Plant the Siege Corps on open grass near the nodes with P, then upgrade it to a Keep with U. Agents need the Keep.' },
    {
      when: (w) => topTier(w, PLAYER) >= 2,
      text: `Train Shade Agents. They cost ${SHADE?.cost.feed} feed and ${SHADE?.cost.iron} iron each and stay cloaked beyond 2.5 tiles unless they attack. One agent takes 6 seconds to turn an Outpost; three take 2.`,
    },
    {
      when: (w) => mine(w, PLAYER, 'shade_agent').length >= 2,
      text: 'Send the Flankers at the guards first. Once the guards are chasing them, walk the agents to the base and order Capture on it.',
    },
    {
      atTick: minutes(8),
      text: 'Guards that see an agent attack it first. Do not send agents in while the guards are standing next to the base.',
    },
  ],
  objectives: [
    obj('keep', 'Upgrade your base to a Keep', (w, p) => topTier(w, p) >= 2),
    obj('capture', 'Capture the Crown outpost with Shade Agents', (w, p) => (w.players[p]?.stats.basesCaptured ?? 0) >= 1),
    obj('kills', 'Kill six Crown units', (w, p) => (w.players[p]?.stats.unitsKilled ?? 0) >= 6, { optional: true }),
  ],
  setup: setupTheRaid,
  failure: (w, p) => (lostAllBases(w, p) ? 'Your Siege Corps fell. The raid is over.' : null),
};

// ---- mission 3: Citadel War -------------------------------------------------------------------------------

const citadelWar: Mission = {
  id: 'citadel-war',
  title: 'Citadel War',
  realm: 'marsh',
  enemyRealm: 'crown',
  blurb: 'A full war against a Warlord of the Crown on a map with lakes. Their walls are thicker. Your roads are wetter.',
  config: { seed: 4711, mapSize: 'medium', fog: true, neutrals: true, difficulty: 'warlord', startingResources: 'standard' },
  intro: [
    'The Crown has been building toward a Citadel for years. You have been building toward one for about four minutes.',
    'The Marsh Lords wade. Land units cross water at 70% speed and Marsh Rangers swim faster than they walk. The Crown goes around.',
    'Eliminate every Siege Corps the Crown owns. A Citadel, a captured base and three cleared camps are worth doing on the way.',
  ],
  outro: 'The last Siege Corps fell. The Crown has nothing left to rebuild with, which is the only kind of peace it respects.',
  hints: [
    { atTick: 0, text: 'Plant, upgrade and train. Send one fast unit to find their base. The Crown turtles, upgrades early and expands before it attacks.' },
    {
      atTick: minutes(5),
      text: 'Expect company soon. Bases fire on anything in range, so fight under your own. Marsh Rangers hit flyers and cannot be caught in water.',
    },
    {
      when: (w) => topTier(w, PLAYER) >= 3,
      text: 'Fortress unlocks River Reapers, Breachers and Skybacks. Reapers hit 25% harder in water. Breachers do 150% extra damage to planted bases.',
    },
    {
      when: (w) => (w.players[PLAYER]?.stats.basesCaptured ?? 0) === 0 && mine(w, PLAYER, 'shade_agent').length >= 2,
      text: 'Agents capture a planted base when its guards are elsewhere. Lure the army out with Rangers, then send them in.',
    },
  ],
  objectives: [
    obj('win', 'Eliminate the Crown', (w) => w.players[ENEMY]?.eliminated === true),
    obj('citadel', 'Reach Citadel tier', (w, p) => topTier(w, p) >= 4, { optional: true }),
    obj('capture', 'Capture an enemy base', (w, p) => (w.players[p]?.stats.basesCaptured ?? 0) >= 1, { optional: true }),
    obj('camps', 'Clear three neutral camps', (w) => clearedCamps(w) >= 3, { optional: true }),
  ],
  setup: () => undefined,
  failure: (w, p) => (lostAllBases(w, p) ? 'Your last Siege Corps fell. The Crown holds the valley.' : null),
};

export const MISSIONS: Mission[] = [firstRoots, theRaid, citadelWar];

export function missionById(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}
