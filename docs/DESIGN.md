# Dino Knights: design

## Pillars

1. **Plant your base.** You begin with one Siege Corps Brachiosaurus. Where you plant it, and when you
   pick it up and move it, is the opening game.
2. **Capture over destroy.** Shade Agents can infiltrate and flip buildings; a flipped Keep eliminates a base.
3. **Three layers.** Land, water (amphibious units) and air, each with its own movement rules.
4. **Gritty, painted world.** Vintage oil-painting fantasy art; the Horde is the grittiest realm.

## Realms

| Realm | Feel | Palette |
|---|---|---|
| The Crown | Royal, disciplined, defensive, polished plate | Royal blue, silver, gold |
| The Horde | Savage raiders, blackened spiked iron, fur, bone | Crimson, rust, black |
| The Marsh Lords | Cunning swamp hunters, leather, bone, moss | Teal, moss green, leather |

## Units (all realms share the roster)

| Unit | Dinosaur | Role | Layer |
|---|---|---|---|
| Tyrant Rider | Tyrannosaurus | Shock cavalry | Land |
| Flanker | Raptor | Fast raider | Land |
| Breacher | Triceratops | Wall breaker | Land |
| Royal Guard | Allosaurus | Elite defender | Land |
| Skyback | Pteranodon | Aerial scout | Air |
| Powderback | Ankylosaurus | Mobile artillery | Land |
| Marsh Ranger | Plesiosaurus | Amphibious raider | Amphibious |
| Shade Agents | Velociraptor | Infiltrator | Land |
| River Reaper | Spinosaurus | Coastal heavy cavalry | Amphibious |
| Siege Corps | Brachiosaurus | Base carrier | Land |

## The base dinosaur

The Siege Corps unit is also your base. It has four tiers, Outpost, Keep, Fortress and Citadel, each a
bigger structure on the same animal. Planting takes 3 seconds. A planted base harvests resource nodes
within its build radius, and the radius and income grow with the tier. It can be packed up and moved.

## Architecture

- **Simulation** (`src/sim`): fixed 20 Hz, integer milli-tile coordinates, `Rng` (mulberry32), no
  `Math.random`, no trig in anything that feeds state (engines differ on `Math.sin`). `hashWorld` gives a
  state hash; tests assert equal seeds and commands give equal hashes.
- **Commands** are the only way to change the world: `move`, `plant`, `unplant`, `upgrade`. The sim
  validates ownership and rules, so the UI cannot cheat. `Game.log` records every command with its tick.
- **Pathfinding**: A* over the tile grid, 8-way, no corner cutting, with a deterministic heap tiebreak.
  Land, amphibious and air layers.
- **Rendering**: PixiJS, reads sim state only, interpolates between ticks.
- **Content** is data: `src/data/defs.ts` (units, tiers) and the asset index built from `assets/`.

## Status

Done: deterministic core, map generation, A* pathfinding, base plant/upgrade/pack-up, resource income,
selection and move orders, all ten units and four base tiers rendered in all three realms, HUD.

Known gaps (the honest list):
- No unit-to-unit avoidance: groups stack when they arrive at the same point.
- No combat yet. Attack stats and abilities are declared in the data but not simulated.
- No fog of war, minimap, unit production, or enemy AI.
- Only one resource loop (passive harvesting by the planted base); no harvesters.
- Terrain is flat placeholder colour tiles. Resource nodes are simple shapes.
- Numbers in `defs.ts` are first-pass placeholders awaiting headless balance runs.

## Roadmap

1. Unit collision and steering; formation movement.
2. Combat: targeting, attack, armor types and counters, health, death.
3. Production: buildings per tier, unit queues, population cap.
4. Fog of war and minimap.
5. Capture mechanic (Shade Agents) and base elimination / win condition.
6. Enemy AI with build orders, scouting, harassment and waves.
7. Realm-specific tech, abilities (charge, cloak, bombing run), audio, polish.
8. Campaign, map generator options, replays UI, optional multiplayer on the deterministic core.
