import { For } from 'solid-js';

export interface ProdStrikeDotsProps {
  strikesLeft: number;
  title?: string;
}

export function ProdStrikeDots(props: ProdStrikeDotsProps) {
  return (
    <div
      class="flex items-center gap-2"
      title={props.title ?? 'Production health strikes'}
    >
      <span class="text-[13px] text-[#948e84]">PROD</span>
      <For each={[0, 1, 2]}>
        {(slot) => (
          <span
            class={`h-3 w-3 rounded-full ${
              slot < props.strikesLeft ? 'bg-emerald-400' : 'bg-rose-500/85'
            }`}
          />
        )}
      </For>
    </div>
  );
}
