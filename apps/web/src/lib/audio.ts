const CUE_KEY = 'playroom.audioCue';

export const SHAKE_IT_CUES = [
  'intro',
  'howto',
  'start',
  'countdown',
  'buzzers',
  'buzz',
  'correct',
  'incorrect',
  'steal',
  'time',
  'round',
  'leaderboard',
  'complete',
  'victory',
] as const;

export type ShakeItCueName = (typeof SHAKE_IT_CUES)[number];

export interface LocalAudioAsset {
  name: string;
  src: string;
  attribution?: string;
}

const localAssets = new Map<string, LocalAudioAsset>();

export function registerLocalAudioAssets(assets: LocalAudioAsset[]): void {
  for (const asset of assets) {
    localAssets.set(asset.name, asset);
  }
}

export function listLocalAudioAssets(): LocalAudioAsset[] {
  return [...localAssets.values()];
}

let context: AudioContext | null = null;

function audioContext(): AudioContext {
  context ??= new AudioContext();
  return context;
}

export async function unlockAudio(): Promise<void> {
  const ctx = audioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
}

function tone(frequency: number, duration: number, volume: number, type: OscillatorType = 'sine'): void {
  const ctx = audioContext();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.value = volume;
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start();
  oscillator.stop(ctx.currentTime + duration);
}

function playRegisteredAsset(name: string, volume: number): boolean {
  const asset = localAssets.get(name);
  if (!asset) {
    return false;
  }
  const audio = new Audio(asset.src);
  audio.volume = Math.min(1, Math.max(0, volume));
  void audio.play().catch(() => undefined);
  return true;
}

function cues(volume: number): Record<string, () => void> {
  const level = Math.min(1, Math.max(0, volume));
  return {
    intro: () => {
      tone(392, 0.12, 0.08 * level);
      tone(523, 0.18, 0.08 * level);
    },
    howto: () => tone(349, 0.12, 0.06 * level),
    start: () => {
      tone(392, 0.12, 0.08 * level);
      tone(523, 0.18, 0.08 * level);
    },
    countdown: () => tone(440, 0.08, 0.06 * level),
    buzzers: () => tone(587, 0.1, 0.07 * level, 'triangle'),
    buzz: () => tone(220, 0.16, 0.1 * level, 'square'),
    correct: () => tone(660, 0.2, 0.08 * level),
    incorrect: () => tone(160, 0.22, 0.08 * level, 'sawtooth'),
    steal: () => tone(494, 0.14, 0.08 * level, 'triangle'),
    time: () => tone(300, 0.1, 0.07 * level),
    round: () => tone(494, 0.16, 0.07 * level),
    leaderboard: () => tone(494, 0.16, 0.07 * level),
    complete: () => {
      tone(523, 0.16, 0.08 * level);
      tone(659, 0.2, 0.08 * level);
      tone(784, 0.28, 0.08 * level);
    },
    victory: () => {
      tone(523, 0.16, 0.08 * level);
      tone(659, 0.2, 0.08 * level);
      tone(784, 0.28, 0.08 * level);
    },
    prompt: () => tone(330, 0.16, 0.07 * level, 'triangle'),
    writing: () => tone(262, 0.12, 0.06 * level),
    lock: () => tone(196, 0.14, 0.07 * level, 'square'),
    reveal: () => tone(392, 0.14, 0.07 * level),
    voting: () => tone(349, 0.16, 0.07 * level, 'triangle'),
    premiere: () => tone(523, 0.18, 0.08 * level, 'triangle'),
  };
}

export function playCue(cue: { id: number; name: string } | null, volume: number, muted: boolean, storageKey = CUE_KEY): void {
  if (!cue || muted || volume <= 0) {
    return;
  }
  const last = Number(sessionStorage.getItem(storageKey) ?? '0');
  if (cue.id <= last) {
    return;
  }
  sessionStorage.setItem(storageKey, String(cue.id));
  if (playRegisteredAsset(cue.name, volume)) {
    return;
  }
  const play = cues(volume)[cue.name];
  if (!play) {
    return;
  }
  void unlockAudio().then(() => {
    play();
  }).catch(() => undefined);
}
