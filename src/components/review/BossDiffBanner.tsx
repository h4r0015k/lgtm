import { Show } from 'solid-js';

export interface BossDiffBannerProps {
  visible: boolean;
  prNumber: number;
  title: string;
}

export function BossDiffBanner(props: BossDiffBannerProps) {
  return (
    <Show when={props.visible}>
      <div class="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
        <div class="anim-boss-banner mx-4 flex max-w-[calc(100%-2rem)] flex-col items-center rounded-lg border border-amber-400/50 bg-[#171210]/94 px-5 py-3 text-center font-mono shadow-2xl sm:px-8 sm:py-4">
          <span class="text-[10px] font-semibold tracking-[0.22em] text-amber-300 uppercase sm:text-[11px]">
            Fri 4:58 PM &middot; Deploy Freeze
          </span>
          <span class="mt-1 text-[19px] font-semibold text-[#faf5ec] sm:text-[24px]">
            PR #{props.prNumber} &middot; Final Diff (1.5x)
          </span>
          <span class="mt-1 w-full max-w-[440px] truncate text-[12px] text-[#c8c1b5] sm:text-[13px]">{props.title}</span>
        </div>
      </div>
    </Show>
  );
}
