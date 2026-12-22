/** Structural subset of the AudioEngine contract (src/audio). The shell never imports the audio module. */
export interface UiAudio {
  ui(name: string): void;
  setVolumes?(v: Partial<{ master: number; sfx: number; music: number; ambient: number }>): void;
  readonly volumes?: { master: number; sfx: number; music: number; ambient: number };
}

let sink: UiAudio | null = null;
const last = new Map<string, number>();

export function setUiAudio(audio: UiAudio | null): void {
  sink = audio;
}

/** Play a UI sound. Hover sounds are rate-limited so sweeping the mouse is not noisy. */
export function sfx(name: string): void {
  if (!sink) return;
  const now = performance.now();
  const gap = name === 'hover' || name === 'tick' ? 70 : 0;
  if (gap && now - (last.get(name) ?? 0) < gap) return;
  last.set(name, now);
  try {
    sink.ui(name);
  } catch {
    /* audio must never break the UI */
  }
}
