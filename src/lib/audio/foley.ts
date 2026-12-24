import { createNoiseBuffer, getAudioBus } from './audioEngine';
import { playRhodesNote } from './synthVoice';

export type KeyThockVariant = 'hover' | 'click' | 'esc';

function playFilteredBurst(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  color: 'white' | 'pink' | 'brown',
  filterType: BiquadFilterType,
  freqHz: number,
  q: number,
  duration: number,
  peakGain: number,
): void {
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, duration + 0.02, color);
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freqHz, startTime);
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peakGain, startTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(startTime);
}

export function playKeyThock(variant: KeyThockVariant = 'click'): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;
  const jitter = 0.93 + Math.random() * 0.14;
  const isHover = variant === 'hover';
  const volScale = isHover ? 0.34 : 1.0;

  // Creamy lubed PBT switch: 2.5ms stem click + resonant cavity + ultra-tight mat thump
  playFilteredBurst(ctx, master, now, 'white', 'bandpass', 3100 * jitter, 1.8, 0.005, 0.16 * volScale);
  const cavityHz = (variant === 'esc' ? 350 : isHover ? 560 : 420) * jitter;
  playFilteredBurst(ctx, master, now + 0.001, 'pink', 'bandpass', cavityHz, 4.5, 0.026, 0.32 * volScale);

  const thump = ctx.createOscillator();
  const thumpGain = ctx.createGain();
  thump.type = 'sine';
  thump.frequency.setValueAtTime((variant === 'esc' ? 128 : 145) * jitter, now);
  thump.frequency.exponentialRampToValueAtTime(72, now + 0.018);
  thumpGain.gain.setValueAtTime(0.11 * volScale, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
  thump.connect(thumpGain);
  thumpGain.connect(master);
  thump.start(now);
  thump.stop(now + 0.024);
}

export function playLampToggle(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  playFilteredBurst(ctx, master, now, 'white', 'bandpass', 3800, 2.0, 0.005, 0.22);
  playFilteredBurst(ctx, master, now + 0.016, 'white', 'bandpass', 1300, 2.2, 0.018, 0.25);
  playFilteredBurst(ctx, master, now + 0.016, 'pink', 'bandpass', 310, 3.6, 0.028, 0.24);
}

function playAirSweep(
  ctx: AudioContext,
  master: AudioNode,
  startHz: number,
  midHz: number,
  endHz: number,
  duration: number,
  peak: number,
): void {
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, duration + 0.05, 'pink');
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.95;
  filter.frequency.setValueAtTime(startHz, now);
  filter.frequency.exponentialRampToValueAtTime(midHz, now + duration * 0.45);
  filter.frequency.exponentialRampToValueAtTime(endHz, now + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + duration * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(now);
}

export function playStartTransition(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  // Rubber-stamp desk thump
  playFilteredBurst(ctx, master, now, 'pink', 'lowpass', 480, 0.8, 0.026, 0.32);
  const punch = ctx.createOscillator();
  const punchGain = ctx.createGain();
  punch.type = 'sine';
  punch.frequency.setValueAtTime(105, now);
  punch.frequency.exponentialRampToValueAtTime(46, now + 0.065);
  punchGain.gain.setValueAtTime(0.26, now);
  punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
  punch.connect(punchGain);
  punchGain.connect(master);
  punch.start(now);
  punch.stop(now + 0.085);

  // Rolling 4-note stereo felt-Rhodes unlock arpeggio
  [523.25, 783.99, 987.77, 1174.66].forEach((freq, idx) => {
    playRhodesNote(bus, {
      freq,
      delaySec: 0.07 + idx * 0.038,
      durationSec: 1.5,
      gain: 0.065,
      pan: -0.3 + idx * 0.2,
      brightness: 1500,
    });
  });

  playAirSweep(ctx, master, 220, 560, 170, 0.48, 0.15);
}

export function playBackToDesk(): void {
  playKeyThock('esc');
  const bus = getAudioBus();
  if (!bus) return;
  playAirSweep(bus.ctx, bus.master, 460, 290, 170, 0.32, 0.13);
}

export function playChairPull(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  // Caster-wheel roll across wood floor + soft wheel-pivot clicks
  playFilteredBurst(ctx, master, now, 'brown', 'lowpass', 220, 0.7, 0.42, 0.24);
  playFilteredBurst(ctx, master, now + 0.07, 'pink', 'bandpass', 520, 2.2, 0.03, 0.11);
  playFilteredBurst(ctx, master, now + 0.21, 'pink', 'bandpass', 440, 2.4, 0.03, 0.11);

  // Subtle seat-cushion settle + gas-lift puff as camera dips into seat
  playFilteredBurst(ctx, master, now + 0.48, 'pink', 'lowpass', 260, 0.85, 0.18, 0.14);
}

export function playFlagTick(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;
  playFilteredBurst(ctx, master, now, 'white', 'bandpass', 2400, 2.6, 0.008, 0.18);
  playFilteredBurst(ctx, master, now + 0.002, 'pink', 'bandpass', 680, 3.2, 0.016, 0.16);
}

export function playReviewPass(): void {
  const bus = getAudioBus();
  if (!bus) return;
  playKeyThock('click');
  [587.33, 880.0].forEach((freq, idx) => {
    playRhodesNote(bus, {
      freq,
      delaySec: 0.02 + idx * 0.055,
      durationSec: 0.85,
      gain: 0.075,
      pan: idx === 0 ? -0.15 : 0.15,
      brightness: 1350,
    });
  });
}

export function playIncidentBuzz(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  playFilteredBurst(ctx, master, now, 'pink', 'lowpass', 380, 0.9, 0.04, 0.28);
  [0, 0.11].forEach((offset) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, t);
    osc.frequency.exponentialRampToValueAtTime(132, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.09);
  });
}
