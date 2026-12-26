import { Show } from 'solid-js';
import type { SlackPing } from '../../lib/botPersonas';

export interface SlackToastProps {
  ping: SlackPing | null;
  compact?: boolean;
  onDismiss: () => void;
}

export function SlackToast(props: SlackToastProps) {
  return (
    <Show when={props.ping} keyed>
      {(ping) => {
        const dotClass =
          ping.tone === 'danger'
            ? 'bg-rose-400'
            : ping.tone === 'good'
              ? 'bg-emerald-400'
              : ping.tone === 'warn'
                ? 'bg-amber-400'
                : 'bg-sky-400';

        const frameClass =
          ping.tone === 'danger'
            ? 'border-rose-400/45 bg-[#201417]/95'
            : ping.tone === 'good'
              ? 'border-emerald-400/35 bg-[#151e19]/95'
              : 'border-white/18 bg-[#1b1c22]/95';

        return (
          <div
            class={`pointer-events-auto anim-slack-in z-20 rounded-lg border px-4 py-3 font-sans shadow-2xl ${frameClass} ${
              props.compact
                ? 'fixed inset-x-3 bottom-[124px] w-auto'
                : 'absolute bottom-8 left-10 w-[390px]'
            }`}
          >
            <div class="flex items-center justify-between gap-2 font-mono text-[12px]">
              <div class="flex items-center gap-2 text-[#e8e2d7]">
                <span class={`h-2 w-2 rounded-full ${dotClass}`} />
                <span class="font-semibold">{ping.channel}</span>
                <span class="text-[#969085]">&middot; {ping.sender}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[11px] text-[#8d877d]">now</span>
                <button
                  type="button"
                  onClick={() => props.onDismiss()}
                  class="cursor-pointer rounded px-1.5 py-0.5 text-[11px] text-[#969085] transition hover:bg-white/10 hover:text-white"
                  aria-label="Dismiss notification"
                >
                  ✕
                </button>
              </div>
            </div>
            <p class="mt-1.5 text-[14px] leading-snug text-[#f2ece1]">{ping.text}</p>
          </div>
        );
      }}
    </Show>
  );
}
