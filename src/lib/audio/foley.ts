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

  // Low desk thud + descending sawtooth rollback buzz
  playFilteredBurst(ctx, master, now, 'pink', 'lowpass', 420, 0.9, 0.055, 0.32);

  const buzz = ctx.createOscillator();
  const buzzFilter = ctx.createBiquadFilter();
  const buzzGain = ctx.createGain();
  buzz.type = 'sawtooth';
  buzz.frequency.setValueAtTime(280, now);
  buzz.frequency.exponentialRampToValueAtTime(95, now + 0.34);
  buzzFilter.type = 'lowpass';
  buzzFilter.frequency.setValueAtTime(720, now);
  buzzGain.gain.setValueAtTime(0.0001, now);
  buzzGain.gain.linearRampToValueAtTime(0.22, now + 0.014);
  buzzGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
  buzz.connect(buzzFilter);
  buzzFilter.connect(buzzGain);
  buzzGain.connect(master);
  buzz.start(now);
  buzz.stop(now + 0.38);

  // Crisp PagerDuty-style double-beep in midrange (920Hz -> 650Hz)
  [
    { offset: 0.02, freq: 920 },
    { offset: 0.16, freq: 650 },
  ].forEach(({ offset, freq }) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);
    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.125);
  });
}

export function playProdOffline(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  playFilteredBurst(ctx, master, now, 'pink', 'lowpass', 380, 0.9, 0.08, 0.34);

  // Power-down bass drop
  const drop = ctx.createOscillator();
  const dropLp = ctx.createBiquadFilter();
  const dropGain = ctx.createGain();
  drop.type = 'sawtooth';
  drop.frequency.setValueAtTime(300, now);
  drop.frequency.exponentialRampToValueAtTime(78, now + 0.55);
  dropLp.type = 'lowpass';
  dropLp.frequency.setValueAtTime(950, now);
  dropGain.gain.setValueAtTime(0.0001, now);
  dropGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
  dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
  drop.connect(dropLp);
  dropLp.connect(dropGain);
  dropGain.connect(master);
  drop.start(now);
  drop.stop(now + 0.58);

  // 3-step descending outage siren (880Hz -> 659Hz -> 440Hz)
  [
    { offset: 0, freq: 880 },
    { offset: 0.15, freq: 659.25 },
    { offset: 0.3, freq: 440 },
  ].forEach(({ offset, freq }) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.15);
  });
}

export function playStampSlam(good: boolean): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  // Heavy physical rubber-stamp slam onto paper + desk mat
  playFilteredBurst(ctx, master, now, 'white', 'bandpass', 1750, 1.4, 0.014, 0.24);
  playFilteredBurst(ctx, master, now, 'pink', 'lowpass', 320, 0.85, 0.06, 0.36);

  const thud = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(good ? 118 : 96, now);
  thud.frequency.exponentialRampToValueAtTime(good ? 46 : 38, now + 0.085);
  thudGain.gain.setValueAtTime(0.32, now);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
  thud.connect(thudGain);
  thudGain.connect(master);
  thud.start(now);
  thud.stop(now + 0.105);

  if (good) {
    playReviewPass();
  } else {
    playIncidentBuzz();
  }
}

export function playSlackPing(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  [
    { offset: 0, freq: 620, dur: 0.09 },
    { offset: 0.085, freq: 880, dur: 0.14 },
  ].forEach(({ offset, freq, dur }) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.15, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  });
}

export function playScanPing(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  [660, 1180].forEach((freq, idx) => {
    const t = now + idx * 0.065;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.17, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.2);
  });
}

export function playComboUp(streak: number): void {
  const bus = getAudioBus();
  if (!bus) return;
  const notes = streak >= 4 ? [784, 1046.5, 1318.5] : streak >= 3 ? [698.46, 987.77] : [659.25, 880];
  notes.forEach((freq, idx) => {
    playRhodesNote(bus, {
      freq,
      delaySec: 0.06 + idx * 0.045,
      durationSec: 0.55,
      gain: 0.055,
      pan: idx % 2 === 0 ? -0.18 : 0.18,
      brightness: 1700,
    });
  });
}

export function playRushChime(rushStreak: number): void {
  const bus = getAudioBus();
  if (!bus) return;
  const notes =
    rushStreak >= 3 ? [880, 1108.73, 1318.51] : rushStreak === 2 ? [783.99, 1046.5] : [659.25];
  notes.forEach((freq, idx) => {
    playRhodesNote(bus, {
      freq,
      delaySec: 0.05 + idx * 0.04,
      durationSec: 0.48,
      gain: 0.052,
      pan: idx % 2 === 0 ? -0.15 : 0.15,
      brightness: 1850,
    });
  });
}

export function playBossAlert(): void {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, master } = bus;
  const now = ctx.currentTime;

  [
    { offset: 0, low: 165, mid: 440 },
    { offset: 0.17, low: 132, mid: 330 },
  ].forEach(({ offset, low, mid }) => {
    const t = now + offset;
    const oscLow = ctx.createOscillator();
    const gLow = ctx.createGain();
    oscLow.type = 'triangle';
    oscLow.frequency.setValueAtTime(low, t);
    oscLow.frequency.exponentialRampToValueAtTime(low * 0.72, t + 0.14);
    gLow.gain.setValueAtTime(0.0001, t);
    gLow.gain.linearRampToValueAtTime(0.18, t + 0.012);
    gLow.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    oscLow.connect(gLow);
    gLow.connect(master);
    oscLow.start(t);
    oscLow.stop(t + 0.17);

    const oscMid = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gMid = ctx.createGain();
    oscMid.type = 'sawtooth';
    oscMid.frequency.setValueAtTime(mid, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, t);
    gMid.gain.setValueAtTime(0.0001, t);
    gMid.gain.linearRampToValueAtTime(0.16, t + 0.012);
    gMid.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    oscMid.connect(lp);
    lp.connect(gMid);
    gMid.connect(master);
    oscMid.start(t);
    oscMid.stop(t + 0.16);
  });
}

export function playLevelUp(): void {
  const bus = getAudioBus();
  if (!bus) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    playRhodesNote(bus, {
      freq,
      delaySec: 0.04 + idx * 0.07,
      durationSec: 1.25,
      gain: 0.07,
      pan: -0.25 + idx * 0.16,
      brightness: 1650,
    });
  });
}
