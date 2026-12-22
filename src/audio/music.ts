// Generative music player. Lookahead scheduler on the AudioContext clock; bars come from logic.generateBar.
import type { Realm } from '../data/defs';
import { BEATS_PER_BAR, generateBar, generateSting, isLooping, mulberry32, midiToHz, trackFor, type MusicMode, type Note, type TrackSpec } from './logic';
import { bassNote, brass, droneNote, fluteNote, handDrum, hornNote, pluckNote, snare, stringNote, timpani, tribal, type Synth } from './synth';

const LOOKAHEAD = 0.6;
const POLL_MS = 120;
const FADE = 2.2;

interface Inst {
  spec: TrackSpec; mode: MusicMode; realm: Realm;
  gain: GainNode; bar: number; next: number; timer: ReturnType<typeof setTimeout> | null; alive: boolean; stingLeft: number;
}

export function renderNote(s: Synth, dest: AudioNode, n: Note, when: number, spb: number, r: () => number): void {
  const dur = Math.max(0.05, n.dur * spb);
  const f = midiToHz(n.midi);
  switch (n.layer) {
    case 'strings': stringNote(s, dest, f, when, dur, n.vel); break;
    case 'brass': brass(s, dest, f, when, dur, n.vel * 0.32); break;
    case 'horn': hornNote(s, dest, f, when, dur, n.vel); break;
    case 'drone': droneNote(s, dest, f, when, dur, n.vel); break;
    case 'flute': fluteNote(s, dest, f, when, dur, n.vel); break;
    case 'pluck': pluckNote(s, dest, f, when, n.vel); break;
    case 'bass': bassNote(s, dest, f, when, dur, n.vel); break;
    case 'taiko': timpani(s, dest, when, n.vel, n.midi === 1 ? 1.4 : 1); break;
    case 'snare': snare(s, dest, when, n.vel); break;
    case 'tribal': tribal(s, dest, when, n.vel, n.midi, r); break;
    case 'hand': handDrum(s, dest, when, n.vel, n.midi, r); break;
  }
}

export class MusicPlayer {
  private cur: Inst | null = null;
  private old: Inst[] = [];
  private seed = Math.floor(Math.random() * 2 ** 31);
  private rnd = mulberry32(this.seed ^ 0xabcdef);
  mode: MusicMode = 'off';
  realm: Realm | null = null;
  constructor(private s: Synth, private out: AudioNode) {}

  setSeed(seed: number): void { this.seed = seed >>> 0; this.rnd = mulberry32(this.seed ^ 0xabcdef); }

  play(mode: MusicMode, realm: Realm): void {
    if (mode === this.mode && realm === this.realm && (this.cur || mode === 'off')) return;
    const spec = trackFor(mode, realm);
    const t = this.s.ctx.currentTime;
    const fade = mode === 'victory' || mode === 'defeat' ? 0.6 : FADE;
    if (this.cur) this.retire(this.cur, fade);
    this.cur = null; this.mode = mode; this.realm = realm;
    if (!spec) return;
    const gain = this.s.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(spec.level, t + (spec.sting ? 0.05 : fade));
    gain.connect(this.out);
    const inst: Inst = { spec, mode, realm, gain, bar: 0, next: t + 0.08, timer: null, alive: true, stingLeft: 0 };
    this.cur = inst;
    if (spec.sting) this.playSting(inst);
    else this.pump(inst);
  }

  stop(): void {
    if (this.cur) this.retire(this.cur, 1.2);
    this.cur = null; this.mode = 'off'; this.realm = null;
  }

  private retire(i: Inst, fade: number): void {
    const t = this.s.ctx.currentTime;
    i.alive = false;
    if (i.timer) clearTimeout(i.timer);
    i.gain.gain.cancelScheduledValues(t);
    i.gain.gain.setValueAtTime(Math.max(0.0001, i.gain.gain.value), t);
    i.gain.gain.linearRampToValueAtTime(0.0001, t + fade);
    this.old.push(i);
    setTimeout(() => { try { i.gain.disconnect(); } catch { /* ignore */ } this.old = this.old.filter((o) => o !== i); }, (fade + 4) * 1000);
  }

  private playSting(i: Inst): void {
    const st = generateSting(i.mode as 'victory' | 'defeat', i.realm);
    const spb = 60 / st.bpm;
    const r = this.rnd;
    const t0 = this.s.ctx.currentTime + 0.12;
    for (const n of st.notes) renderNote(this.s, i.gain, n, t0 + n.beat * spb, spb, r);
    // stings end; after the tail the track simply stays silent until the game asks for another mode
  }

  private pump(i: Inst): void {
    if (!i.alive) return;
    const ctx = this.s.ctx;
    const spb = 60 / i.spec.bpm;
    const barDur = spb * BEATS_PER_BAR;
    let guard = 0;
    while (i.next < ctx.currentTime + LOOKAHEAD && guard++ < 4) {
      if (i.next < ctx.currentTime) i.next = ctx.currentTime + 0.02; // tab was throttled: resync rather than burst
      const notes = generateBar(this.seed, i.spec, i.bar);
      for (const n of notes) renderNote(this.s, i.gain, n, i.next + n.beat * spb, spb, this.rnd);
      i.bar++;
      i.next += barDur;
    }
    if (isLooping(i.mode)) i.timer = setTimeout(() => this.pump(i), POLL_MS);
  }
}

/** Schedule `bars` bars of a track into any context (used for offline rendering and measurement). */
export function scheduleTrackBars(s: Synth, dest: AudioNode, spec: TrackSpec, seed: number, bars: number, t0 = 0.05): number {
  const spb = 60 / spec.bpm;
  const r = mulberry32(seed ^ 0xabcdef);
  for (let b = 0; b < bars; b++) {
    for (const n of generateBar(seed, spec, b)) renderNote(s, dest, n, t0 + b * spb * BEATS_PER_BAR + n.beat * spb, spb, r);
  }
  return t0 + bars * spb * BEATS_PER_BAR;
}
