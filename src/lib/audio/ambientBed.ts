import type { SetupId } from '../../types/setup';
import { createNoiseBuffer, getRawAudioBus, isAudioMuted, isAudioUnlocked } from './audioEngine';
import { SETUP_MUSIC, playRhodesChord, playRhodesNote } from './synthVoice';

export interface AmbientBedController {
  start: (setup: SetupId) => void;
  setSetup: (setup: SetupId) => void;
  setFocusDuck: (ducked: boolean) => void;
  dispose: () => void;
}

export function createAmbientBed(): AmbientBedController {
  let started = false;
  let disposed = false;
  let currentSetup: SetupId = 'loft';
  let ducked = false;
  let barIdx = 0;
  let barTimer = 0;
  let dropletTimer = 0;
  let duckGain: GainNode | null = null;
  let setupGains: Record<SetupId, GainNode> | null = null;
  let stopSources: Array<() => void> = [];

  function scheduleBar(delayMs: number): void {
    window.clearTimeout(barTimer);
    if (disposed) return;
    const music = SETUP_MUSIC[currentSetup];
    barTimer = window.setTimeout(() => {
      if (!disposed && started && isAudioUnlocked() && !isAudioMuted() && setupGains) {
        const bus = getRawAudioBus();
        if (bus) {
          const activeMusic = SETUP_MUSIC[currentSetup];
          const dest = setupGains[currentSetup];
          const freqs = activeMusic.chords[barIdx % activeMusic.chords.length];
          barIdx += 1;

          playRhodesChord(bus, freqs, {
            durationSec: 4.3,
            brightness: activeMusic.brightness,
            gain: 0.17,
            dest,
          });

          // 2-3 sparse swung upper-register melody notes for evolving feel
          const noteOffsets = [1.15, 2.35, 3.45];
          const noteCount = barIdx % 2 === 0 ? 3 : 2;
          for (let i = 0; i < noteCount; i++) {
            const pick = activeMusic.melodies[Math.floor(Math.random() * activeMusic.melodies.length)];
            playRhodesNote(bus, {
              freq: pick,
              delaySec: noteOffsets[i] + (Math.random() - 0.5) * 0.08,
              durationSec: 1.9,
              gain: 0.036 + Math.random() * 0.014,
              pan: -0.4 + Math.random() * 0.8,
              brightness: activeMusic.brightness * 1.15,
              dest,
            });
          }
        }
      }
      scheduleBar(music.tempoMs);
    }, delayMs);
  }

  function scheduleDropletTap(): void {
    window.clearTimeout(dropletTimer);
    if (disposed) return;
    dropletTimer = window.setTimeout(() => {
      if (!disposed && started && currentSetup === 'loft' && isAudioUnlocked() && !isAudioMuted() && setupGains) {
        const bus = getRawAudioBus();
        if (bus) {
          const { ctx } = bus;
          const now = ctx.currentTime;
          const src = ctx.createBufferSource();
          src.buffer = createNoiseBuffer(ctx, 0.03, 'white');
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 1800 + Math.random() * 1400;
          filter.Q.value = 4.5;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.014 + Math.random() * 0.01, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
          src.connect(filter);
          filter.connect(gain);
          gain.connect(setupGains.loft);
          src.start(now);
        }
      }
      scheduleDropletTap();
    }, 900 + Math.floor(Math.random() * 1700));
  }

  function buildLoftRain(ctx: AudioContext, dest: GainNode): void {
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = createNoiseBuffer(ctx, 5, 'pink');
    rainSrc.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 350;
    filter.Q.value = 0.6;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.095;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.024;
    lfo.connect(lfoDepth);
    lfoDepth.connect(rainGain.gain);

    rainSrc.connect(filter);
    filter.connect(rainGain);
    rainGain.connect(dest);
    rainSrc.start();
    lfo.start();
    stopSources.push(() => {
      rainSrc.stop();
      lfo.stop();
    });
  }

  function buildStudioAir(ctx: AudioContext, dest: GainNode): void {
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = createNoiseBuffer(ctx, 4, 'pink');
    airSrc.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 0.6;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.042;
    airSrc.connect(filter);
    filter.connect(airGain);
    airGain.connect(dest);
    airSrc.start();
    stopSources.push(() => airSrc.stop());
  }

  function buildNightShiftBed(ctx: AudioContext, dest: GainNode): void {
    const fanSrc = ctx.createBufferSource();
    fanSrc.buffer = createNoiseBuffer(ctx, 4, 'brown');
    fanSrc.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 185;
    const fanGain = ctx.createGain();
    fanGain.gain.value = 0.095;
    fanSrc.connect(filter);
    filter.connect(fanGain);
    fanGain.connect(dest);
    fanSrc.start();
    stopSources.push(() => fanSrc.stop());
  }

  function applyCrossfade(setup: SetupId): void {
    const bus = getRawAudioBus();
    if (!bus || !setupGains) return;
    const now = bus.ctx.currentTime;
    (['loft', 'studio', 'nightshift'] as SetupId[]).forEach((id) => {
      setupGains![id].gain.setTargetAtTime(id === setup ? 1.0 : 0.0001, now, 0.15);
    });
  }

  return {
    start(setup: SetupId) {
      currentSetup = setup;
      if (started || disposed) return;
      const bus = getRawAudioBus();
      if (!bus) return;
      started = true;
      const { ctx, master } = bus;

      duckGain = ctx.createGain();
      duckGain.gain.value = ducked ? 0.42 : 1.0;
      duckGain.connect(master);

      const loft = ctx.createGain();
      const studio = ctx.createGain();
      const nightshift = ctx.createGain();
      [loft, studio, nightshift].forEach((g) => {
        g.gain.value = 0.0001;
        g.connect(duckGain!);
      });
      setupGains = { loft, studio, nightshift };

      buildLoftRain(ctx, loft);
      buildStudioAir(ctx, studio);
      buildNightShiftBed(ctx, nightshift);
      applyCrossfade(currentSetup);
      scheduleBar(140);
      scheduleDropletTap();
    },

    setSetup(setup: SetupId) {
      const changed = currentSetup !== setup;
      currentSetup = setup;
      if (started) {
        applyCrossfade(setup);
        if (changed) scheduleBar(180);
      }
    },

    setFocusDuck(nextDucked: boolean) {
      ducked = nextDucked;
      const bus = getRawAudioBus();
      if (bus && duckGain) {
        duckGain.gain.setTargetAtTime(nextDucked ? 0.42 : 1.0, bus.ctx.currentTime, 0.18);
      }
    },

    dispose() {
      disposed = true;
      window.clearTimeout(barTimer);
      window.clearTimeout(dropletTimer);
      stopSources.forEach((stop) => {
        try {
          stop();
        } catch {}
      });
      stopSources = [];
      setupGains = null;
      duckGain = null;
    },
  };
}
