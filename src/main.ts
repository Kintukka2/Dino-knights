// Pixi's default shader setup uses new Function(); this entry swaps in CSP-safe code so the game
// also runs in locked-down frames that forbid eval.
import 'pixi.js/unsafe-eval';
import { Game } from './game';
import { attachInput } from './input';
import { GameRenderer } from './render/renderer';
import { Hud } from './ui/hud';
import { toTiles } from './sim/core';
import { UNITS, type Realm } from './data/defs';

const REALM_IDS: Realm[] = ['crown', 'horde', 'marsh'];

function parseRealm(v: string | null, fallback: Realm): Realm {
  return REALM_IDS.includes(v as Realm) ? (v as Realm) : fallback;
}

async function boot(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const playerRealm = parseRealm(params.get('realm'), 'crown');
  const defaultEnemy = REALM_IDS[(REALM_IDS.indexOf(playerRealm) + 1) % REALM_IDS.length] as Realm;
  const enemyRealm = parseRealm(params.get('enemy'), defaultEnemy);
  const seed = Number(params.get('seed')) || 2024;

  const game = new Game(seed, playerRealm, enemyRealm);
  const view = new GameRenderer();
  await view.init();
  await view.loadAssets([playerRealm, enemyRealm]);
  view.buildTerrain(game);

  const base = [...game.world.entities.values()].find((e) => e.owner === game.localPlayer && UNITS[e.defId]?.isCarrier);
  if (base) {
    view.centerOnTile(toTiles(base.x), toTiles(base.y), game);
    game.selected.add(base.id);
  }

  const hud = new Hud(game);
  const input = attachInput(game, view);

  view.app.ticker.add((ticker) => {
    const dt = ticker.deltaMS;
    input.update(dt);
    game.update(dt);
    view.render(game, performance.now());
    hud.update();
  });

  // Handy for debugging and automated checks.
  Object.assign(window, { __game: game, __view: view });
}

boot().catch((err) => {
  console.error(err);
  const pre = document.createElement('pre');
  pre.style.cssText = 'color:#f0b0a0;padding:16px;white-space:pre-wrap';
  pre.textContent = `Failed to start: ${err instanceof Error ? err.stack ?? err.message : String(err)}`;
  document.body.append(pre);
});
