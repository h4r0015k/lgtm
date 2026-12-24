import type { SetupId } from '../../types/setup';
import type { AudioBus } from './audioEngine';

export interface SetupMusic {
  chords: number[][];
  melodies: number[];
  brightness: number;
  tempoMs: number;
}

export const SETUP_MUSIC: Record<SetupId, SetupMusic> = {
  loft: {
    // Fmaj9 -> Cmaj9 -> Dm9 -> Bbmaj9
    chords: [
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [130.81, 196.0, 246.94, 293.66, 329.63],
      [146.83, 220.0, 261.63, 329.63, 349.23],
      [116.54, 174.61, 220.0, 293.66, 349.23],
    ],
    melodies: [523.25, 587.33, 659.25, 783.99, 880.0],
    brightness: 860,
    tempoMs: 4800,
  },
  studio: {
    // Dadd9 -> Aadd9 -> Bm9 -> Gmaj9
    chords: [
      [146.83, 220.0, 293.66, 329.63, 369.99],
      [110.0, 164.81, 220.0, 246.94, 277.18],
      [123.47, 185.0, 220.0, 293.66, 369.99],
      [98.0, 146.83, 196.0, 246.94, 293.66],
    ],
    melodies: [440.0, 493.88, 587.33, 659.25, 739.99],
    brightness: 1120,
    tempoMs: 4600,
  },
  nightshift: {
    // Am9 -> Fmaj7#11 -> Dm9 -> Em9
    chords: [
      [110.0, 164.81, 196.0, 246.94, 261.63],
      [87.31, 130.81, 164.81, 220.0, 246.94],
      [146.83, 220.0, 261.63, 329.63, 349.23],
      [82.41, 123.47, 146.83, 196.0, 246.94],
    ],
    melodies: [659.25, 783.99, 987.77, 1046.5],
    brightness: 720,
    tempoMs: 5100,
  },
};

export interface RhodesNoteOptions {
  freq: number;
  delaySec?: number;
  durationSec?: number;
  gain: number;
  pan?: number;
  brightness?: number;
  dest?: AudioNode;
}

export function playRhodesNote(bus: AudioBus, opts: RhodesNoteOptions): void {
  const { ctx, master, reverb } = bus;
  const delay = opts.delaySec ?? 0;
  const duration = opts.durationSec ?? 2.6;
  const brightness = opts.brightness ?? 900;
  const t = ctx.currentTime + delay;

  // Dynamic low-pass pluck envelope
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.7;
  filter.frequency.setValueAtTime(brightness * 2.1, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(180, brightness * 0.55), t + 1.2);

  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, opts.pan ?? 0));

  const dryDest = opts.dest ?? master;
  filter.connect(panner);
  panner.connect(dryDest);

  const wetSend = ctx.createGain();
  wetSend.gain.value = 0.65;
  panner.connect(wetSend);
  wetSend.connect(reverb);

  // Analog detuned body pair (sine -3.5 cents, triangle +3.5 cents)
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  oscA.type = 'sine';
  oscB.type = 'triangle';
  oscA.frequency.setValueAtTime(opts.freq, t);
  oscB.frequency.setValueAtTime(opts.freq, t);
  oscA.detune.value = -3.5;
  oscB.detune.value = 3.5;

  const mixA = ctx.createGain();
  const mixB = ctx.createGain();
  mixA.gain.value = 0.82;
  mixB.gain.value = 0.18;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(opts.gain, t + 0.018);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

  oscA.connect(mixA);
  oscB.connect(mixB);
  mixA.connect(env);
  mixB.connect(env);
  env.connect(filter);

  oscA.start(t);
  oscB.start(t);
  oscA.stop(t + duration + 0.05);
  oscB.stop(t + duration + 0.05);

  // Delicate electric-piano metallic tine attack
  const tine = ctx.createOscillator();
  const tineGain = ctx.createGain();
  tine.type = 'sine';
  tine.frequency.setValueAtTime(opts.freq * 3, t);
  tineGain.gain.setValueAtTime(0.0001, t);
  tineGain.gain.linearRampToValueAtTime(opts.gain * 0.14, t + 0.006);
  tineGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  tine.connect(tineGain);
  tineGain.connect(panner);
  tine.start(t);
  tine.stop(t + 0.15);
}

export function playRhodesChord(
  bus: AudioBus,
  freqs: number[],
  opts: { durationSec: number; brightness: number; gain: number; dest?: AudioNode },
): void {
  const perVoice = opts.gain / Math.max(1, freqs.length * 0.68);
  freqs.forEach((freq, idx) => {
    const pan = freqs.length > 1 ? -0.35 + (idx / (freqs.length - 1)) * 0.7 : 0;
    playRhodesNote(bus, {
      freq,
      delaySec: idx * 0.032,
      durationSec: opts.durationSec,
      gain: perVoice,
      pan,
      brightness: opts.brightness,
      dest: opts.dest,
    });
  });
}
