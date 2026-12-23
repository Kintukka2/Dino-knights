// Pixi's default shader setup uses new Function(); this entry swaps in CSP-safe code so the game
// also runs in locked-down frames that forbid eval.
import 'pixi.js/unsafe-eval';
import './ui/styles/tokens.css';
import { MAP_DIMENSIONS, MAX_OPPONENTS, sideRealms, type AppHooks, type GameConfig, type GameSummary } from './app/config';
import { showBriefing } from './app/briefing';
import { MusicDirector } from './app/director';
import { audio } from './audio';
import { MISSIONS, missionById } from './campaign/missions';
import type { Mission } from './campaign/types';
import artIndexJson from './data/artIndex.json';
import assetIndexJson from './data/assetIndex.json';
import { DEFAULT_CONFIG } from './app/config';
import type { Realm } from './data/defs';
import { Game, type LoggedCommand } from './game';
import { attachInput, type InputHandle } from './input';
import { GameRenderer } from './render/renderer';
import { createAi } from './sim/ai';
import { toTiles } from './sim/core';
import { warbandRealm } from './sim/world';
import { isCompact, settings } from './ui/kit';
import { mountShell, type Shell, type ShellServices } from './ui/app-shell';
import { createHotkeys, mountHud, type Hud, type HudServices } from './ui/hud';

const BASE = import.meta.env.BASE_URL;
const REALM_IDS: Realm[] = ['crown', 'horde', 'marsh'];
const CAMPAIGN_KEY = 'dino-knights.campaign.v1';

interface AssetIndex {
  units: Record<string, Record<string, string>>;
  tiers: Record<string, Record<string, string>>;
  portraits: Record<string, Record<string, string>>;
}
const assets = assetIndexJson as AssetIndex;
const art = artIndexJson as unknown as Record<string, Record<string, string>>;

// ---- campaign progress -------------------------------------------------------------------

function loadProgress(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(CAMPAIGN_KEY) ?? '{}') as { completed?: unknown };
    return Array.isArray(raw.completed) ? raw.completed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function saveProgress(done: string[]): void {
  try {
    localStorage.setItem(CAMPAIGN_KEY, JSON.stringify({ completed: done }));
  } catch {
    /* storage may be unavailable in a sandboxed frame; progress then lasts for the session */
  }
}

// ---- session -----------------------------------------------------------------------------

interface Session {
  game: Game;
  view: GameRenderer;
  hud: Hud;
  input: InputHandle;
  director: MusicDirector;
  unsubs: (() => void)[];
  ticker: (t: { deltaMS: number }) => void;
  mission: Mission | undefined;
  config: GameConfig;
  /** the log of the game being watched or played, kept for replay */
  log: LoggedCommand[];
  isReplay: boolean;
}

let session: Session | null = null;
let shell: Shell;
let completed = loadProgress();
let lastFinished: { config: GameConfig; mission: Mission | undefined; log: LoggedCommand[] } | null = null;

const gameRoot = (): HTMLElement => document.getElementById('game-root') as HTMLElement;
const hudRoot = (): HTMLElement => document.getElementById('hud-root') as HTMLElement;
const boot = (): HTMLElement | null => document.getElementById('boot');

function setLoading(text: string | null): void {
  const el = boot();
  if (!el) return;
  if (text === null) el.classList.add('gone');
  else {
    el.textContent = text;
    el.classList.remove('gone');
  }
}

const services: ShellServices = {
  audio,
  portraitFor: (unit, realm) => {
    const f = assets.portraits[unit]?.[realm];
    return f ? `${BASE}portraits/${f}` : null;
  },
  spriteFor: (unit, realm) => {
    const f = assets.units[unit]?.[realm];
    return f ? `${BASE}sprites/${f}` : null;
  },
  tierSpriteFor: (tier, realm) => {
    const f = assets.tiers[realm]?.[String(tier)];
    return f ? `${BASE}sprites/${f}` : null;
  },
  artFor: (name) => {
    for (const group of ['ui', 'terrain', 'decor']) {
      const p = art[group]?.[name];
      if (p) return `${BASE}${p}`;
    }
    return null;
  },
  missions: [],
};

function refreshMissions(): void {
  services.missions.length = 0;
  MISSIONS.forEach((m, i) => {
    services.missions.push({
      id: m.id, title: m.title, realm: m.realm, blurb: m.blurb,
      objectives: m.objectives.filter((o) => !o.hidden).map((o) => o.text),
      locked: i > 0 && !completed.includes((MISSIONS[i - 1] as Mission).id),
      completed: completed.includes(m.id),
    });
  });
}

// ---- game lifecycle ----------------------------------------------------------------------

function stopGame(): void {
  const s = session;
  if (!s) return;
  session = null;
  s.view.app.ticker.remove(s.ticker as never);
  s.unsubs.forEach((u) => u());
  s.input.dispose();
  s.hud.dispose();
  try {
    s.view.app.destroy(true, { children: true });
  } catch {
    /* a failed teardown must not block the next game */
  }
  gameRoot().replaceChildren();
  hudRoot().replaceChildren();
  audio.setAmbient('none');
}

function viewInfo(game: Game, view: GameRenderer): { cx: number; cy: number; radius: number; localPlayer: number } {
  const r = view.viewRectTiles();
  return { cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2, radius: Math.max(r.x1 - r.x0, r.y1 - r.y0) / 2 + 4, localPlayer: game.localPlayer };
}

interface StartOptions {
  config?: Partial<GameConfig>;
  mission?: Mission;
  replay?: LoggedCommand[];
  fromConfig?: GameConfig;
}

async function startGame(opts: StartOptions): Promise<void> {
  stopGame();
  shell.show('none');
  shell.hideGameOver();
  shell.hidePause();
  setLoading('Preparing the field');
  audio.unlock();
  const game = new Game({
    config: opts.fromConfig ?? opts.config,
    mission: opts.mission,
    aiFactory: createAi,
    replay: opts.replay,
  });
  const sides = sideRealms(game.config);
  const realms: Realm[] = [...new Set(game.config.neutrals ? [...sides, warbandRealm(sides)] : sides)];

  const view = new GameRenderer();
  await view.init();
  gameRoot().appendChild(view.app.canvas);
  await view.loadAssets(realms, { art: true });
  view.buildTerrain(game);

  game.camera = {
    centerOnTile: (x, y) => view.glideToTile(x, y),
    viewRectTiles: () => view.viewRectTiles(),
    get zoom() {
      return view.zoom;
    },
  };
  const home = game.carriers()[0];
  if (isCompact()) view.zoom = 0.5;
  if (home) {
    view.centerOnTile(toTiles(home.x), toTiles(home.y), game);
    if (!game.isReplay) game.selected.add(home.id);
  }
  game.speed = game.isReplay ? 4 : settings.get().defaultSpeed;

  const centre = (x: number, y: number): void => view.glideToTile(x, y);
  const hudServices: HudServices = {
    audio,
    spriteFor: services.spriteFor,
    portraitFor: services.portraitFor,
    tierSpriteFor: (realm, tier) => services.tierSpriteFor?.(tier, realm) ?? null,
    onMenu: () => pause(),
    onSurrender: () => game.issue({ type: 'resign', player: game.localPlayer }),
    showCursorMode: (mode) => {
      view.app.canvas.style.cursor = mode === 'none' ? 'default' : 'crosshair';
    },
  };
  const hud = mountHud(hudRoot(), game, hudServices);
  const hotkeys = createHotkeys(game, { centerOnTile: centre });
  const director = new MusicDirector(game, audio);
  const paused = (): boolean => game.paused;
  const input = attachInput(game, view, {
    hotkeys: {
      onKeyDown: (ev) => {
        if (hotkeys.onKeyDown(ev)) return true;
        if (ev.key === 'Escape') {
          pause();
          return true;
        }
        return false;
      },
      onKeyUp: (ev) => hotkeys.onKeyUp(ev),
    },
    edgeScroll: () => settings.get().edgeScroll,
    onCursor: (c) => {
      view.app.canvas.style.cursor = c;
    },
    blocked: paused,
  });

  const unsubs: (() => void)[] = [];
  unsubs.push(
    game.onEvents((events) => {
      view.handleEvents(events);
      audio.handleEvents(events, viewInfo(game, view));
      director.onEvents(events);
    }),
  );
  unsubs.push(game.onGameOver((summary) => onGameOver(game, summary)));
  game.toast = (m, k) => shell.toast(m, k);

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ticker = (t: { deltaMS: number }): void => {
    const dt = t.deltaMS;
    input.update(dt);
    game.update(dt);
    view.harvest.still = settings.get().reducedMotion || calm.matches;
    view.render(game, performance.now());
    hud.update(performance.now());
    director.update(performance.now());
  };
  view.app.ticker.add(ticker as never);

  session = {
    game, view, hud, input, director, unsubs, ticker, mission: opts.mission, config: game.config,
    log: game.isReplay ? (opts.replay ?? []) : game.log, isReplay: game.isReplay,
  };
  Object.assign(window, { __dk: { game, view } });

  audio.setAmbient(game.localRealm === 'marsh' ? 'swamp' : 'grass');
  director.force('peace');
  setLoading(null);
}

function pause(): void {
  const s = session;
  if (!s || s.game.world.over || s.game.paused) return;
  s.game.paused = true;
  shell.showPause();
  audio.ui('open');
}

function onGameOver(game: Game, summary: GameSummary): void {
  const s = session;
  if (!s) return;
  const won = summary.outcome === 'victory';
  s.director.force(won ? 'victory' : 'defeat');
  audio.ui(won ? 'victory' : 'defeat');
  lastFinished = { config: game.config, mission: s.mission, log: game.isReplay ? s.log : [...game.log] };
  const mission = s.mission;
  if (won && mission && !game.isReplay && !completed.includes(mission.id)) {
    completed = [...completed, mission.id];
    saveProgress(completed);
    refreshMissions();
  }
  window.setTimeout(() => {
    if (session !== s) return;
    if (won && mission && !game.isReplay) {
      showBriefing({ mission, art: services.artFor(`mission${MISSIONS.indexOf(mission) + 1}`), mode: 'outro', onContinue: () => shell.showGameOver(summary) });
    } else {
      shell.showGameOver(summary);
    }
  }, 1800);
}

// ---- app hooks ---------------------------------------------------------------------------

const hooks: AppHooks = {
  startSkirmish: (config) => void startGame({ config }),
  startMission: (id) => {
    const mission = missionById(id);
    if (!mission) return;
    showBriefing({
      mission,
      art: services.artFor(`mission${MISSIONS.indexOf(mission) + 1}`),
      mode: 'intro',
      onContinue: () => void startGame({ mission }),
      onCancel: () => shell.show('campaign'),
    });
  },
  resume: () => {
    const s = session;
    if (!s) return;
    shell.hidePause();
    s.game.paused = false;
    audio.ui('close');
  },
  restart: () => {
    const s = session ?? null;
    const last = s ? { config: s.config, mission: s.mission } : lastFinished;
    if (!last) return;
    void startGame({ fromConfig: last.config, mission: last.mission });
  },
  quitToMenu: () => {
    stopGame();
    shell.hidePause();
    shell.hideGameOver();
    shell.show('title');
    audio.setMusic('menu', 'crown');
  },
  watchReplay: () => {
    const last = session && session.game.world.over ? { config: session.config, mission: session.mission, log: session.isReplay ? session.log : [...session.game.log] } : lastFinished;
    if (!last) return;
    void startGame({ fromConfig: last.config, mission: last.mission, replay: last.log });
  },
};

// ---- boot --------------------------------------------------------------------------------

function parseQuick(): Partial<GameConfig> | null {
  const q = new URLSearchParams(window.location.search);
  if (!q.has('quick')) return null;
  const realm = (v: string | null, d: Realm): Realm => (REALM_IDS.includes(v as Realm) ? (v as Realm) : d);
  const player = realm(q.get('realm'), 'crown');
  const next = (i: number): Realm => REALM_IDS[(REALM_IDS.indexOf(player) + i) % 3] as Realm;
  const named = (q.get('enemy') ?? '').split(',').filter(Boolean);
  const count = Math.max(1, Math.min(MAX_OPPONENTS, Number(q.get('opponents')) || named.length));
  const foes = Array.from({ length: count }, (_, i) => realm(named[i] ?? null, next(i + 1)));
  const sizes = Object.keys(MAP_DIMENSIONS);
  const diff = q.get('difficulty');
  return {
    mode: 'skirmish',
    seed: Number(q.get('seed')) || DEFAULT_CONFIG.seed,
    playerRealm: player,
    enemyRealm: foes[0] as Realm,
    extraEnemies: foes.slice(1),
    difficulty: diff === 'recruit' || diff === 'tyrant' ? diff : 'warlord',
    mapSize: sizes.includes(q.get('size') ?? '') ? (q.get('size') as GameConfig['mapSize']) : 'medium',
    fog: q.get('fog') !== '0',
    neutrals: q.get('neutrals') !== '0',
  };
}

async function main(): Promise<void> {
  refreshMissions();
  const root = document.getElementById('ui-root') as HTMLElement;
  shell = mountShell(root, hooks, services);

  // Browsers only allow sound after a gesture.
  const unlock = (): void => {
    audio.unlock();
  };
  // On touch screens only the end of a tap counts as a gesture, so keep listening past pointerdown.
  const finish = (): void => {
    unlock();
    window.removeEventListener('pointerdown', unlock);
    for (const ev of ['touchend', 'click', 'keydown']) window.removeEventListener(ev, finish);
  };
  window.addEventListener('pointerdown', unlock);
  for (const ev of ['touchend', 'click', 'keydown']) window.addEventListener(ev, finish);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
      audio.suspend();
    } else audio.resume();
  });

  const quick = parseQuick();
  if (quick) {
    await startGame({ config: quick });
  } else {
    shell.show('title');
    audio.setMusic('menu', 'crown');
  }
  await document.fonts?.ready;
  setLoading(null);
  Object.assign(window, { __dkShell: shell, __dkHooks: hooks });
}

main().catch((err) => {
  console.error(err);
  setLoading(null);
  const pre = document.createElement('pre');
  pre.style.cssText = 'color:#f0b0a0;padding:16px;white-space:pre-wrap;position:fixed;inset:0;background:#0e0b07;z-index:200';
  pre.textContent = `Dino Knights could not start.\n\n${err instanceof Error ? (err.stack ?? err.message) : String(err)}`;
  document.body.append(pre);
});
