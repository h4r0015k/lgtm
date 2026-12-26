import { For } from 'solid-js';
import { SETUPS, type SetupId } from '../types/setup';

export interface SetupSwitcherProps {
  setup: SetupId;
  onSelect: (id: SetupId) => void;
}

export function SetupSwitcher(props: SetupSwitcherProps) {
  return (
    <div class="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex items-center justify-between bg-gradient-to-t from-black/28 via-black/8 to-transparent px-7 pt-8 pb-5 font-mono text-[13px] select-none [text-shadow:0_1px_3px_rgba(0,0,0,0.75)]">
      <div class="flex items-center gap-5">
        <For each={SETUPS}>
          {(item) => {
            const active = () => props.setup === item.id;
            return (
              <button
                type="button"
                onClick={() => props.onSelect(item.id)}
                class={`pointer-events-auto cursor-pointer pb-1 ${
                  active()
                    ? 'border-b-2 border-[#fffdf9] font-semibold text-[#fffdf9]'
                    : 'border-b-2 border-transparent text-[#ded8cd] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          }}
        </For>
      </div>

      <div class="pointer-events-auto flex items-center gap-2 pb-1 text-[12px] text-[#ded8cd]/70">
        <span class="opacity-65">v0.5.0</span>
        <span class="opacity-40">&middot;</span>
        <a
          href="https://nikhilsahani.com"
          target="_blank"
          rel="noopener noreferrer"
          class="transition hover:text-[#fffdf9]"
        >
          by nikhilsahani.com
        </a>
      </div>
    </div>
  );
}
