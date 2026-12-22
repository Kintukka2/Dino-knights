import type { AmbientKind } from './logic';
import { birdChirp, drip, frogCroak, insectTrill, type Synth } from './synth';

interface Bed { gain: GainNode; stop: () => void }

/** Filtered noise beds plus sparse synthesized blips (birds, insects, frogs). */
export class Ambient {
  private kind: AmbientKind = 'none';
  private bed: Bed | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private gen = 0;
  constructor(private s: Synth, private out: AudioNode) {}

  set(kind: AmbientKind): void {
    if (kind === this.kind) return;
    this.kind = kind;
    this.gen++;
    const t = this.s.ctx.currentTime;
    if (this.bed) {
      const b = this.bed; this.bed = null;
      b.gain.gain.cancelScheduledValues(t); b.gain.gain.setValueAtTime(b.gain.gain.value, t); b.gain.gain.linearRampToValueAtTime(0.0001, t + 2);
      setTimeout(() => b.stop(), 2300);
    }
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (kind === 'none') return;
    this.bed = this.makeBed(kind);
    this.bed.gain.gain.setValueAtTime(0.0001, t);
    this.bed.gain.gain.linearRampToValueAtTime(1, t + 2.5);
    this.blips(this.gen);
  }

  private makeBed(kind: Exclude<AmbientKind, 'none'>): Bed {
    const c = this.s.ctx;
    const gain = c.createGain(); gain.connect(this.out);
    const stops: (() => void)[] = [];
    const layer = (type: BiquadFilterType, f: number, q: number, level: number, lfoHz: number, lfoDepth: number) => {
      const src = c.createBufferSource(); src.buffer = this.s.noise; src.loop = true;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = c.createGain(); g.gain.value = level;
      const lfo = c.createOscillator(); lfo.frequency.value = lfoHz;
      const lg = c.createGain(); lg.gain.value = level * lfoDepth;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(fl); fl.connect(g); g.connect(gain);
      src.start(0, Math.random() * 2); lfo.start();
      stops.push(() => { try { src.stop(); lfo.stop(); } catch { /* ignore */ } try { gain.disconnect(); } catch { /* ignore */ } });
    };
    if (kind === 'grass') { layer('bandpass', 900, 0.5, 0.22, 0.11, 0.5); layer('highpass', 4500, 0.4, 0.05, 0.07, 0.8); }
    else if (kind === 'swamp') { layer('lowpass', 350, 0.5, 0.45, 0.06, 0.3); layer('bandpass', 1400, 1.2, 0.05, 0.13, 0.7); layer('highpass', 6000, 0.4, 0.03, 0.2, 0.6); }
    else { layer('bandpass', 420, 0.7, 0.42, 0.08, 0.7); layer('bandpass', 1100, 1.5, 0.14, 0.05, 0.9); }
    return { gain, stop: () => stops.forEach((f) => f()) };
  }

  private blips(gen: number): void {
    const next = 1500 + Math.random() * 5500;
    this.timer = setTimeout(() => {
      if (gen !== this.gen || this.kind === 'none') return;
      const t = this.s.ctx.currentTime + 0.05;
      const r = Math.random;
      const bed = this.bed?.gain;
      if (bed) {
        if (this.kind === 'grass') (r() < 0.65 ? birdChirp : insectTrill)(this.s, bed, t, 0.9, r);
        else if (this.kind === 'swamp') { const k = r(); (k < 0.45 ? frogCroak : k < 0.75 ? insectTrill : drip)(this.s, bed, t, 0.9, r); }
        else if (r() < 0.2) birdChirp(this.s, bed, t, 0.4, r);
      }
      this.blips(gen);
    }, next);
  }

  stop(): void { this.set('none'); }
}
