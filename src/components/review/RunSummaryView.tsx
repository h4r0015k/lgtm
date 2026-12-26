import { For, Show, createEffect, createSignal } from 'solid-js';
import {
  ACHIEVEMENT_META,
  type CareerDelta,
  TROPHY_LABELS,
} from '../../lib/careerProfile';
import { computeGrade, formatDuration, type RunHistoryEntry } from '../../lib/reviewEngine';
import type { ShareSummaryData } from '../../lib/share/formatShareText';
import { getLanguageMeta, type GameMode, type LanguageId } from '../../types/setup';
import { AuditDiffModal } from './AuditDiffModal';
import { RunDiffStrip } from './RunDiffStrip';
import { ShareBar } from './ShareBar';

export interface RunSummaryViewProps {
  reviewerName: string;
  language: LanguageId;
  gameMode: GameMode;
  reviewed: number;
  correct: number;
  bugsCaught: number;
  strikesLeft: number;
  score: number;
  bestScore: number;
  totalElapsedSec: number;
  history: RunHistoryEntry[];
  careerDelta: CareerDelta | null;
  accent: string;
  compact?: boolean;
  onInspectChange?: (open: boolean) => void;
  onNewRun: () => void;
  onBackToDesk: () => void;
}

export function RunSummaryView(props: RunSummaryViewProps) {
  const [inspectIdx, setInspectIdx] = createSignal<number | null>(null);
  createEffect(() => {
    props.onInspectChange?.(inspectIdx() !== null);
  });
  const grade = () => computeGrade(props.correct, props.reviewed, props.strikesLeft);
  const accuracy = () => (props.reviewed > 0 ? Math.round((props.correct / props.reviewed) * 100) : 0);
  const avgSec = () => {
    if (props.history.length === 0) return '0.0s';
    const sum = props.history.reduce((acc, h) => acc + h.elapsedSec, 0);
    return `${(sum / props.history.length).toFixed(1)}s`;
  };
  const isNewBest = () => props.score > 0 && props.score >= props.bestScore;
  const shareData = (): ShareSummaryData => ({
    reviewerName: props.reviewerName,
    language: props.language,
    gameMode: props.gameMode,
    gradeLetter: grade().letter,
    gradeTitle: grade().title,
    gradeNote: grade().note,
    reviewed: props.reviewed,
    correct: props.correct,
    bugsCaught: props.bugsCaught,
    strikesLeft: props.strikesLeft,
    score: props.score,
    totalElapsedSec: props.totalElapsedSec,
    history: props.history,
    accent: props.accent,
  });

  return (
    <div
      class={`flex min-h-0 flex-1 justify-center font-mono ${
        props.compact
          ? 'items-start overflow-y-auto px-3.5 py-4'
          : 'items-center px-10 py-6'
      }`}
    >
      <div
        class={`w-full max-w-[1120px] overflow-hidden rounded-lg border border-white/12 bg-[#16171b] ${
          props.compact ? 'flex flex-col' : 'grid grid-cols-12'
        }`}
      >
        {/* Left: Release Sign-Off & Share */}
        <div
          class={`flex flex-col justify-between ${
            props.compact ? 'p-4' : 'col-span-6 p-6'
          }`}
        >
          <div>
            <div class="flex items-center justify-between">
              <span class="text-[12px] uppercase tracking-[0.16em] text-[#9b958a]">
                {props.gameMode === 'release'
                  ? `Release Sign-Off · ${getLanguageMeta(props.language).short} · ${props.reviewerName}`
                  : `Endless Shift · ${getLanguageMeta(props.language).short} · ${props.reviewerName}`}
              </span>
              <span
                class={`-rotate-3 rounded border px-2 py-0.5 text-[11px] font-semibold tracking-[0.16em] uppercase ${
                  props.strikesLeft > 0
                    ? 'border-emerald-400/50 text-emerald-300'
                    : 'border-rose-400/55 text-rose-300'
                }`}
              >
                {props.strikesLeft > 0 ? 'Shipped' : 'Rolled Back'}
              </span>
            </div>

            <div class="mt-3 flex items-center gap-4">
              <div
                class="flex h-16 w-16 shrink-0 items-center justify-center rounded-md text-3xl font-semibold text-white"
                style={{ 'background-color': props.strikesLeft > 0 ? props.accent : '#9b3535' }}
              >
                {grade().letter}
              </div>
              <div class="min-w-0">
                <h2 class="text-[25px] font-semibold leading-tight text-[#faf5ec]">
                  {grade().title}
                </h2>
                <p class="mt-1 font-sans text-[14px] leading-snug text-[#b4aea3]">
                  {grade().note}
                </p>
              </div>
            </div>

            {/* Compact visual run strip */}
            <div class="mt-4">
              <RunDiffStrip outcomes={props.history.slice(0, 16)} />
            </div>

            <div class="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-white/10 py-3.5 text-[15px]">
              <div>
                <div class="text-[12px] text-[#8e887e]">Score</div>
                <div class="mt-0.5 flex items-baseline gap-2">
                  <span class="text-[22px] font-semibold text-[#faf5ec]">
                    {props.score.toLocaleString()}
                  </span>
                  <span
                    class="text-[11px] uppercase tracking-wider"
                    style={{ color: isNewBest() ? props.accent : '#8e887e' }}
                  >
                    {isNewBest()
                      ? 'New Best'
                      : `Best ${props.bestScore.toLocaleString()}`}
                  </span>
                </div>
              </div>
              <div>
                <div class="text-[12px] text-[#8e887e]">Accuracy</div>
                <div class="mt-0.5 flex items-baseline gap-2">
                  <span class="text-[22px] font-semibold text-[#faf5ec]">
                    {props.correct} / {props.reviewed}
                  </span>
                  <span class="text-[13px] text-[#9b958a]">({accuracy()}%)</span>
                </div>
              </div>
              <div>
                <div class="text-[12px] text-[#8e887e]">Shift Time</div>
                <div class="mt-0.5 flex items-baseline gap-2">
                  <span class="text-[19px] font-semibold text-[#efeae0]">
                    {formatDuration(props.totalElapsedSec)}
                  </span>
                  <span class="text-[13px] text-[#9b958a]">({avgSec()}/PR)</span>
                </div>
              </div>
              <div>
                <div class="text-[12px] text-[#8e887e]">Bugs Caught</div>
                <div class="mt-0.5 flex items-baseline gap-2">
                  <span class="text-[19px] font-semibold text-[#efeae0]">{props.bugsCaught}</span>
                  <span class="text-[13px] text-[#9b958a]">
                    &middot; {props.strikesLeft}/3 prod left
                  </span>
                </div>
              </div>
            </div>

            <Show when={props.careerDelta}>
              {(cd) => (
                <div class="mt-3 rounded border border-white/10 bg-black/25 px-3.5 py-2.5 text-[12px]">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-[#efeae0]">
                      {cd().nextRank.level} &middot; {cd().nextRank.title}
                    </span>
                    <div class="flex items-center gap-2">
                      <Show when={cd().leveledUp}>
                        <span class="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                          Promoted
                        </span>
                      </Show>
                      <span class="text-emerald-300">+{cd().xpGained} XP</span>
                    </div>
                  </div>
                  <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      class="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${cd().nextRank.progressPct}%`,
                        'background-color': props.accent,
                      }}
                    />
                  </div>
                  <Show when={cd().newTrophies.length > 0 || cd().newAchievements.length > 0}>
                    <div class="mt-2 flex flex-wrap gap-1.5">
                      <For each={cd().newTrophies}>
                        {(trophy) => (
                          <span class="rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-200">
                            Desk: {TROPHY_LABELS[trophy]}
                          </span>
                        )}
                      </For>
                      <For each={cd().newAchievements}>
                        {(ach) => (
                          <span class="rounded border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-200">
                            {ACHIEVEMENT_META[ach].title}
                          </span>
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              )}
            </Show>
          </div>

          <ShareBar data={shareData()} compact={props.compact} />

          <div class="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => props.onNewRun()}
              class="flex-1 cursor-pointer rounded py-2.5 text-[15px] font-semibold text-white transition hover:brightness-110"
              style={{ 'background-color': props.accent }}
            >
              New Run
            </button>
            <button
              type="button"
              onClick={() => props.onBackToDesk()}
              class="flex-1 cursor-pointer rounded border border-white/18 bg-white/[0.04] py-2.5 text-[15px] text-[#f0eae0] transition hover:border-white/35 hover:bg-white/10"
            >
              {props.compact ? 'Back to Menu' : 'Back to Desk'}
            </button>
          </div>
        </div>

        {/* PR Audit Log */}
        <div
          class={`flex min-h-0 flex-col bg-[#121317] ${
            props.compact
              ? 'border-t border-white/10 p-4'
              : 'col-span-6 border-l border-white/10 p-5'
          }`}
        >
          <div class="flex items-center justify-between border-b border-white/10 pb-2.5 text-[12px] uppercase tracking-wider text-[#9b958a]">
            <span>PR Audit Log</span>
            <span class="normal-case tracking-normal text-[#7f796f]">
              {props.compact ? 'Tap row' : 'Click any PR to inspect'} &middot;{' '}
              {props.correct}/{props.reviewed} Clean
            </span>
          </div>
          <div
            class={`mac-scroll mt-1 flex-1 divide-y divide-white/[0.06] overflow-y-auto pr-1 text-[13px] ${
              props.compact ? 'max-h-[300px]' : 'max-h-[430px]'
            }`}
          >
            <For each={props.history}>
              {(entry, idx) => (
                <button
                  type="button"
                  disabled={!entry.pr}
                  onClick={() => {
                    if (entry.pr) setInspectIdx(idx());
                  }}
                  class={`flex w-full items-center justify-between gap-3 rounded px-1.5 py-2.5 text-left transition ${
                    entry.pr ? 'cursor-pointer hover:bg-white/[0.04]' : 'cursor-default'
                  }`}
                >
                  <div class="flex min-w-0 items-center gap-2">
                    <span class={entry.correct ? 'text-emerald-400' : 'text-rose-400'}>
                      {entry.correct ? '✓' : '✗'}
                    </span>
                    <span class="shrink-0 text-[#8e887e]">#{entry.prNumber}</span>
                    <Show when={entry.round === 2}>
                      <span class="shrink-0 rounded border border-sky-400/35 bg-sky-500/12 px-1 py-0.5 text-[9px] font-semibold text-sky-200 uppercase">
                        R2
                      </span>
                    </Show>
                    <span class="truncate text-[#e6e0d5]">{entry.title}</span>
                  </div>
                  <div class="flex shrink-0 items-center gap-2.5 text-[12px] tabular-nums">
                    <span class="text-[#8e887e]">
                      {entry.elapsedSec >= 60 ? formatDuration(entry.elapsedSec) : `${entry.elapsedSec}s`}
                    </span>
                    <span class={`w-10 text-right ${entry.correct ? 'text-emerald-300' : 'text-rose-300/90'}`}>
                      {entry.correct ? `+${entry.points}` : entry.confident ? '-2' : '-1'}
                    </span>
                    <Show when={entry.pr}>
                      <span class="text-[#7f796f]">&rsaquo;</span>
                    </Show>
                  </div>
                </button>
              )}
            </For>
          </div>
        </div>
      </div>

      <Show when={inspectIdx() !== null}>
        <AuditDiffModal
          entries={props.history}
          selectedIndex={inspectIdx()!}
          accent={props.accent}
          compact={props.compact}
          onSelectIndex={(next) => setInspectIdx(next)}
          onClose={() => setInspectIdx(null)}
        />
      </Show>
    </div>
  );
}
