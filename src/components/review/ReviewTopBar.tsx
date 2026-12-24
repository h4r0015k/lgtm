import { Show } from 'solid-js';
import { formatDuration } from '../../lib/reviewEngine';
import type { GameMode } from '../../types/setup';
import { DeskBackButton } from './DeskBackButton';
import { ProdStrikeDots } from './ProdStrikeDots';

export interface ReviewTopBarProps {
  gameMode: GameMode;
  finished: boolean;
  paused: boolean;
  day: number;
  correct: number;
  score: number;
  prElapsedSec: number;
  prNumber: number;
  prIndex: number;
  deckLength: number;
  strikesLeft: number;
  onRequestExit: () => void;
}

export function ReviewTopBar(props: ReviewTopBarProps) {
  const modeLabel = () => {
    if (props.finished) {
      return props.gameMode === 'release' ? 'Release Week · Complete' : 'Endless · Complete';
    }
    return props.gameMode === 'release'
      ? `Day ${props.day} · Release Week`
      : `Endless · ${props.correct} clean`;
  };

  return (
    <div class="flex items-center justify-between border-b border-white/10 bg-[#1a1b20] px-7 py-3 font-mono">
      <div class="flex items-center gap-3.5">
        <DeskBackButton onClick={() => props.onRequestExit()} />
        <span class="h-4 w-px bg-white/12" aria-hidden="true" />
        <span class="text-[16px] leading-none text-[#d4cec3]">{modeLabel()}</span>
        <span class="rounded border border-white/12 bg-black/35 px-2.5 py-0.5 text-[13px] text-[#aba59a]">
          TS
        </span>
      </div>

      <div class="flex items-center gap-6 text-[16px]">
        <Show when={!props.finished}>
          <span class="text-[#d6d0c5]">{props.score.toLocaleString()} pts</span>
          <span
            class={`rounded border border-white/12 bg-black/30 px-2.5 py-0.5 font-semibold tabular-nums text-[#efeae0] ${
              props.paused ? 'opacity-60' : ''
            }`}
            title="Current PR review time"
          >
            {formatDuration(props.prElapsedSec)}
          </span>
          <span class="text-[#b2aca0]">
            PR #{props.prNumber}
            {props.gameMode === 'release' ? ` · ${props.prIndex + 1}/${props.deckLength}` : ''}
          </span>
        </Show>
        <ProdStrikeDots strikesLeft={props.strikesLeft} />
      </div>
    </div>
  );
}
