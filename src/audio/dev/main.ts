import { audio, audioDebug } from '../index';
import type { MusicMode, UiSound } from '../index';
import type { SimEvent } from '../../sim/events';
import { UNITS, type Realm } from '../../data/defs';
import { buildGraph } from '../graph';
import { trackFor, VOICE_FAMILY, familyFor, type VoiceFamily } from '../logic';
import { makeNoise, playVoice, SFX, UI, type Synth } from '../synth';
import { scheduleTrackBars } from '../music';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const view = { cx: 50, cy: 50, radius: 20, localPlayer: 0 };
const log = (s: string) => { $('log').textContent += s + '\n'; };
const btn = (parent: HTMLElement, label: string, fn: () => void, cls = ''): HTMLButtonElement => {
  const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls;
  b.addEventListener('click', () => { audio.unlock(); try { fn(); } catch (e) { log('ERR ' + label + ': ' + String(e)); } });
  parent.appendChild(b); return b;
};
window.addEventListener('error', (e) => log('window error: ' + e.message));

// volumes
for (const k of ['master', 'sfx', 'music', 'ambient'] as const) {
  const l = document.createElement('label'); l.textContent = k + ' ';
  const i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.01'; i.value = String(audio.volumes[k]);
  i.addEventListener('input', () => { audio.unlock(); audio.setVolumes({ [k]: Number(i.value) }); });
  l.appendChild(i); $('vols').appendChild(l);
}

const UIS: UiSound[] = ['hover', 'click', 'confirm', 'back', 'error', 'open', 'close', 'tab', 'toggle', 'tick', 'notify', 'upgrade', 'victory', 'defeat'];
for (const n of UIS) btn($('ui'), n, () => audio.ui(n));
for (const id of Object.keys(UNITS)) btn($('voices'), `${id} (${familyFor(id)})`, () => audio.voice(id, ($('vkind') as HTMLSelectElement).value as 'select'));

const at = (dx = 0, dy = 0) => ({ x: 50 + dx, y: 50 + dy });
const EV: Record<string, SimEvent> = {
  'attack: sword (flanker)': { type: 'attack', attacker: 1, target: 2, defId: 'flanker', owner: 0, ...at(), tx: 51, ty: 50, ranged: false, splash: false },
  'attack: lance (royal_guard)': { type: 'attack', attacker: 1, target: 2, defId: 'royal_guard', owner: 0, ...at(), tx: 51, ty: 50, ranged: false, splash: false },
  'attack: claw (tyrant_rider)': { type: 'attack', attacker: 1, target: 2, defId: 'tyrant_rider', owner: 0, ...at(), tx: 51, ty: 50, ranged: false, splash: false },
  'attack: arrows (ranged)': { type: 'attack', attacker: 1, target: 2, defId: 'marsh_ranger', owner: 0, ...at(), tx: 56, ty: 50, ranged: true, splash: false },
  'attack: cannon (powderback)': { type: 'attack', attacker: 1, target: 2, defId: 'powderback', owner: 0, ...at(), tx: 58, ty: 50, ranged: true, splash: true },
  'hit: light': { type: 'hit', target: 1, owner: 1, ...at(), amount: 12, killed: false, structure: false },
  'hit: heavy': { type: 'hit', target: 1, owner: 1, ...at(), amount: 45, killed: false, structure: false },
  'hit: structure': { type: 'hit', target: 1, owner: 1, ...at(), amount: 30, killed: false, structure: true },
  'death: unit': { type: 'death', id: 1, defId: 'breacher', owner: 1, ...at(), structure: false },
  'death: structure': { type: 'death', id: 1, defId: 'base', owner: 1, ...at(), structure: true },
  plantStart: { type: 'plantStart', id: 1, owner: 0, ...at() },
  planted: { type: 'planted', id: 1, owner: 0, ...at(), tier: 1 },
  unplantStart: { type: 'unplantStart', id: 1, owner: 0, ...at() },
  'upgraded t2 (timber)': { type: 'upgraded', id: 1, owner: 0, ...at(), tier: 2 },
  'upgraded t3 (stone)': { type: 'upgraded', id: 1, owner: 0, ...at(), tier: 3 },
  trained: { type: 'trained', id: 1, baseId: 2, defId: 'siege_corps', owner: 0, ...at() },
  captureStart: { type: 'captureStart', target: 1, owner: 1, ...at() },
  captured: { type: 'captured', target: 1, from: 0, to: 1, ...at() },
  'harvest feed': { type: 'harvest', owner: 0, kind: 'feed', amount: 5, ...at(6, 0) },
  'harvest iron': { type: 'harvest', owner: 0, kind: 'iron', amount: 5, ...at(-6, 0) },
  nodeDepleted: { type: 'nodeDepleted', x: 55, y: 50, kind: 'iron' },
  bounty: { type: 'bounty', owner: 0, feed: 10, iron: 5, ...at() },
  'alert: base-attacked': { type: 'alert', owner: 0, kind: 'base-attacked', ...at() },
  'alert: unit-attacked': { type: 'alert', owner: 0, kind: 'unit-attacked', ...at() },
  'alert: enemy-spotted': { type: 'alert', owner: 0, kind: 'enemy-spotted', ...at() },
  'alert: cant-afford': { type: 'alert', owner: 0, kind: 'cant-afford', ...at() },
  command: { type: 'command', owner: 0, kind: 'move', ...at(), ids: [1] },
  eliminated: { type: 'eliminated', player: 1 },
};
for (const [n, e] of Object.entries(EV)) btn($('events'), n, () => audio.handleEvents([e], view));
$('storm').addEventListener('click', () => {
  audio.unlock();
  const evs: SimEvent[] = [];
  for (let i = 0; i < 30; i++) {
    evs.push({ type: 'hit', target: i, owner: 1, x: 44 + (i % 12), y: 46 + (i % 7), amount: 8 + (i % 5) * 9, killed: false, structure: i % 9 === 0 });
    evs.push({ type: 'attack', attacker: i, target: 99, defId: i % 4 === 0 ? 'powderback' : 'flanker', owner: 1, x: 44 + (i % 12), y: 46 + (i % 7), tx: 52, ty: 50, ranged: i % 4 === 0, splash: i % 4 === 0 });
  }
  audio.handleEvents(evs, view);
});
$('baseAlertSpam').addEventListener('click', () => {
  audio.unlock();
  for (let i = 0; i < 10; i++) setTimeout(() => audio.handleEvents([EV['alert: base-attacked']!], view), i * 700);
});

const MODES: MusicMode[] = ['off', 'menu', 'peace', 'tension', 'battle', 'victory', 'defeat'];
const mbtns: HTMLButtonElement[] = [];
for (const m of MODES) mbtns.push(btn($('music'), m, () => {
  audio.setMusic(m, ($('realm') as HTMLSelectElement).value as Realm);
  mbtns.forEach((b) => b.classList.toggle('on', b.textContent === m));
}));
for (const a of ['grass', 'swamp', 'wind', 'none'] as const) btn($('ambient'), a, () => audio.setAmbient(a));

// live meter
const buf = new Float32Array(1024);
let hold = 0;
function frame() {
  const an = audioDebug.graph?.analyser;
  if (an) {
    an.getFloatTimeDomainData(buf);
    let p = 0; for (const v of buf) p = Math.max(p, Math.abs(v));
    hold = Math.max(p, hold * 0.97);
    $('meterbar').style.width = Math.min(100, hold * 100) + '%';
    $('peak').textContent = (hold > 0 ? (20 * Math.log10(hold)).toFixed(1) : '-inf') + ' dBFS';
  }
  requestAnimationFrame(frame);
}
frame();

// ---- offline measurement (same graph as the live engine, master=0.8 default volumes) ----
async function renderOne(dur: number, build: (s: Synth, dest: AudioNode) => void) {
  const sr = 44100;
  const ctx = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
  const g = buildGraph(ctx, { master: 0.8, sfx: 0.85, music: 0.5, ambient: 0.6 });
  const s: Synth = { ctx, noise: makeNoise(ctx) };
  build(s, g.sfx);
  const out = await ctx.startRendering();
  let peak = 0, sum = 0, n = 0;
  for (let c = 0; c < out.numberOfChannels; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]!); if (a > peak) peak = a; sum += d[i]! * d[i]!; n++; } }
  return { peak, rms: Math.sqrt(sum / n) };
}
export interface Row { name: string; peakDb: number; rmsDb: number }
const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
async function measureAll(): Promise<Row[]> {
  const rows: Row[] = [];
  const rnd = Math.random;
  const add = async (name: string, dur: number, build: (s: Synth, d: AudioNode) => void) => {
    const r = await renderOne(dur, build);
    rows.push({ name, peakDb: +db(r.peak).toFixed(1), rmsDb: +db(r.rms).toFixed(1) });
  };
  for (const [n, f] of Object.entries(UI)) await add('ui:' + n, 8, (s, d) => { f(s, d, { t: 0.05, g: 1, r: rnd }); });
  for (const [n, f] of Object.entries(SFX)) await add('sfx:' + n, 4, (s, d) => { f(s, d, { t: 0.05, g: 1, r: rnd }); });
  const fams = [...new Set(Object.values(VOICE_FAMILY))] as VoiceFamily[];
  for (const fam of fams) for (const k of ['select', 'order', 'attack'] as const) await add(`voice:${fam}:${k}`, 3, (s, d) => { playVoice(s, d, fam, k, 0.05, rnd); });
  for (const realm of ['crown', 'horde', 'marsh'] as Realm[]) for (const m of ['menu', 'peace', 'tension', 'battle'] as MusicMode[]) {
    const spec = trackFor(m, realm)!;
    await add(`music:${realm}/${m}`, 24, (s, d) => {
      const g = s.ctx.createGain(); g.gain.value = spec.level; g.connect(d); scheduleTrackBars(s, g, spec, 4242, Math.ceil(20 / ((60 / spec.bpm) * 4)));
    });
  }
  // stress: 40 loud sounds at once through sfx bus (limiter test)
  await add('stress:40x blast+cannon+collapse', 4, (s, d) => { for (let i = 0; i < 40; i++) { SFX[['blast', 'cannon', 'collapse', 'hitStruct'][i % 4]!]!(s, d, { t: 0.05 + i * 0.01, g: 1, r: rnd }); } });
  return rows;
}
(window as unknown as { __measureAll: () => Promise<Row[]> }).__measureAll = measureAll;
$('measure').addEventListener('click', async () => {
  const rows = await measureAll();
  $('log').textContent = rows.map((r) => `${r.name.padEnd(40)} peak ${String(r.peakDb).padStart(6)} dBFS  rms ${String(r.rmsDb).padStart(6)} dBFS`).join('\n');
});
