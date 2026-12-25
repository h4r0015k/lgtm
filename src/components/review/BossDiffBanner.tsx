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
        <div class="anim-boss-banner flex flex-col items-center rounded-lg border border-amber-400/50 bg-[#171210]/94 px-8 py-4 text-center font-mono shadow-2xl">
          <span class="text-[11px] font-semibold tracking-[0.22em] text-amber-300 uppercase">
            Fri 4:58 PM &middot; Deploy Freeze Boss Diff
          </span>
          <span class="mt-1 text-[24px] font-semibold text-[#faf5ec]">
            PR #{props.prNumber} &middot; 1.5x Stakes
          </span>
          <span class="mt-1 max-w-[440px] truncate text-[13px] text-[#c8c1b5]">{props.title}</span>
        </div>
      </div>
    </Show>
  );
}
