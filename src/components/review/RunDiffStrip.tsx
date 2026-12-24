import { For, Show } from 'solid-js';

export interface RunDiffStripProps {
  outcomes: { correct: boolean; title?: string }[];
  tall?: boolean;
  label?: string;
  ariaLabel?: string;
}

export function RunDiffStrip(props: RunDiffStripProps) {
  return (
    <div>
      <Show when={props.label}>
        {(text) => (
          <div class="mb-2 text-[11px] uppercase tracking-[0.14em] text-[#7f796f]">{text()}</div>
        )}
      </Show>
      <div
        class="flex items-center gap-1.5"
        aria-label={props.ariaLabel ?? 'PR outcomes'}
      >
        <For each={props.outcomes}>
          {(item) => (
            <span
              class={`flex-1 rounded-[2px] ${props.tall ? 'h-2.5' : 'h-2'} ${
                item.correct ? 'bg-emerald-400/90' : 'bg-rose-400/90'
              }`}
              title={item.title}
            />
          )}
        </For>
      </div>
    </div>
  );
}
