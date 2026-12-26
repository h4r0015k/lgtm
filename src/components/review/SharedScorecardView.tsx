import { onCleanup, onMount } from 'solid-js';
import { computeGrade, formatDuration } from '../../lib/reviewEngine';
import type { SharedScorePayload } from '../../lib/share/scoreLink';
import { DESK_THEMES } from '../../three/deskThemes';
import { getLanguageMeta, type GameMode, type LanguageId, type SetupId } from '../../types/setup';
import { DeskBackButton } from './DeskBackButton';
import { ProdStrikeDots } from './ProdStrikeDots';
import { RunDiffStrip } from './RunDiffStrip';

export interface SharedScorecardViewProps {
  setup: SetupId;
  shared: SharedScorePayload;
  compact?: boolean;
  onPlayChallenge: (mode: GameMode, language?: LanguageId) => void;
  onBackToDesk: () => void;
}

export function SharedScorecardView(props: SharedScorecardViewProps) {
  const accent = () => DESK_THEMES[props.setup].screenAccent;
  const grade = () =>
    computeGrade(props.shared.correct, props.shared.reviewed, props.shared.strikesLeft);
  const accuracy = () =>
    props.shared.reviewed > 0
      ? Math.round((props.shared.correct / props.shared.reviewed) * 100)
      : 0;
  const avgSec = () =>
    props.shared.reviewed > 0
      ? (props.shared.totalElapsedSec / props.shared.reviewed).toFixed(1)
      : '0.0';

  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        props.onBackToDesk();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        props.onPlayChallenge(props.shared.gameMode, props.shared.language);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    onCleanup(() => window.removeEventListener('keydown', onKeyDown));
  });

  return (
    <div class="relative flex h-full w-full flex-col bg-[#131417] text-[#efeae0] select-none">
      {/* Top HUD Bar */}
      <div
        class={`flex items-center justify-between border-b border-white/10 bg-[#1a1b20] font-mono ${
          props.compact ? 'px-3.5 py-2' : 'px-7 py-3'
        }`}
      >
        <div class="flex items-center gap-2.5 sm:gap-3.5">
          <DeskBackButton label={props.compact ? 'Menu' : 'Desk'} onClick={() => props.onBackToDesk()} />
          <span class="h-4 w-px bg-white/12" aria-hidden="true" />
          <span
            class={`leading-none text-[#d4cec3] ${
              props.compact ? 'text-[13px]' : 'text-[16px]'
            }`}
          >
            Shared Challenge
          </span>
          <span class="rounded border border-white/12 bg-black/35 px-2 py-0.5 text-[12px] text-[#aba59a]">
            {getLanguageMeta(props.shared.language).short}
          </span>
        </div>

        <ProdStrikeDots
          strikesLeft={props.shared.strikesLeft}
          title="Shared run production strikes remaining"
        />
      </div>

      {/* Centered Challenge Scorecard */}
      <div
        class={`flex min-h-0 flex-1 justify-center font-mono ${
          props.compact
            ? 'items-start overflow-y-auto px-3.5 py-4'
            : 'items-center px-10 py-8'
        }`}
      >
        <div
          class={`w-full max-w-[740px] rounded-lg border border-white/12 bg-[#16171b] ${
            props.compact ? 'p-5' : 'p-8'
          }`}
        >
          <div class="flex items-center justify-between">
            <span class="text-[12px] uppercase tracking-[0.16em] text-[#9b958a]">
              {props.shared.reviewerName
                ? `${props.shared.reviewerName}'s Scorecard · ${props.shared.gameMode === 'release' ? 'Release Week' : 'Endless Shift'}`
                : props.shared.gameMode === 'release'
                  ? 'Shared Scorecard · Release Week'
                  : 'Shared Scorecard · Endless Shift'}
            </span>
            <span
              class={`-rotate-3 rounded border px-2 py-0.5 text-[11px] font-semibold tracking-[0.16em] uppercase ${
                props.shared.strikesLeft > 0
                  ? 'border-emerald-400/50 text-emerald-300'
                  : 'border-rose-400/55 text-rose-300'
              }`}
            >
              {props.shared.strikesLeft > 0 ? 'Shipped' : 'Rolled Back'}
            </span>
          </div>

          <div class="mt-4 flex items-center gap-5">
            <div
              class="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-md text-4xl font-semibold text-white"
              style={{
                'background-color': props.shared.strikesLeft > 0 ? accent() : '#9b3535',
              }}
            >
              {grade().letter}
            </div>
            <div class="min-w-0">
              <h2 class="text-[28px] font-semibold leading-tight text-[#faf5ec]">
                {grade().title}
              </h2>
              <p class="mt-1 font-sans text-[15px] leading-snug text-[#b4aea3]">
                {grade().note}
              </p>
            </div>
          </div>

          {/* Spoiler-free run diffs strip */}
          {props.shared.bits.length > 0 && (
            <div class="mt-5">
              <RunDiffStrip
                label="Run Diffs"
                ariaLabel="Shared PR outcomes"
                tall
                outcomes={props.shared.bits.map((correct) => ({ correct }))}
              />
            </div>
          )}

          <div
            class={`mt-5 grid border-y border-white/10 py-4 text-[15px] ${
              props.compact ? 'grid-cols-2 gap-4' : 'grid-cols-4 gap-5'
            }`}
          >
            <div>
              <div class="text-[12px] text-[#8e887e]">Score</div>
              <div class="mt-1 text-[24px] font-semibold text-[#faf5ec]">
                {props.shared.score.toLocaleString()}
              </div>
            </div>
            <div>
              <div class="text-[12px] text-[#8e887e]">Accuracy</div>
              <div class="mt-1 flex items-baseline gap-1.5">
                <span class="text-[22px] font-semibold text-[#faf5ec]">
                  {props.shared.correct}/{props.shared.reviewed}
                </span>
                <span class="text-[12px] text-[#9b958a]">({accuracy()}%)</span>
              </div>
            </div>
            <div>
              <div class="text-[12px] text-[#8e887e]">Shift Time</div>
              <div class="mt-1 flex items-baseline gap-1.5">
                <span class="text-[22px] font-semibold text-[#efeae0]">
                  {formatDuration(props.shared.totalElapsedSec)}
                </span>
                <span class="text-[12px] text-[#9b958a]">({avgSec()}s)</span>
              </div>
            </div>
            <div>
              <div class="text-[12px] text-[#8e887e]">Bugs Caught</div>
              <div class="mt-1 flex items-baseline gap-1.5">
                <span class="text-[22px] font-semibold text-[#efeae0]">
                  {props.shared.bugsCaught}
                </span>
                <span class="text-[12px] text-[#9b958a]">{props.shared.strikesLeft}/3 left</span>
              </div>
            </div>
          </div>

          <div class={`mt-6 flex gap-3 ${props.compact ? 'flex-col' : ''}`}>
            <button
              type="button"
              onClick={() => props.onPlayChallenge(props.shared.gameMode, props.shared.language)}
              class="flex-1 cursor-pointer rounded py-3 text-[16px] font-semibold text-white transition hover:brightness-110"
              style={{ 'background-color': accent() }}
            >
              {props.shared.reviewerName
                ? `Beat ${props.shared.reviewerName} · ${props.shared.score.toLocaleString()} pts`
                : `Beat ${props.shared.score.toLocaleString()} pts`}
            </button>
            <button
              type="button"
              onClick={() => props.onBackToDesk()}
              class="flex-1 cursor-pointer rounded border border-white/18 bg-white/[0.04] py-3 text-[16px] text-[#f0eae0] transition hover:border-white/35 hover:bg-white/10"
            >
              {props.compact ? 'Back to Menu' : 'Back to Desk'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
