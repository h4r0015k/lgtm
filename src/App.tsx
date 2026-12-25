import { Show, createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import { render } from 'solid-js/web';
import { MacScreenRouter } from './components/MacScreenRouter';
import { RightStartPanel } from './components/RightStartPanel';
import { SetupSwitcher } from './components/SetupSwitcher';
import { createAmbientBed } from './lib/audio/ambientBed';
import {
  getAudioVolume,
  isAudioMuted,
  onAudioUnlocked,
  setAudioMuted,
  setAudioVolume,
  unlockAudio,
} from './lib/audio/audioEngine';
import {
  playBackToDesk,
  playChairPull,
  playKeyThock,
  playLampToggle,
  playReviewPass,
  playStartTransition,
} from './lib/audio/foley';
import { readCareerProfile } from './lib/careerProfile';
import { computeGrade } from './lib/reviewEngine';
import {
  DEFAULT_REVIEWER_NAME,
  readReviewerName,
  sanitizeReviewerName,
  saveReviewerName,
} from './lib/reviewerProfile';
import {
  clearScoreQueryParam,
  decodeScoreFromSearch,
  type SharedScorePayload,
} from './lib/share/scoreLink';
import { WorkstationScene } from './three/WorkstationScene';
import { SCREEN_PX_H, SCREEN_PX_W } from './three/constants';
import type { CameraMode, GameMode, LanguageId, SetupId } from './types/setup';

const SETUP_KEY = 'lgtm:setup';
const LANG_KEY = 'lgtm:lang';

function readStoredSetup(): SetupId {
  const val = localStorage.getItem(SETUP_KEY);
  if (val === 'loft' || val === 'studio' || val === 'nightshift') return val;
  if (val === 'chill') return 'loft';
  if (val === 'work') return 'studio';
  if (val === 'hacker') return 'nightshift';
  return 'loft';
}

function dismissBootLoader(): void {
  const loader = document.getElementById('boot-loader');
  if (!loader || loader.classList.contains('is-hidden')) return;
  const status = document.getElementById('boot-status');
  if (status) status.textContent = 'Ready';
  loader.classList.add('is-hidden');
  let removed = false;
  const cleanup = () => {
    if (removed) return;
    removed = true;
    loader.remove();
  };
  loader.addEventListener('transitionend', cleanup, { once: true });
  window.setTimeout(cleanup, 420);
}

function showBootError(message: string): void {
  const loader = document.getElementById('boot-loader');
  if (!loader) return;
  const status = document.getElementById('boot-status');
  if (status) status.textContent = message;
  const track = loader.querySelector('.boot-track');
  if (track instanceof HTMLElement) track.style.display = 'none';
}

export default function App() {
  const initialShared =
    typeof window !== 'undefined' ? decodeScoreFromSearch(window.location.search) : null;
  const [setup, setSetup] = createSignal<SetupId>(readStoredSetup());
  const [language, setLanguage] = createSignal<LanguageId>('ts');
  const [cameraMode, setCameraMode] = createSignal<CameraMode>(initialShared ? 'focus' : 'menu');
  const [gameMode, setGameMode] = createSignal<GameMode>('release');
  const [sharedScore, setSharedScore] = createSignal<SharedScorePayload | null>(initialShared);
  const [screenAwake, setScreenAwake] = createSignal(Boolean(initialShared));
  const [reviewerName, setReviewerName] = createSignal(readReviewerName());
  const [needsLogin, setNeedsLogin] = createSignal(false);
  const [muted, setMuted] = createSignal(isAudioMuted());
  const [volume, setVolume] = createSignal(getAudioVolume());
  const [sceneReady, setSceneReady] = createSignal(false);

  const ambientBed = createAmbientBed();
  let viewportRef: HTMLDivElement | undefined;
  let scene: WorkstationScene | undefined;
  let hasPlayedSitSound = false;
  let wakeTimer: number | undefined;
  let mountRafId: number | undefined;
  let readyDelayTimer: number | undefined;
  let failsafeTimer: number | undefined;
  let settled = false;

  const clearWakeTimer = () => {
    if (wakeTimer !== undefined) {
      window.clearTimeout(wakeTimer);
      wakeTimer = undefined;
    }
  };

  const selectSetup = (id: SetupId) => {
    unlockAudio();
    playLampToggle();
    scene?.pulseKeys(2);
    setSetup(id);
    localStorage.setItem(SETUP_KEY, id);
  };

  const selectLanguage = (lang: LanguageId) => {
    if (lang !== 'ts') return;
    unlockAudio();
    playKeyThock('click');
    scene?.pulseKeys(1);
    setLanguage(lang);
    localStorage.setItem(LANG_KEY, lang);
  };

  const resolvedReviewerName = () => reviewerName() || DEFAULT_REVIEWER_NAME;

  const startGame = (mode: GameMode) => {
    clearWakeTimer();
    unlockAudio();
    playStartTransition();
    if (!hasPlayedSitSound && cameraMode() === 'menu') {
      hasPlayedSitSound = true;
      playChairPull();
      setScreenAwake(false);
      wakeTimer = window.setTimeout(() => {
        wakeTimer = undefined;
        setScreenAwake(true);
      }, 480);
    } else {
      setScreenAwake(true);
    }
    scene?.pulseKeys(3);
    scene?.setPagerAlert(false);
    scene?.setBossTension(false);
    setGameMode(mode);
    setNeedsLogin(true);
    setCameraMode('focus');
  };

  const handleUnlock = (rawName: string) => {
    saveReviewerName(rawName);
    setReviewerName(sanitizeReviewerName(rawName));
    playReviewPass();
    scene?.pulseKeys(2);
    setNeedsLogin(false);
  };

  const backToDesk = () => {
    clearWakeTimer();
    unlockAudio();
    playBackToDesk();
    scene?.setPagerAlert(false);
    scene?.setBossTension(false);
    scene?.setTrophies(readCareerProfile().trophies);
    setScreenAwake(false);
    setNeedsLogin(false);
    setCameraMode('menu');
  };

  const playSharedChallenge = (mode: GameMode) => {
    clearScoreQueryParam();
    setSharedScore(null);
    startGame(mode);
  };

  const exitSharedScore = () => {
    clearScoreQueryParam();
    setSharedScore(null);
    backToDesk();
  };

  const toggleMute = () => {
    const next = !muted();
    setMuted(next);
    setAudioMuted(next);
    if (!next) {
      unlockAudio();
      playKeyThock('click');
    }
  };

  const changeVolume = (next: number) => {
    unlockAudio();
    setVolume(next);
    setAudioVolume(next);
    if (muted() && next > 0) {
      setMuted(false);
      setAudioMuted(false);
    }
  };

  onMount(() => {
    if (!viewportRef) return;
    const macScreenEl = document.createElement('div');
    macScreenEl.className = 'css3d-screen-surface overflow-hidden rounded-[6px]';
    macScreenEl.style.width = `${SCREEN_PX_W}px`;
    macScreenEl.style.height = `${SCREEN_PX_H}px`;

    const disposeScreen = render(
      () => (
        <MacScreenRouter
          cameraMode={cameraMode()}
          screenAwake={screenAwake()}
          setup={setup()}
          gameMode={gameMode()}
          reviewerName={reviewerName()}
          resolvedReviewerName={resolvedReviewerName()}
          needsLogin={needsLogin()}
          sharedScore={sharedScore()}
          onUnlock={handleUnlock}
          onBackToDesk={backToDesk}
          onTypeKey={() => {
            playKeyThock('hover');
            scene?.pulseKeys(1);
          }}
          onPlaySharedChallenge={playSharedChallenge}
          onExitSharedScore={exitSharedScore}
          onAlertStateChange={(alert) => scene?.setPagerAlert(alert)}
          onBossModeChange={(boss) => scene?.setBossTension(boss)}
          onTrophiesUpdated={(trophies) => scene?.setTrophies(trophies)}
        />
      ),
      macScreenEl,
    );

    const markSceneReady = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(failsafeTimer);
      setSceneReady(true);
      dismissBootLoader();
    };

    const mountTime = performance.now();
    const minFloor = initialShared ? 0 : 280;
    failsafeTimer = window.setTimeout(markSceneReady, 4500);

    mountRafId = requestAnimationFrame(() => {
      if (!viewportRef) return;
      try {
        scene = new WorkstationScene({
          container: viewportRef,
          macScreenEl,
          initialTheme: setup(),
          initialTrophies: readCareerProfile().trophies,
          onFirstFrame: () => {
            const fontsReady = document.fonts?.ready ?? Promise.resolve();
            const fontCap = new Promise<void>((r) => window.setTimeout(r, 600));
            void Promise.race([fontsReady, fontCap]).then(() => {
              const remaining = Math.max(0, minFloor - (performance.now() - mountTime));
              if (remaining > 0) {
                readyDelayTimer = window.setTimeout(markSceneReady, remaining);
              } else {
                markSceneReady();
              }
            });
          },
        });
      } catch {
        window.clearTimeout(failsafeTimer);
        showBootError('WebGL is required to run the 3D desk.');
        return;
      }
      if (cameraMode() === 'focus') {
        scene.setMode('focus', true);
      }
    });

    const stopUnlockSub = onAudioUnlocked(() => ambientBed.start(setup()));
    const onGestureUnlock = () => unlockAudio();
    window.addEventListener('pointerdown', onGestureUnlock, { once: true });
    window.addEventListener('keydown', onGestureUnlock, { once: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (!sceneReady()) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '1') selectSetup('loft');
      else if (e.key === '2') selectSetup('studio');
      else if (e.key === '3') selectSetup('nightshift');
      else if (e.key === 'm' || e.key === 'M') toggleMute();
      else if (e.key === 'Enter' && cameraMode() === 'menu') startGame('release');
    };
    window.addEventListener('keydown', onKeyDown);

    onCleanup(() => {
      if (mountRafId !== undefined) cancelAnimationFrame(mountRafId);
      window.clearTimeout(readyDelayTimer);
      window.clearTimeout(failsafeTimer);
      clearWakeTimer();
      stopUnlockSub();
      window.removeEventListener('pointerdown', onGestureUnlock);
      window.removeEventListener('keydown', onGestureUnlock);
      window.removeEventListener('keydown', onKeyDown);
      ambientBed.dispose();
      disposeScreen();
      scene?.dispose();
    });
  });

  createEffect(() => {
    const active = setup();
    scene?.applyTheme(active);
    ambientBed.setSetup(active);
  });

  createEffect(() => {
    const mode = cameraMode();
    scene?.setMode(mode);
    ambientBed.setFocusDuck(mode === 'focus');
  });

  createEffect(() => {
    const shared = sharedScore();
    if (shared) {
      const grade = computeGrade(shared.correct, shared.reviewed, shared.strikesLeft);
      document.title = shared.reviewerName
        ? `${shared.reviewerName} scored Grade ${grade.letter} (${shared.score.toLocaleString()} pts) — LGTM?`
        : `Grade ${grade.letter} (${shared.score.toLocaleString()} pts) — LGTM?`;
    } else {
      document.title = 'LGTM? — AI Pull Request Review Game';
    }
  });

  return (
    <main
      aria-label="LGTM? AI Pull Request Review Game"
      class="relative h-screen w-screen overflow-hidden bg-[#161310]"
    >
      <div ref={viewportRef} class="absolute inset-0" />
      <Show when={sceneReady() && cameraMode() === 'menu'}>
        <RightStartPanel
          setup={setup()}
          language={language()}
          muted={muted()}
          volume={volume()}
          onSelectLanguage={selectLanguage}
          onStartGame={startGame}
          onToggleMute={toggleMute}
          onChangeVolume={changeVolume}
          onHoverAction={() => {
            playKeyThock('hover');
            scene?.pulseKeys(1);
          }}
        />
        <SetupSwitcher setup={setup()} onSelect={selectSetup} />
      </Show>
    </main>
  );
}
