import type { GameMode } from '../../types/setup';

export interface ExitConfirmModalProps {
  gameMode: GameMode;
  prNumber: number;
  progressLabel: string;
  score: number;
  accent: string;
  onResume: () => void;
  onConfirmExit: () => void;
}

export function ExitConfirmModal(props: ExitConfirmModalProps) {
  const modeLabel = () => (props.gameMode === 'release' ? 'Release Week' : 'Endless');

  return (
    <div class="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4 font-mono">
      <div class="w-full max-w-[500px] rounded-xl border border-white/14 bg-[#18191d] p-5 text-[#efeae0] sm:p-7">
        <h3 class="text-[22px] font-semibold text-[#faf5ec]">Leave {modeLabel()}?</h3>
        <p class="mt-2.5 text-[15px] leading-relaxed text-[#cac4b8]">
          PR #{props.prNumber} ({props.progressLabel} &middot; {props.score.toLocaleString()} pts)
          &mdash; progress won&apos;t be saved.
        </p>

        <div class="mt-6 flex gap-3.5">
          <button
            type="button"
            onClick={() => props.onResume()}
            class="flex-1 cursor-pointer rounded border border-white/20 bg-white/[0.05] py-3 text-[15px] font-medium text-[#f4efe6] transition hover:border-white/35 hover:bg-white/12"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={() => props.onConfirmExit()}
            class="flex-1 cursor-pointer rounded py-3 text-[15px] font-semibold text-white transition hover:brightness-110"
            style={{ 'background-color': props.accent }}
          >
            Leave
          </button>
        </div>
      </div>
    </div>
  );
}
