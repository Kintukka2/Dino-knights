# Dino Knights

A real-time strategy game: **Command & Conquer with dinosaur-mounted knights.** You start with one
enormous dinosaur, walk it to a good spot near a resource, plant it as your base, upgrade it, and
raid and capture other bases. Three realms (Crown, Horde, Marsh Lords) share one roster of ten
dinosaur units.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # simulation + asset tests
npm run build      # typecheck + production build into dist/
```

URL options: `?realm=crown|horde|marsh` (your realm), `?enemy=...`, `?seed=1234`.

### Controls

| Input | Action |
|---|---|
| Left-click / drag | Select / box-select |
| Right-click | Move |
| WASD, arrows, middle-drag | Pan |
| Wheel | Zoom |
| `B` | Jump to your base |
| `P` / `U` / `X` | Siege Corps: plant / upgrade / pack up |

## How it is built

- `src/sim/` is a **deterministic simulation** (fixed 20 ticks/s, integer milli-tile positions, seeded
  RNG, no rendering or wall-clock time). A seed plus the command log reproduces a game exactly; this
  is what makes replays, save/load, headless AI-vs-AI balancing and later multiplayer possible.
- `src/data/defs.ts` holds all unit and base-tier data. Adding a unit means adding an entry and art.
- `src/render/` is PixiJS (WebGL). It only reads sim state, interpolating between ticks.
- `src/input.ts` and `src/ui/hud.ts` turn player input into **commands**; they never touch sim state.

See [docs/DESIGN.md](docs/DESIGN.md) for the full design and roadmap.

## Art pipeline

All art is generated, then committed. The game never calls an image API at runtime.

- `tools/sprites/manifest.json`: style block, realm looks (livery + wear), unit descriptions, prompts.
- `tools/sprites/gen.py`: Gemini image generation with magenta chroma-key. Needs `GEMINI_API_KEY`.
  - `python3 tools/sprites/gen.py <unit> <realm> --tag _v3` generates one sprite (**one billed image**).
  - `--master <raw.png>` re-skins an approved sprite for another realm (locks pose and silhouette).
  - `--upgrade "<text>"` redraws a previous tier changing only the structure on the creature's back.
  - `--attempts` caps background retries (default 1) so credits are never spent silently.
- `scripts/sync-assets.mjs` indexes `assets/` (highest `_vN` per unit wins) and copies finals into
  `public/`. It runs automatically before `dev`, `build`, `test` and `typecheck`.
- Portraits are made outside this pipeline. Drop them in `assets/portraits/` as `<unit>_<realm>.png`.
