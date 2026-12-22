import type { Volumes } from './logic';

export interface Graph {
  master: GainNode; sfx: GainNode; music: GainNode; ambient: GainNode;
  comp: DynamicsCompressorNode; clip: WaveShaperNode; analyser: AnalyserNode;
}

function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 2048;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * 1.1) * 0.96; // never exceeds -0.35 dBFS
  }
  return c;
}

/** master -> compressor (soft limiter) -> tanh soft clip -> destination. sfx/music/ambient feed master. */
export function buildGraph(ctx: BaseAudioContext, v: Volumes): Graph {
  const master = ctx.createGain(); master.gain.value = v.master;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 10; comp.attack.value = 0.004; comp.release.value = 0.22;
  const clip = ctx.createWaveShaper(); clip.curve = softClipCurve(); clip.oversample = '2x';
  const analyser = ctx.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.5;
  const sfx = ctx.createGain(); sfx.gain.value = v.sfx;
  const music = ctx.createGain(); music.gain.value = v.music * 0.55;
  const ambient = ctx.createGain(); ambient.gain.value = v.ambient * 0.6;
  sfx.connect(master); music.connect(master); ambient.connect(master);
  master.connect(comp); comp.connect(clip); clip.connect(analyser); clip.connect(ctx.destination);
  return { master, sfx, music, ambient, comp, clip, analyser };
}

export function applyVolumes(g: Graph, v: Volumes, t: number): void {
  const set = (p: AudioParam, x: number) => { try { p.cancelScheduledValues(t); p.setTargetAtTime(x, t, 0.03); } catch { p.value = x; } };
  set(g.master.gain, v.master); set(g.sfx.gain, v.sfx); set(g.music.gain, v.music * 0.55); set(g.ambient.gain, v.ambient * 0.6);
}
