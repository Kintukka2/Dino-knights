# Voice and copy rules

Every string a player reads (menus, tooltips, mission text, errors, credits) follows this. It is adapted from
anti-slop style rules and plain-language guidelines.

## Tone

Grave, dry, a little wry. The narrator is a quartermaster who has seen too many campaigns. Short sentences.
We respect the player's time and intelligence. Dinosaurs are treated as livestock that happens to be terrifying.

## Rules

1. **Say the specific thing.** "Needs 200 feed and 150 iron" beats "Not enough resources".
2. **No hype.** Banned: epic, legendary, ultimate, unleash, forge your destiny, dominate, immersive, revolutionary,
   next-gen, "like never before", "embark on". Also banned: exclamation marks in UI chrome.
3. **No invented numbers.** A number on screen comes from game data or the live game. Never write "10,000 players".
4. **Lead with the verb on buttons.** "Plant base", "Start skirmish", "Train Flanker". Two words when possible.
5. **Errors say what happened and what to do.** "Can't plant here: the ground is water. Move onto open grass."
6. **One idea per sentence, one sentence per tooltip line.** Tooltips: name, one-sentence role, stat rows, hotkey.
7. **Plain words.** "Use", not "utilize". "Start", not "commence". No filler openings ("Welcome to...", "In this game...").
8. **Don't explain the joke, and don't make one on every screen.** One dry line per major screen is plenty.
9. **Same thing, same name, everywhere.** Feed, Iron, Outpost, Keep, Fortress, Citadel, Siege Corps, planted,
   pack up. Do not alternate with synonyms.
10. **Respect the sign-off.** No "Good luck!" or "Have fun!". Let the screen end.

## Examples

| Instead of | Write |
|---|---|
| Welcome to Dino Knights, the ultimate dinosaur strategy experience! | Plant a fortress on a dinosaur. Take theirs. |
| Oops! Something went wrong. | The save could not be read. Start a new game. |
| You don't have enough resources to do that. | Needs 400 feed and 350 iron. You have 380 feed. |
| Unleash devastating firepower! | Shells splash 1.8 tiles. Cannot fire at flyers. |
| Victory! You are the champion! | Victory. Their last Siege Corps fell at 14:32. |
| Defeat. Better luck next time! | Defeat. Your last base fell at 09:10. |

## Pieces of copy with a fixed home

- Game title: **Dino Knights**. Tagline: "Plant a fortress on a dinosaur. Take theirs."
- Realm taglines live in `src/data/defs.ts` (`REALMS`).
- Unit blurbs live in `src/data/defs.ts` (`UNITS[id].blurb`). Don't rewrite them in UI code.
