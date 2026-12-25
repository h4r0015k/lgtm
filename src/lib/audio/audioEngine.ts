const MUTE_KEY = 'lgtm:muted';
const VOLUME_KEY = 'lgtm:volume';

export interface AudioBus {
  ctx: AudioContext;
  master: GainNode;
  reverb: GainNode;
}

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let reverbSend: GainNode | null = null;
let unlocked = false;
let muted = readStoredMute();
let volume = readStoredVolume();
const unlockListeners = new Set<() => void>();

function readStoredMute(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(MUTE_KEY) === '1';
}

function readStoredVolume(): number {
  if (typeof localStorage === 'undefined') return 0.85;
  const raw = Number(localStorage.getItem(VOLUME_KEY));
  return Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 0.85;
}

function applyMasterGain(): void {
  if (!ctx || !masterGain) return;
  const target = muted ? 0.0001 : Math.max(0.0001, volume);
  masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.06);
}

function buildRoomReverb(audioCtx: AudioContext): ConvolverNode {
  const duration = 1.8;
  const len = Math.floor(audioCtx.sampleRate * duration);
  const preDelaySamples = Math.floor(audioCtx.sampleRate * 0.018);
  const impulse = audioCtx.createBuffer(2, len, audioCtx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      if (i < preDelaySamples) {
        data[i] = 0;
        continue;
      }
      const progress = (i - preDelaySamples) / Math.max(1, len - preDelaySamples);
      const env = Math.pow(1 - progress, 2.4);
      const raw = (Math.random() * 2 - 1) * env;
      lp = lp * 0.74 + raw * 0.26;
      data[i] = lp;
    }
  }
  const convolver = audioCtx.createConvolver();
  convolver.buffer = impulse;
  return convolver;
}

function ensureNodes(): AudioBus | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 12;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.12;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(limiter);
    limiter.connect(ctx.destination);

    const convolver = buildRoomReverb(ctx);
    reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.52;
    reverbSend.connect(convolver);
    convolver.connect(masterGain);
  }
  return masterGain && reverbSend ? { ctx, master: masterGain, reverb: reverbSend } : null;
}

export function isAudioMuted(): boolean {
  return muted;
}

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function getAudioVolume(): number {
  return volume;
}

export function setAudioVolume(next: number): void {
  volume = Math.min(1, Math.max(0, next));
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(VOLUME_KEY, volume.toFixed(2));
  }
  applyMasterGain();
}

export function setAudioMuted(next: boolean): void {
  muted = next;
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(MUTE_KEY, next ? '1' : '0');
  }
  applyMasterGain();
}

export function unlockAudio(): void {
  const bus = ensureNodes();
  if (!bus) return;
  if (bus.ctx.state === 'suspended') {
    void bus.ctx.resume();
  }
  applyMasterGain();
  if (!unlocked) {
    unlocked = true;
    unlockListeners.forEach((cb) => cb());
    unlockListeners.clear();
  }
}

export function onAudioUnlocked(cb: () => void): () => void {
  if (unlocked) {
    cb();
    return () => {};
  }
  unlockListeners.add(cb);
  return () => unlockListeners.delete(cb);
}

export function getAudioBus(): AudioBus | null {
  if (muted || !unlocked) return null;
  const bus = ensureNodes();
  if (bus && bus.ctx.state === 'suspended') {
    void bus.ctx.resume();
  }
  return bus;
}

export function getRawAudioBus(): AudioBus | null {
  return ensureNodes();
}

export function createNoiseBuffer(
  audioCtx: AudioContext,
  durationSec: number,
  color: 'white' | 'pink' | 'brown' = 'white',
): AudioBuffer {
  const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let lastOut = 0;
  let maxAbs = 0.0001;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    let sample = white;
    if (color === 'pink') {
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      sample = b0 + b1 + b2 + white * 0.1848;
    } else if (color === 'brown') {
      lastOut = (lastOut + 0.02 * white) / 1.02;
      sample = lastOut;
    }
    data[i] = sample;
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
  }

  const norm = 0.85 / maxAbs;
  for (let i = 0; i < length; i++) {
    data[i] *= norm;
  }
  return buffer;
}
