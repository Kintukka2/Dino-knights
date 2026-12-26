# DESIGN.md: Dino Knights UI direction

Read this before touching anything under `src/ui`, `src/render`, or the HTML. Copy rules are in `docs/VOICE.md`.

## The idea

The interface is a **war table in a field tent**: dark oiled wood, worn parchment, brass and iron fittings,
candlelight. It is a tool a general uses under pressure, so it is calm, dense and legible. The painted art
(1970s fantasy book covers) is the star; the interface frames it and stays out of its way.

Not a sci-fi HUD. No glassmorphism, no neon, no glowing gradients, no emoji, no stock "game UI" chrome.

## Foundations

**Colour.** All colour comes from `src/ui/styles/tokens.css`. Never hard-code a hex in a component.

| Role | Token | Value |
|---|---|---|
| Table (page background) | `--bg-0` / `--bg-1` | `#0e0b07` / `#17120a` |
| Panel surface | `--panel` / `--panel-2` | `#1d160c` / `#261d10` |
| Panel edge | `--edge` / `--edge-hi` | `#4a3822` / `#7a5f35` |
| Parchment (text) | `--ink` / `--ink-dim` / `--ink-faint` | `#ecdfbd` / `#b3a37f` / `#7d7155` |
| Brass (primary accent) | `--brass` / `--brass-hi` | `#b18a49` / `#d9b46a` |
| Danger / success / info | `--danger` `--ok` `--info` | `#c4452f` `#6bbf4a` `#5a8fb5` |
| Realm accent | `--realm` / `--realm-hi` / `--realm-dim` | set by `[data-realm="crown\|horde\|marsh"]` |

Realm accents: Crown blue `#3a63b8`, Horde crimson `#b23a2a`, Marsh teal `#2c8a80`. Set `data-realm` on an
ancestor and every component re-themes. In menus the page uses the player's chosen realm; in the codex it
follows the realm toggle.

**Type.** Three families, all bundled locally (OFL licence, via `@fontsource`). No other fonts.
- Display: **Cinzel** 600/700. Titles, buttons, section heads, unit names. Uppercase with +0.06em tracking
  for buttons and small caps-style labels, normal case for large titles.
- Body: **Crimson Pro** 400/600 and 400 italic. Descriptions, tooltips, flavour text. 16px base, 1.45 line height.
- Numerals and data: **Fira Code** 400/500 with `font-variant-numeric: tabular-nums`. Resources, stats, timers, hotkeys.
Scale: 11 / 13 / 15 / 17 / 22 / 30 / 44 / 64 px. Nothing smaller than 11px, and 11px only for hotkey badges.

**Space and shape.** 4px base grid; gaps 4/8/12/16/24/32. Corners are **chamfered, not rounded**: use
`clip-path: polygon(...)` with a 6px cut on panels and buttons (`.chamfer` utility in tokens.css), 3px
radius on inputs. Borders are 1px `--edge` with a 1px inset highlight on top (`box-shadow: inset 0 1px 0 #ffffff14`).
Panels get a faint paper grain from layered CSS gradients (no image files).

**Depth.** Real shadows only: `0 8px 24px #000a` for floating layers, `0 1px 0 #000` under rows. Never blur the
game canvas behind a menu except with a flat dark scrim (`#0008`).

**Motion.** 120ms for hover/press, 220ms for panels, 480ms for screen changes, all `cubic-bezier(.2,.7,.2,1)`.
Allowed: fade, 8px slide, brass shimmer sweep on the primary button, a slow ember drift on the title screen,
number tick-ups. Not allowed: bounce, spin, anything looping on a control the player is using.
Honour `prefers-reduced-motion`: drop to opacity-only.

**Sound.** Every control makes a quiet sound: hover tick, click, confirm, back, error (`audio.ui(...)`).

**Icons.** Inline SVG from `bootstrap-icons` (MIT) and `@fortawesome/fontawesome-free` solid (icons CC BY 4.0,
credited on the Credits screen). One `icon(name)` helper in `src/ui/kit/icons.ts` returns an SVG string sized `1.25em`
with `currentColor`. Unit and ability icons come from cropped sprite art, not from icon fonts.

## Layout

- **Menus** are centred on a dark table with a painted backdrop (realm portrait, slow Ken Burns, 40% scrim).
  Max content width 1120px. One primary action per screen, brass-filled; everything else is outlined.
- **In-game HUD** keeps the map visible: top bar (resources, population, game clock), bottom-left minimap,
  bottom-centre selection + command card, right-edge alert feed, top-left objectives. Panels sit on a
  common 12px margin. Command card is a 5x2 grid of 64x80px buttons with name, cost and hotkey badge.
- Minimum supported viewport 1100x680. Everything scales with `--ui-scale` (0.8 to 1.4, a setting).

## Components (the kit)

`src/ui/kit` exports: `h()` DOM helper, `icon()`, `Button` (primary, secondary, ghost, danger, icon),
`Panel`, `Tabs`, `Slider`, `Toggle`, `Select`, `Card` (realm and unit cards with shimmer border on hover),
`Modal`, `Tooltip` (rich: title, body, stat rows, hotkey), `Toast`, `ProgressBar`, `StatBar`, `Badge`, `Kbd`.
Rules: every interactive element is keyboard reachable with a visible 2px brass focus ring; hit targets are at
least 32px; hover and press states exist for every button; disabled states say why in a tooltip.

## Pattern credits

Token-first theming and composable primitives follow shadcn/ui's approach; the border shimmer follows Magic UI's
"border beam" idea; the dense tool-panel layout takes cues from ComfyUI and the Stable Diffusion web UI. We take
patterns only. We copy no code from GPL or AGPL projects.
