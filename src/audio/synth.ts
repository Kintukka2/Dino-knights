// Pure WebAudio synthesis recipes. Work on any BaseAudioContext (live or Offline) so they can be rendered and measured.
import type { VoiceFamily, VoiceKind } from './logic';

export interface Synth { ctx: BaseAudioContext; noise: AudioBuffer }
export type Rnd = () => number;

export function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 3);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  // pinkish noise (Paul Kellet) so beds are not harsh
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
  }
  return buf;
}

const MIN = 0.0001;
const rr = (r: Rnd, a: number, b: number) => a + (b - a) * r();

interface ToneO { type?: OscillatorType; f0: number; f1?: number; t: number; dur: number; a?: number; peak: number; lp?: number; lp1?: number; q?: number; vib?: number; vibHz?: number; detune?: number; curve?: 'exp' | 'hold' }
export function tone(s: Synth, dest: AudioNode, o: ToneO): void {
  const c = s.ctx;
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(10, o.f0), o.t);
  if (o.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(10, o.f1), o.t + o.dur);
  if (o.detune) osc.detune.value = o.detune;
  const g = c.createGain();
  const a = o.a ?? 0.005;
  g.gain.setValueAtTime(MIN, o.t);
  g.gain.exponentialRampToValueAtTime(Math.max(MIN, o.peak), o.t + a);
  if (o.curve === 'hold') g.gain.setValueAtTime(Math.max(MIN, o.peak), o.t + Math.max(a, o.dur - 0.08));
  g.gain.exponentialRampToValueAtTime(MIN, o.t + o.dur);
  let node: AudioNode = osc;
  if (o.lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.Q.value = o.q ?? 0.7;
    f.frequency.setValueAtTime(o.lp, o.t);
    if (o.lp1) f.frequency.exponentialRampToValueAtTime(o.lp1, o.t + o.dur);
    node.connect(f); node = f;
  }
  node.connect(g); g.connect(dest);
  if (o.vib) {
    const l = c.createOscillator(); const lg = c.createGain();
    l.frequency.value = o.vibHz ?? 5.5; lg.gain.value = o.vib;
    l.connect(lg); lg.connect(osc.frequency); l.start(o.t); l.stop(o.t + o.dur + 0.05);
  }
  osc.start(o.t); osc.stop(o.t + o.dur + 0.05);
}

interface NoiseO { t: number; dur: number; a?: number; peak: number; type?: BiquadFilterType; f0: number; f1?: number; q?: number }
export function noiseBurst(s: Synth, dest: AudioNode, o: NoiseO): void {
  const c = s.ctx;
  const src = c.createBufferSource();
  src.buffer = s.noise; src.loop = true;
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 0.9;
  f.frequency.setValueAtTime(o.f0, o.t);
  if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, o.t + o.dur);
  const g = c.createGain();
  const a = o.a ?? 0.003;
  g.gain.setValueAtTime(MIN, o.t);
  g.gain.exponentialRampToValueAtTime(Math.max(MIN, o.peak), o.t + a);
  g.gain.exponentialRampToValueAtTime(MIN, o.t + o.dur);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(o.t, Math.random() * 2); src.stop(o.t + o.dur + 0.05);
}

interface RoarO { t: number; dur: number; f0: number; f1: number; fmid?: number; rough: number; roughDepth?: number; form1: [number, number]; form2: [number, number]; noise?: number; peak: number; wave?: OscillatorType; a?: number; vib?: number }
/** Vocal-tract style animal call: rough sawtooth through two sweeping formant filters. */
export function roar(s: Synth, dest: AudioNode, o: RoarO): void {
  const c = s.ctx;
  const osc = c.createOscillator();
  osc.type = o.wave ?? 'sawtooth';
  osc.frequency.setValueAtTime(o.f0, o.t);
  if (o.fmid) osc.frequency.linearRampToValueAtTime(o.fmid, o.t + o.dur * 0.35);
  osc.frequency.exponentialRampToValueAtTime(Math.max(10, o.f1), o.t + o.dur);
  // roughness: amplitude modulation at a low rate
  const am = c.createGain(); am.gain.value = 1 - (o.roughDepth ?? 0.45);
  const lfo = c.createOscillator(); lfo.frequency.value = o.rough;
  const lg = c.createGain(); lg.gain.value = o.roughDepth ?? 0.45;
  lfo.connect(lg); lg.connect(am.gain);
  osc.connect(am);
  if (o.vib) {
    const v = c.createOscillator(); const vg = c.createGain(); v.frequency.value = 6; vg.gain.value = o.vib;
    v.connect(vg); vg.connect(osc.frequency); v.start(o.t); v.stop(o.t + o.dur + 0.1);
  }
  const mk = (a: number, b: number, q: number, gain: number) => {
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(a, o.t); f.frequency.exponentialRampToValueAtTime(Math.max(20, b), o.t + o.dur);
    const g = c.createGain(); g.gain.value = gain;
    am.connect(f); f.connect(g); return g;
  };
  const out = c.createGain();
  const atk = o.a ?? Math.min(0.08, o.dur * 0.2);
  out.gain.setValueAtTime(MIN, o.t);
  out.gain.exponentialRampToValueAtTime(Math.max(MIN, o.peak), o.t + atk);
  out.gain.setValueAtTime(Math.max(MIN, o.peak * 0.85), o.t + o.dur * 0.55);
  out.gain.exponentialRampToValueAtTime(MIN, o.t + o.dur);
  mk(o.form1[0], o.form1[1], 4, 2.2).connect(out);
  mk(o.form2[0], o.form2[1], 5, 1.2).connect(out);
  mk(o.form1[0] * 0.4, o.form1[1] * 0.4, 1.5, 1.4).connect(out); // chest
  if (o.noise) noiseBurst(s, out, { t: o.t, dur: o.dur, a: atk, peak: o.noise, type: 'bandpass', f0: o.form2[0], f1: o.form2[1], q: 1.2 });
  out.connect(dest);
  osc.start(o.t); lfo.start(o.t); osc.stop(o.t + o.dur + 0.1); lfo.stop(o.t + o.dur + 0.1);
}

// ---------- dinosaur voices ----------

export function playVoice(s: Synth, dest: AudioNode, family: VoiceFamily, kind: VoiceKind, t: number, r: Rnd): number {
  const dm = kind === 'select' ? 0.65 : kind === 'order' ? 0.45 : 1;
  const vm = kind === 'select' ? 0.7 : kind === 'order' ? 0.75 : 1;
  const pj = rr(r, 0.93, 1.08) * (kind === 'order' ? 1.06 : 1);
  const rough = kind === 'attack' ? 1.25 : 1;
  switch (family) {
    case 'trex': {
      const dur = 1.15 * dm;
      roar(s, dest, { t, dur, f0: 70 * pj, fmid: 92 * pj, f1: 38 * pj, rough: 38 * rough, roughDepth: 0.5, form1: [320, 170], form2: [850, 480], noise: 0.35, peak: 0.9 * vm, a: 0.07 });
      return dur;
    }
    case 'raptor': {
      const n = kind === 'attack' ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const t0 = t + i * 0.13 * dm * 1.5;
        tone(s, dest, { type: 'sine', f0: 1500 * pj, f1: 3000 * pj, t: t0, dur: 0.07, peak: 0.22 * vm });
        tone(s, dest, { type: 'sine', f0: 3000 * pj, f1: 1300 * pj, t: t0 + 0.07, dur: 0.09, peak: 0.2 * vm });
      }
      noiseBurst(s, dest, { t, dur: 0.3 * dm + 0.1, peak: 0.1 * vm, type: 'highpass', f0: 4200, q: 0.5 });
      return 0.5 * dm + 0.2;
    }
    case 'velo': {
      tone(s, dest, { type: 'triangle', f0: 2200 * pj, f1: 900 * pj, t, dur: 0.22 * dm + 0.08, peak: 0.16 * vm, vib: 80, vibHz: 28 });
      noiseBurst(s, dest, { t, dur: 0.5 * dm + 0.1, a: 0.06, peak: 0.16 * vm, type: 'highpass', f0: 5200, f1: 3000, q: 0.6 });
      return 0.55 * dm + 0.1;
    }
    case 'trike': {
      const dur = 0.4 * dm + 0.1;
      roar(s, dest, { t, dur, f0: 120 * pj, f1: 70 * pj, rough: 22, roughDepth: 0.55, form1: [420, 300], form2: [950, 600], noise: 0.18, peak: 0.85 * vm, a: 0.03 });
      if (kind !== 'order') roar(s, dest, { t: t + dur * 0.8, dur: dur * 0.8, f0: 105 * pj, f1: 62 * pj, rough: 22, roughDepth: 0.55, form1: [380, 280], form2: [900, 560], peak: 0.6 * vm, a: 0.03 });
      return dur * 1.7;
    }
    case 'allo': {
      const dur = 0.85 * dm;
      roar(s, dest, { t, dur, f0: 95 * pj, fmid: 80 * pj, f1: 58 * pj, rough: 55 * rough, roughDepth: 0.6, form1: [520, 330], form2: [1250, 700], noise: 0.3, peak: 0.8 * vm, a: 0.05 });
      return dur;
    }
    case 'ptero': {
      const dur = 0.6 * dm + 0.15;
      roar(s, dest, { t, dur, f0: 1150 * pj, fmid: 2500 * pj, f1: 1700 * pj, rough: 90, roughDepth: 0.35, form1: [2300, 2900], form2: [3800, 3200], noise: 0.35, peak: 0.45 * vm, wave: 'sawtooth', a: 0.04, vib: 60 });
      return dur;
    }
    case 'plesio': {
      const dur = 0.6 * dm + 0.15;
      tone(s, dest, { type: 'sine', f0: 320 * pj, f1: 880 * pj, t, dur: dur * 0.5, peak: 0.4 * vm, vib: 12, vibHz: 6, a: 0.03 });
      tone(s, dest, { type: 'sine', f0: 880 * pj, f1: 420 * pj, t: t + dur * 0.5, dur: dur * 0.5, peak: 0.35 * vm, vib: 10, vibHz: 6, a: 0.02 });
      tone(s, dest, { type: 'triangle', f0: 160 * pj, f1: 440 * pj, t, dur: dur * 0.5, peak: 0.2 * vm, lp: 900 });
      noiseBurst(s, dest, { t, dur: dur * 0.5, peak: 0.05 * vm, type: 'bandpass', f0: 700, q: 1 });
      return dur;
    }
    case 'anky': {
      const n = kind === 'select' ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const t0 = t + i * 0.22;
        noiseBurst(s, dest, { t: t0, dur: 0.2, a: 0.012, peak: 0.5 * vm, type: 'bandpass', f0: 520 * pj, f1: 220, q: 1.4 });
        tone(s, dest, { type: 'sine', f0: 95 * pj, f1: 55, t: t0, dur: 0.22, peak: 0.55 * vm });
      }
      return 0.2 + n * 0.22;
    }
    case 'spino': {
      const dur = 1.05 * dm + 0.1;
      roar(s, dest, { t, dur, f0: 72 * pj, fmid: 112 * pj, f1: 52 * pj, rough: 20, roughDepth: 0.4, form1: [380, 720], form2: [900, 1350], noise: 0.2, peak: 0.85 * vm, a: 0.12, vib: 4 });
      return dur;
    }
    case 'brachio': {
      const dur = 1.6 * dm + 0.2;
      roar(s, dest, { t, dur, f0: 46 * pj, fmid: 60 * pj, f1: 42 * pj, rough: 7, roughDepth: 0.25, wave: 'triangle', form1: [180, 240], form2: [430, 320], peak: 1.1 * vm, a: 0.25 });
      tone(s, dest, { type: 'sine', f0: 52 * pj, f1: 40 * pj, t, dur, a: 0.2, peak: 0.5 * vm });
      return dur;
    }
  }
}

// ---------- combat & world sfx ----------
type P = { t: number; g: number; r: Rnd };
type Fn = (s: Synth, d: AudioNode, p: P) => number; // returns approximate duration

const ring = (s: Synth, d: AudioNode, t: number, f: number, dur: number, peak: number) => {
  for (const [m, k] of [[1, 1], [2.76, 0.5], [5.4, 0.25]] as const) tone(s, d, { type: 'sine', f0: f * m, f1: f * m * 0.995, t, dur: dur / m ** 0.3, peak: peak * k });
};

export const SFX: Record<string, Fn> = {
  hitLight: (s, d, { t, g, r }) => {
    const f = rr(r, 2200, 3600);
    noiseBurst(s, d, { t, dur: 0.06, peak: 0.45 * g, type: 'bandpass', f0: f, q: 1.2 });
    ring(s, d, t, f * 0.7, 0.16, 0.12 * g);
    tone(s, d, { type: 'sine', f0: 160, f1: 90, t, dur: 0.07, peak: 0.25 * g });
    return 0.2;
  },
  hitHeavy: (s, d, { t, g, r }) => {
    const f = rr(r, 900, 1600);
    noiseBurst(s, d, { t, dur: 0.1, peak: 0.55 * g, type: 'bandpass', f0: f, q: 0.8 });
    tone(s, d, { type: 'sine', f0: rr(r, 120, 150), f1: 48, t, dur: 0.22, peak: 0.7 * g });
    ring(s, d, t, rr(r, 700, 1000), 0.3, 0.14 * g);
    return 0.35;
  },
  hitStruct: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'sine', f0: rr(r, 90, 120), f1: 38, t, dur: 0.3, peak: 0.85 * g });
    noiseBurst(s, d, { t, dur: 0.18, peak: 0.5 * g, type: 'lowpass', f0: rr(r, 700, 1200), f1: 200, q: 0.7 });
    noiseBurst(s, d, { t: t + 0.01, dur: 0.05, peak: 0.3 * g, type: 'bandpass', f0: rr(r, 1800, 2600), q: 2 }); // wood crack
    return 0.4;
  },
  swing: (s, d, { t, g, r }) => {
    noiseBurst(s, d, { t, dur: 0.14, a: 0.06, peak: 0.12 * g, type: 'bandpass', f0: rr(r, 700, 1000), f1: rr(r, 2500, 3500), q: 1.5 });
    return 0.2;
  },
  claw: (s, d, { t, g, r }) => {
    for (let i = 0; i < 3; i++) noiseBurst(s, d, { t: t + i * 0.03, dur: 0.07, a: 0.01, peak: 0.12 * g, type: 'bandpass', f0: rr(r, 3500, 5500), f1: 1800, q: 2 });
    return 0.2;
  },
  lance: (s, d, { t, g, r }) => {
    noiseBurst(s, d, { t, dur: 0.12, a: 0.05, peak: 0.1 * g, type: 'bandpass', f0: 600, f1: 2200, q: 1.2 });
    tone(s, d, { type: 'triangle', f0: rr(r, 240, 300), f1: 120, t: t + 0.08, dur: 0.12, peak: 0.2 * g, lp: 800 });
    return 0.25;
  },
  arrow: (s, d, { t, g, r }) => {
    const n = 3 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const t0 = t + rr(r, 0, 0.22);
      noiseBurst(s, d, { t: t0, dur: 0.18, a: 0.04, peak: 0.07 * g, type: 'bandpass', f0: rr(r, 1500, 2200), f1: rr(r, 3500, 5000), q: 1.6 });
      tone(s, d, { type: 'triangle', f0: rr(r, 130, 170), f1: 90, t: t0 + 0.35, dur: 0.06, peak: 0.1 * g });
    }
    return 0.65;
  },
  cannon: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'sine', f0: rr(r, 90, 110), f1: 30, t, dur: 0.55, peak: 0.9 * g });
    noiseBurst(s, d, { t, dur: 0.5, a: 0.004, peak: 0.7 * g, type: 'lowpass', f0: rr(r, 1800, 2600), f1: 140, q: 0.8 });
    noiseBurst(s, d, { t: t + 0.02, dur: 1.1, a: 0.2, peak: 0.12 * g, type: 'lowpass', f0: 300, f1: 80 }); // rolling echo
    // whistle of the shell
    tone(s, d, { type: 'sine', f0: 1400, f1: 500, t: t + 0.12, dur: 0.3, peak: 0.04 * g });
    return 1.2;
  },
  blast: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'sine', f0: rr(r, 70, 90), f1: 26, t, dur: 0.7, peak: 1 * g });
    noiseBurst(s, d, { t, dur: 0.7, a: 0.006, peak: 0.8 * g, type: 'lowpass', f0: rr(r, 1500, 2200), f1: 100, q: 0.7 });
    noiseBurst(s, d, { t: t + 0.05, dur: 0.12, peak: 0.25 * g, type: 'highpass', f0: 3000 });
    for (let i = 0; i < 4; i++) tone(s, d, { type: 'triangle', f0: rr(r, 120, 260), f1: 60, t: t + 0.25 + i * rr(r, 0.05, 0.12), dur: 0.08, peak: 0.1 * g }); // debris
    return 0.9;
  },
  footfall: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'sine', f0: rr(r, 55, 75) / (0.6 + g * 0.6), f1: 28, t, dur: 0.25 + g * 0.2, peak: 0.9 * g });
    noiseBurst(s, d, { t, dur: 0.12, peak: 0.3 * g, type: 'lowpass', f0: 400, f1: 120 });
    noiseBurst(s, d, { t: t + 0.03, dur: 0.15, a: 0.05, peak: 0.1 * g, type: 'bandpass', f0: rr(r, 2000, 3000), q: 1 }); // gravel
    return 0.5;
  },
  plant: (s, d, { t, g, r }) => {
    // timber creak that rises, then a spade dig
    tone(s, d, { type: 'sawtooth', f0: rr(r, 140, 180), f1: rr(r, 260, 320), t, dur: 0.9, a: 0.2, peak: 0.1 * g, lp: 700, vib: 30, vibHz: 14 });
    noiseBurst(s, d, { t: t + 0.9, dur: 0.5, a: 0.05, peak: 0.25 * g, type: 'lowpass', f0: 900, f1: 200 });
    return 1.5;
  },
  unplant: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'sawtooth', f0: rr(r, 280, 320), f1: rr(r, 120, 160), t, dur: 0.9, a: 0.1, peak: 0.1 * g, lp: 700, vib: 30, vibHz: 14 });
    noiseBurst(s, d, { t, dur: 0.6, a: 0.2, peak: 0.12 * g, type: 'lowpass', f0: 700, f1: 300 });
    return 1;
  },
  planted: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'sine', f0: 70, f1: 26, t, dur: 0.8, peak: 1 * g });
    noiseBurst(s, d, { t, dur: 0.9, a: 0.01, peak: 0.55 * g, type: 'lowpass', f0: rr(r, 1000, 1500), f1: 120 }); // dust whump
    tone(s, d, { type: 'sawtooth', f0: 190, f1: 160, t: t + 0.08, dur: 0.5, a: 0.05, peak: 0.07 * g, lp: 600, vib: 20, vibHz: 12 }); // settling creak
    noiseBurst(s, d, { t: t + 0.3, dur: 1.2, a: 0.3, peak: 0.1 * g, type: 'bandpass', f0: 1500, f1: 600, q: 0.5 });
    return 1.5;
  },
  timber: (s, d, { t, g, r }) => {
    for (let i = 0; i < 3; i++) {
      const t0 = t + i * rr(r, 0.14, 0.22);
      tone(s, d, { type: 'triangle', f0: rr(r, 260, 340), f1: 120, t: t0, dur: 0.09, peak: 0.5 * g, lp: 1500 });
      noiseBurst(s, d, { t: t0, dur: 0.05, peak: 0.25 * g, type: 'bandpass', f0: rr(r, 1500, 2200), q: 2 });
    }
    return 0.7;
  },
  stone: (s, d, { t, g, r }) => {
    for (let i = 0; i < 3; i++) {
      const t0 = t + i * rr(r, 0.2, 0.3);
      noiseBurst(s, d, { t: t0, dur: 0.06, peak: 0.4 * g, type: 'bandpass', f0: rr(r, 3000, 4200), q: 3 });
      tone(s, d, { type: 'sine', f0: rr(r, 700, 950), f1: 690, t: t0, dur: 0.16, peak: 0.18 * g });
      tone(s, d, { type: 'sine', f0: 100, f1: 60, t: t0, dur: 0.12, peak: 0.4 * g });
    }
    return 1;
  },
  fanfare: (s, d, { t, g }) => {
    // short brass sting: root, fifth, octave
    const base = 196; // G3
    const seq: [number, number, number][] = [[0, 0.16, 1], [0.16, 0.16, 1.5], [0.32, 0.7, 2]];
    for (const [o, len, m] of seq) brass(s, d, base * m, t + o, len, 0.5 * g);
    brass(s, d, base * 2.5, t + 0.32, 0.7, 0.3 * g);
    noiseBurst(s, d, { t, dur: 0.1, peak: 0.1 * g, type: 'highpass', f0: 4000 });
    return 1.2;
  },
  ring: (s, d, { t, g, r }) => {
    // sword-draw: scrape then ring
    noiseBurst(s, d, { t, dur: 0.22, a: 0.05, peak: 0.16 * g, type: 'bandpass', f0: 3000, f1: 7000, q: 3 });
    ring(s, d, t + 0.16, rr(r, 1500, 1900), 0.9, 0.16 * g);
    return 1.1;
  },
  coin: (s, d, { t, g, r }) => {
    const f = rr(r, 1900, 2500);
    ring(s, d, t, f, 0.22, 0.1 * g);
    ring(s, d, t + 0.05, f * 1.5, 0.3, 0.07 * g);
    noiseBurst(s, d, { t, dur: 0.02, peak: 0.1 * g, type: 'highpass', f0: 6000 });
    return 0.4;
  },
  iron: (s, d, { t, g, r }) => {
    const f = rr(r, 1000, 1400);
    ring(s, d, t, f, 0.25, 0.1 * g);
    tone(s, d, { type: 'sine', f0: 200, f1: 120, t, dur: 0.06, peak: 0.12 * g });
    return 0.35;
  },
  captureStart: (s, d, { t, g }) => {
    // low drone swell with rising whisper
    tone(s, d, { type: 'sawtooth', f0: 110, f1: 165, t, dur: 1.2, a: 0.5, peak: 0.14 * g, lp: 500, lp1: 900 });
    tone(s, d, { type: 'sine', f0: 220, f1: 330, t, dur: 1.2, a: 0.5, peak: 0.1 * g });
    return 1.3;
  },
  captured: (s, d, { t, g }) => {
    brass(s, d, 220, t, 0.25, 0.4 * g);
    brass(s, d, 330, t + 0.2, 0.25, 0.4 * g);
    brass(s, d, 440, t + 0.4, 0.9, 0.45 * g);
    tone(s, d, { type: 'sine', f0: 80, f1: 40, t, dur: 0.5, peak: 0.6 * g });
    return 1.4;
  },
  death: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'sine', f0: rr(r, 110, 140), f1: 40, t, dur: 0.35, peak: 0.55 * g });
    noiseBurst(s, d, { t, dur: 0.3, peak: 0.3 * g, type: 'lowpass', f0: 900, f1: 200 });
    for (let i = 0; i < 3; i++) tone(s, d, { type: 'triangle', f0: rr(r, 500, 1100), f1: 300, t: t + 0.04 + i * 0.07, dur: 0.05, peak: 0.12 * g }); // armour clatter
    return 0.5;
  },
  collapse: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'sine', f0: 62, f1: 22, t, dur: 1.8, a: 0.05, peak: 1 * g });
    noiseBurst(s, d, { t, dur: 2.2, a: 0.08, peak: 0.7 * g, type: 'lowpass', f0: 1200, f1: 90, q: 0.6 });
    for (let i = 0; i < 9; i++) {
      const t0 = t + 0.2 + i * rr(r, 0.1, 0.22);
      tone(s, d, { type: 'triangle', f0: rr(r, 90, 300), f1: 50, t: t0, dur: 0.12, peak: 0.25 * g * (1 - i / 12) });
      noiseBurst(s, d, { t: t0, dur: 0.08, peak: 0.15 * g, type: 'bandpass', f0: rr(r, 1200, 2500), q: 2 });
    }
    return 2.4;
  },
  alertBase: (s, d, { t, g }) => {
    // urgent: two-note war horn, repeated
    for (let i = 0; i < 2; i++) {
      const t0 = t + i * 0.75;
      brass(s, d, 146.8, t0, 0.5, 0.55 * g, true);
      brass(s, d, 110, t0, 0.5, 0.4 * g, true);
    }
    return 1.6;
  },
  alertSoft: (s, d, { t, g }) => {
    brass(s, d, 220, t, 0.3, 0.3 * g);
    brass(s, d, 293.7, t + 0.22, 0.45, 0.3 * g);
    return 0.8;
  },
  alertLow: (s, d, { t, g }) => {
    tone(s, d, { type: 'triangle', f0: 330, f1: 300, t, dur: 0.3, peak: 0.22 * g, lp: 1200 });
    return 0.4;
  },
  deplete: (s, d, { t, g }) => {
    tone(s, d, { type: 'sine', f0: 300, f1: 110, t, dur: 0.5, peak: 0.25 * g });
    noiseBurst(s, d, { t, dur: 0.4, a: 0.05, peak: 0.1 * g, type: 'lowpass', f0: 800, f1: 200 });
    return 0.6;
  },
  command: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'triangle', f0: rr(r, 520, 600), f1: 380, t, dur: 0.05, peak: 0.22 * g, lp: 2000 });
    noiseBurst(s, d, { t, dur: 0.02, peak: 0.12 * g, type: 'bandpass', f0: 2500, q: 2 });
    return 0.1;
  },
  eliminated: (s, d, { t, g }) => {
    brass(s, d, 146.8, t, 1.3, 0.35 * g, true);
    brass(s, d, 138.6, t + 0.05, 1.3, 0.25 * g, true);
    tone(s, d, { type: 'sine', f0: 60, f1: 36, t, dur: 1.2, peak: 0.6 * g });
    return 1.5;
  },
};

/** Brass note: detuned saws through an opening low-pass, slow attack, with breath. */
export function brass(s: Synth, d: AudioNode, f: number, t: number, dur: number, peak: number, harsh = false): void {
  for (const det of [-7, 6]) {
    tone(s, d, { type: 'sawtooth', f0: f, t, dur, a: Math.min(0.12, dur * 0.4), peak: peak * 0.5, lp: f * (harsh ? 3 : 2), lp1: f * (harsh ? 7 : 5), q: 1.2, detune: det, curve: 'hold' });
  }
  tone(s, d, { type: 'square', f0: f / 2, t, dur, a: 0.1, peak: peak * 0.18, lp: f * 2 });
  noiseBurst(s, d, { t, dur: Math.min(dur, 0.18), a: 0.02, peak: peak * 0.06, type: 'bandpass', f0: f * 3, q: 1 });
}

// ---------- UI ----------

export const UI: Record<string, Fn> = {
  hover: (s, d, { t, g, r }) => { tone(s, d, { type: 'triangle', f0: rr(r, 1500, 1700), t, dur: 0.025, peak: 0.05 * g }); return 0.05; },
  click: (s, d, { t, g, r }) => {
    // wooden click
    tone(s, d, { type: 'triangle', f0: rr(r, 420, 480), f1: 220, t, dur: 0.07, peak: 0.4 * g, lp: 1800 });
    noiseBurst(s, d, { t, dur: 0.025, peak: 0.25 * g, type: 'bandpass', f0: rr(r, 1800, 2400), q: 3 });
    return 0.12;
  },
  confirm: (s, d, { t, g }) => {
    // rising two-note brass tap
    tone(s, d, { type: 'triangle', f0: 392, t, dur: 0.14, peak: 0.28 * g, lp: 3000 });
    tone(s, d, { type: 'triangle', f0: 587, t: t + 0.09, dur: 0.28, peak: 0.3 * g, lp: 3500 });
    tone(s, d, { type: 'sine', f0: 1174, t: t + 0.09, dur: 0.3, peak: 0.07 * g });
    noiseBurst(s, d, { t, dur: 0.015, peak: 0.15 * g, type: 'bandpass', f0: 2200, q: 2 });
    return 0.45;
  },
  back: (s, d, { t, g }) => {
    tone(s, d, { type: 'triangle', f0: 392, f1: 300, t, dur: 0.1, peak: 0.2 * g, lp: 1800 });
    tone(s, d, { type: 'triangle', f0: 294, f1: 260, t: t + 0.07, dur: 0.14, peak: 0.2 * g, lp: 1500 });
    return 0.3;
  },
  error: (s, d, { t, g }) => {
    tone(s, d, { type: 'sine', f0: 110, f1: 62, t, dur: 0.22, peak: 0.6 * g });
    tone(s, d, { type: 'sawtooth', f0: 98, f1: 82, t, dur: 0.18, peak: 0.1 * g, lp: 400 });
    noiseBurst(s, d, { t, dur: 0.08, peak: 0.15 * g, type: 'lowpass', f0: 600 });
    return 0.3;
  },
  open: (s, d, { t, g, r }) => {
    // parchment rustle: filtered noise swell with crackle
    noiseBurst(s, d, { t, dur: 0.28, a: 0.09, peak: 0.22 * g, type: 'bandpass', f0: rr(r, 2500, 3500), f1: 5500, q: 0.6 });
    for (let i = 0; i < 4; i++) noiseBurst(s, d, { t: t + rr(r, 0, 0.2), dur: 0.015, peak: 0.1 * g, type: 'highpass', f0: 5000 });
    tone(s, d, { type: 'triangle', f0: 260, f1: 330, t, dur: 0.1, peak: 0.1 * g, lp: 1000 });
    return 0.35;
  },
  close: (s, d, { t, g, r }) => {
    noiseBurst(s, d, { t, dur: 0.22, a: 0.04, peak: 0.18 * g, type: 'bandpass', f0: 5000, f1: 2200, q: 0.6 });
    for (let i = 0; i < 3; i++) noiseBurst(s, d, { t: t + rr(r, 0, 0.15), dur: 0.015, peak: 0.08 * g, type: 'highpass', f0: 5000 });
    tone(s, d, { type: 'triangle', f0: 260, f1: 200, t: t + 0.1, dur: 0.08, peak: 0.1 * g, lp: 900 });
    return 0.3;
  },
  tab: (s, d, { t, g, r }) => {
    // leather tap
    tone(s, d, { type: 'sine', f0: rr(r, 190, 230), f1: 110, t, dur: 0.08, peak: 0.4 * g });
    noiseBurst(s, d, { t, dur: 0.03, peak: 0.15 * g, type: 'lowpass', f0: 1400 });
    return 0.12;
  },
  toggle: (s, d, { t, g }) => {
    tone(s, d, { type: 'triangle', f0: 700, f1: 500, t, dur: 0.05, peak: 0.3 * g, lp: 2500 });
    tone(s, d, { type: 'triangle', f0: 1050, t: t + 0.05, dur: 0.07, peak: 0.2 * g, lp: 3000 });
    return 0.15;
  },
  tick: (s, d, { t, g, r }) => {
    tone(s, d, { type: 'triangle', f0: rr(r, 820, 900), f1: 600, t, dur: 0.03, peak: 0.2 * g });
    return 0.06;
  },
  notify: (s, d, { t, g }) => {
    // bell-like chime
    ring(s, d, t, 880, 0.9, 0.22 * g);
    ring(s, d, t + 0.14, 1318, 0.9, 0.16 * g);
    return 1;
  },
  upgrade: (s, d, p) => SFX.fanfare!(s, d, p),
  victory: (s, d, { t, g }) => { stingNotes(s, d, t, g, true); return 6; },
  defeat: (s, d, { t, g }) => { stingNotes(s, d, t, g, false); return 7; },
};

/** Standalone UI stings (short, deliberate). The music module plays longer realm stings. */
function stingNotes(s: Synth, d: AudioNode, t: number, g: number, win: boolean): void {
  if (win) {
    const q = 0.42;
    const seq: [number, number, number][] = [[0, 196, q], [q, 261.6, q], [q * 2, 329.6, q], [q * 3, 392, q * 1.2], [q * 4.4, 523.3, 1.8]];
    for (const [o, f, l] of seq) brass(s, d, f, t + o, l, 0.5 * g);
    for (const f of [261.6, 329.6, 392]) tone(s, d, { type: 'sawtooth', f0: f / 2, t: t + q * 4.4, dur: 2.6, a: 0.3, peak: 0.12 * g, lp: 900 });
    for (const o of [0, q, q * 2, q * 3, q * 4.4]) timpani(s, d, t + o, 0.7 * g);
    timpani(s, d, t + q * 4.4, 1 * g);
    for (let i = 0; i < 8; i++) snare(s, d, t + i * 0.2, 0.25 * g);
  } else {
    const seq: [number, number, number][] = [[0, 220, 1.2], [1.3, 196, 1.2], [2.6, 164.8, 3.2]];
    for (const [o, f, l] of seq) brass(s, d, f, t + o, l, 0.42 * g, true);
    for (const f of [110, 130.8, 164.8]) tone(s, d, { type: 'sawtooth', f0: f / 2, t, dur: 5.8, a: 0.8, peak: 0.1 * g, lp: 500 });
    for (const o of [0, 1.3, 2.6, 3.9, 5.2]) timpani(s, d, t + o, (0.8 - o * 0.08) * g);
  }
}

// ---------- drums & instruments for music ----------

export function timpani(s: Synth, d: AudioNode, t: number, v: number, pitch = 1): void {
  tone(s, d, { type: 'sine', f0: 120 * pitch, f1: 52 * pitch, t, dur: 0.7, peak: 0.75 * v });
  tone(s, d, { type: 'sine', f0: 60 * pitch, f1: 40 * pitch, t, dur: 0.9, peak: 0.5 * v });
  noiseBurst(s, d, { t, dur: 0.09, peak: 0.3 * v, type: 'lowpass', f0: 900 });
}
export function snare(s: Synth, d: AudioNode, t: number, v: number): void {
  noiseBurst(s, d, { t, dur: 0.11, peak: 0.55 * v, type: 'highpass', f0: 1800, q: 0.5 });
  tone(s, d, { type: 'triangle', f0: 240, f1: 170, t, dur: 0.07, peak: 0.35 * v });
}
export function tribal(s: Synth, d: AudioNode, t: number, v: number, voice: number, r: Rnd): void {
  const base = voice === 0 ? 85 : 130;
  tone(s, d, { type: 'sine', f0: base * rr(r, 0.95, 1.05) * 1.5, f1: base * 0.6, t, dur: 0.3, peak: 0.7 * v });
  noiseBurst(s, d, { t, dur: 0.05, peak: 0.25 * v, type: 'bandpass', f0: 700, q: 1 });
}
export function handDrum(s: Synth, d: AudioNode, t: number, v: number, voice: number, r: Rnd): void {
  const f = voice === 0 ? 150 : voice === 1 ? 260 : 380;
  tone(s, d, { type: 'sine', f0: f * rr(r, 0.97, 1.03) * 1.25, f1: f, t, dur: 0.14, peak: 0.45 * v });
  noiseBurst(s, d, { t, dur: 0.03, peak: 0.18 * v, type: 'bandpass', f0: 1800, q: 1.5 });
}
export function stringNote(s: Synth, d: AudioNode, f: number, t: number, dur: number, v: number): void {
  const a = Math.min(0.6, dur * 0.35);
  for (const det of [-9, 0, 8]) tone(s, d, { type: 'sawtooth', f0: f, t, dur: dur + 0.4, a, peak: 0.07 * v, lp: Math.min(3200, f * 4), q: 0.5, detune: det, vib: 2.5, vibHz: 5 });
}
export function hornNote(s: Synth, d: AudioNode, f: number, t: number, dur: number, v: number): void {
  // dissonant, nasal horn: two close saws + square, formant-ish bandpass
  tone(s, d, { type: 'sawtooth', f0: f, t, dur, a: 0.15, peak: 0.16 * v, lp: f * 4, lp1: f * 2, q: 2, detune: -20 });
  tone(s, d, { type: 'sawtooth', f0: f * 1.012, t, dur, a: 0.2, peak: 0.12 * v, lp: f * 3, q: 2, detune: 15 });
  tone(s, d, { type: 'square', f0: f / 2, t, dur, a: 0.15, peak: 0.07 * v, lp: f * 2 });
}
export function droneNote(s: Synth, d: AudioNode, f: number, t: number, dur: number, v: number): void {
  tone(s, d, { type: 'sawtooth', f0: f, t, dur: dur + 1.5, a: 1.2, peak: 0.1 * v, lp: 260, lp1: 420, q: 1, detune: -6 });
  tone(s, d, { type: 'sine', f0: f, t, dur: dur + 1.5, a: 1.2, peak: 0.16 * v });
  tone(s, d, { type: 'sine', f0: f * 2.003, t, dur: dur + 1.5, a: 1.5, peak: 0.04 * v });
}
export function fluteNote(s: Synth, d: AudioNode, f: number, t: number, dur: number, v: number): void {
  tone(s, d, { type: 'sine', f0: f * 0.98, f1: f, t, dur: dur + 0.1, a: 0.08, peak: 0.22 * v, vib: f * 0.006, vibHz: 5.2, curve: 'hold' });
  tone(s, d, { type: 'triangle', f0: f * 2, t, dur: dur, a: 0.1, peak: 0.03 * v });
  noiseBurst(s, d, { t, dur: dur + 0.05, a: 0.06, peak: 0.05 * v, type: 'bandpass', f0: f * 2.5, q: 4 });
}
export function pluckNote(s: Synth, d: AudioNode, f: number, t: number, v: number): void {
  tone(s, d, { type: 'triangle', f0: f, t, dur: 0.8, a: 0.003, peak: 0.28 * v, lp: f * 6, lp1: f * 1.5, q: 1 });
  tone(s, d, { type: 'square', f0: f * 2, t, dur: 0.25, a: 0.002, peak: 0.04 * v, lp: f * 4 });
}
export function bassNote(s: Synth, d: AudioNode, f: number, t: number, dur: number, v: number): void {
  tone(s, d, { type: 'sawtooth', f0: f, t, dur, a: 0.01, peak: 0.2 * v, lp: 380, lp1: 150, q: 1 });
  tone(s, d, { type: 'sine', f0: f, t, dur, a: 0.01, peak: 0.3 * v });
}

// ---------- ambient blips ----------
export function birdChirp(s: Synth, d: AudioNode, t: number, g: number, r: Rnd): void {
  const n = 2 + Math.floor(r() * 4);
  const base = rr(r, 2200, 4200);
  for (let i = 0; i < n; i++) {
    const t0 = t + i * rr(r, 0.07, 0.12);
    tone(s, d, { type: 'sine', f0: base * rr(r, 0.9, 1.15), f1: base * rr(r, 1.1, 1.5), t: t0, dur: 0.05, peak: 0.05 * g });
  }
}
export function insectTrill(s: Synth, d: AudioNode, t: number, g: number, r: Rnd): void {
  const f = rr(r, 4800, 6500);
  const n = 6 + Math.floor(r() * 8);
  for (let i = 0; i < n; i++) tone(s, d, { type: 'sine', f0: f, t: t + i * 0.045, dur: 0.025, peak: 0.018 * g });
}
export function frogCroak(s: Synth, d: AudioNode, t: number, g: number, r: Rnd): void {
  const f = rr(r, 110, 190);
  const n = 1 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) tone(s, d, { type: 'square', f0: f, f1: f * 0.7, t: t + i * 0.13, dur: 0.1, peak: 0.07 * g, lp: 500, vib: 40, vibHz: 40 });
}
export function drip(s: Synth, d: AudioNode, t: number, g: number, r: Rnd): void {
  const f = rr(r, 700, 1400);
  tone(s, d, { type: 'sine', f0: f, f1: f * 1.8, t, dur: 0.07, peak: 0.05 * g });
}
