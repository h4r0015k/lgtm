import { Show } from 'solid-js';
import { getLanguageMeta, type GameMode, type LanguageId } from '../../types/setup';
import { DeskBackButton } from './DeskBackButton';
import { ProdStrikeDots } from './ProdStrikeDots';
import { ProdUptimeMonitor } from './ProdUptimeMonitor';

export interface ReviewTopBarProps {
  language: LanguageId;
  gameMode: GameMode;
  finished: boolean;
  paused: boolean;
  correct: number;
  score: number;
  streak: number;
  rushStreak: number;
  comboMultiplier: number;
  clockLabel: string;
  isBoss: boolean;
  round?: 1 | 2;
  prNumber: number;
  prIndex: number;
  deckLength: number;
  strikesLeft: number;
  compact?: boolean;
  onRequestExit: () => void;
}

export function ReviewTopBar(props: ReviewTopBarProps) {
  const modeLabel = () => {
    if (props.finished) {
      return props.gameMode === 'release' ? 'Release Week · Complete' : 'Endless · Complete';
    }
    return props.gameMode === 'release' ? 'Release Week' : `Endless · ${props.correct} clean`;
  };

  const comboStyle = () => {
    if (props.streak >= 4) return 'border-orange-400/50 bg-orange-500/20 text-orange-200';
    if (props.streak >= 3) return 'border-amber-400/45 bg-amber-500/18 text-amber-200';
    return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';
  };

  return (
    <Show
      when={!props.compact}
      fallback={
        <div class="shrink-0 border-b border-white/10 bg-[#1a1b20] px-3.5 py-2 font-mono">
          <div class="flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2">
              <DeskBackButton label="Menu" onClick={() => props.onRequestExit()} />
              <span class="shrink-0 rounded border border-white/12 bg-black/35 px-1.5 py-0.5 text-[10px] text-[#aba59a]">
                {getLanguageMeta(props.language).short}
              </span>
              <Show when={!props.finished} fallback={<span class="truncate text-[13px] text-[#d4cec3]">{modeLabel()}</span>}>
                <span class="truncate text-[13px] text-[#b2aca0]">
                  PR #{props.prNumber}
                  {props.gameMode === 'release' ? ` · ${props.prIndex + 1}/${props.deckLength}` : ''}
                </span>
              </Show>
              <Show when={props.round === 2 && !props.finished}>
                <span class="shrink-0 rounded border border-sky-400/45 bg-sky-500/18 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 uppercase">
                  R2
                </span>
              </Show>
              <Show when={props.isBoss && !props.finished}>
                <span class="shrink-0 rounded border border-amber-400/45 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 uppercase">
                  1.5x
                </span>
              </Show>
            </div>
            <ProdStrikeDots strikesLeft={props.strikesLeft} />
          </div>

          <Show when={!props.finished}>
            <div class="mt-1.5 flex items-center justify-between gap-2 text-[12px]">
              <div class="flex items-center gap-2.5">
                <span class="font-semibold tabular-nums text-[#efeae0]">
                  {props.score.toLocaleString()} pts
                </span>
                <span
                  class={`rounded border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    props.isBoss
                      ? 'border-amber-400/45 bg-amber-950/40 text-amber-200'
                      : 'border-white/12 bg-black/30 text-[#efeae0]'
                  } ${props.paused ? 'opacity-60' : ''}`}
                >
                  {props.clockLabel}
                </span>
              </div>
              <div class="flex items-center gap-1.5">
                <Show when={props.rushStreak >= 1}>
                  <span
                    class={`rounded border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      props.rushStreak >= 3
                        ? 'border-orange-400/45 bg-orange-500/18 text-orange-200'
                        : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                    }`}
                  >
                    {props.rushStreak >= 3
                      ? `Zone ×${props.rushStreak}`
                      : props.rushStreak === 2
                        ? 'Fast ×2'
                        : 'Fast'}
                  </span>
                </Show>
                <Show when={props.streak >= 2}>
                  <span class={`rounded border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${comboStyle()}`}>
                    {props.comboMultiplier}x
                  </span>
                </Show>
              </div>
            </div>
          </Show>
        </div>
      }
    >
      <div class="flex items-center justify-between border-b border-white/10 bg-[#1a1b20] px-7 py-2.5 font-mono">
      <div class="flex items-center gap-3.5">
        <DeskBackButton onClick={() => props.onRequestExit()} />
        <span class="h-4 w-px bg-white/12" aria-hidden="true" />
        <span class="text-[15px] leading-none text-[#d4cec3]">{modeLabel()}</span>
        <span class="rounded border border-white/12 bg-black/35 px-2 py-0.5 text-[12px] text-[#aba59a]">
          {getLanguageMeta(props.language).short}
        </span>
        <Show when={props.round === 2 && !props.finished}>
          <span class="rounded border border-sky-400/45 bg-sky-500/18 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-sky-200 uppercase">
            Round 2
          </span>
        </Show>
        <Show when={props.isBoss && !props.finished}>
          <span class="rounded border border-amber-400/45 bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-amber-200 uppercase">
            Final &middot; 1.5x
          </span>
        </Show>
      </div>

      <div class="flex items-center gap-4 text-[15px]">
        <Show when={!props.finished}>
          <Show when={props.rushStreak >= 1}>
            <span
              class={`rounded border px-2 py-0.5 text-[12px] font-semibold tabular-nums ${
                props.rushStreak >= 3
                  ? 'border-orange-400/45 bg-orange-500/18 text-orange-200'
                  : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
              }`}
              title="Consecutive fast calls inside the hot window"
            >
              {props.rushStreak >= 3
                ? `Zone ×${props.rushStreak}`
                : props.rushStreak === 2
                  ? 'Fast ×2'
                  : 'Fast'}
            </span>
          </Show>
          <Show when={props.streak >= 2}>
            <span
              class={`rounded border px-2 py-0.5 text-[12px] font-semibold tabular-nums ${comboStyle()}`}
            >
              {props.streak} streak &middot; {props.comboMultiplier}x
            </span>
          </Show>
          <span class="font-semibold tabular-nums text-[#efeae0]">
            {props.score.toLocaleString()} pts
          </span>
          <span
            class={`rounded border px-2.5 py-0.5 text-[13px] font-semibold tabular-nums ${
              props.isBoss
                ? 'border-amber-400/45 bg-amber-950/40 text-amber-200'
                : 'border-white/12 bg-black/30 text-[#efeae0]'
            } ${props.paused ? 'opacity-60' : ''}`}
            title={props.gameMode === 'release' ? 'Friday deploy freeze clock' : 'Shift time'}
          >
            {props.clockLabel}
          </span>
          <span class="text-[14px] text-[#b2aca0]">
            PR #{props.prNumber}
            {props.gameMode === 'release' ? ` · ${props.prIndex + 1}/${props.deckLength}` : ''}
          </span>
        </Show>
        <ProdUptimeMonitor strikesLeft={props.strikesLeft} />
      </div>
    </div>
    </Show>
  );
}
