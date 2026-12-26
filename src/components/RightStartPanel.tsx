import { For } from 'solid-js';
import { DESK_THEMES } from '../three/deskThemes';
import { LANGUAGES, type GameMode, type LanguageId, type SetupId } from '../types/setup';

export interface RightStartPanelProps {
  setup: SetupId;
  language: LanguageId;
  muted: boolean;
  volume: number;
  onSelectLanguage: (lang: LanguageId) => void;
  onStartGame: (mode: GameMode) => void;
  onToggleMute: () => void;
  onChangeVolume: (next: number) => void;
  onHoverAction: () => void;
}

export function RightStartPanel(props: RightStartPanelProps) {
  const accent = () => DESK_THEMES[props.setup].screenAccent;

  return (
    <aside
      class="pointer-events-auto fixed top-[41%] z-20 w-[248px] -translate-y-1/2 text-[#f5f0e7] select-none [text-shadow:0_1px_2px_rgba(0,0,0,0.45)]"
      style={{ left: 'min(calc(100vw - 292px), calc(50vw + 50vh))' }}
    >
      <div>
        <h1 class="font-mono text-5xl font-semibold tracking-tight text-[#fffdf9]">LGTM?</h1>
        <div class="mt-3 h-[2px] w-10" style={{ 'background-color': accent() }} />
        <p class="mt-3 text-[14px] text-[#d8d2c7]">Friday PR review.</p>
      </div>

      {/* Primary game actions */}
      <nav class="mt-7 space-y-2 border-b border-white/10 pb-6 font-mono">
        <button
          type="button"
          onMouseEnter={() => props.onHoverAction()}
          onClick={() => props.onStartGame('release')}
          class="group flex w-full cursor-pointer items-center justify-between py-2 text-left transition-transform hover:translate-x-1"
        >
          <span class="flex items-center gap-3 text-[16px] font-semibold tracking-wide text-[#fffdf9]">
            <span
              class="h-4 w-[3px] transition-all group-hover:w-[5px]"
              style={{ 'background-color': accent() }}
            />
            Release Week
          </span>
          <span class="text-[12px] text-[#ccc6bb] group-hover:text-white">6 diffs</span>
        </button>

        <button
          type="button"
          onMouseEnter={() => props.onHoverAction()}
          onClick={() => props.onStartGame('endless')}
          class="group flex w-full cursor-pointer items-center justify-between py-1.5 text-left transition-transform hover:translate-x-1"
        >
          <span class="flex items-center gap-3 text-[15px] text-[#e6e0d6] group-hover:text-white">
            <span class="h-4 w-[3px] bg-white/30 transition-colors group-hover:bg-white/65" />
            Endless
          </span>
          <span class="text-[12px] text-[#b8b2a7] group-hover:text-[#eee8de]">shuffle</span>
        </button>
      </nav>

      {/* Inline stack selection */}
      <div class="mt-5 flex items-center gap-4 font-mono text-[13px]">
        <For each={LANGUAGES}>
          {(lang) => {
            const selected = () => props.language === lang.id && !lang.disabled;
            return (
              <button
                type="button"
                aria-pressed={selected()}
                disabled={lang.disabled}
                onMouseEnter={() => {
                  if (!lang.disabled) props.onHoverAction();
                }}
                onClick={() => {
                  if (!lang.disabled) props.onSelectLanguage(lang.id);
                }}
                class={
                  lang.disabled
                    ? 'cursor-not-allowed text-[#b5afa4]/75'
                    : selected()
                      ? 'cursor-pointer border-b-2 border-[#fffdf9]/85 pb-0.5 font-semibold text-[#fffdf9]'
                      : 'cursor-pointer text-[#d8d2c7] hover:text-white'
                }
              >
                {lang.short}
                {lang.disabled && <span class="ml-1 text-[10px] opacity-80">soon</span>}
              </button>
            );
          }}
        </For>
      </div>

      {/* Minimal sound row */}
      <div class="mt-5 flex items-center gap-3 font-mono text-[12px] text-[#d6d0c5]">
        <button
          type="button"
          onClick={() => props.onToggleMute()}
          class="w-[68px] cursor-pointer text-left transition hover:text-white"
        >
          {props.muted ? 'Sound off' : 'Sound'}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.02"
          aria-label="Master volume"
          value={props.muted ? 0 : props.volume}
          onInput={(e) => props.onChangeVolume(Number(e.currentTarget.value))}
          class="minimal-slider w-20 cursor-pointer"
        />
      </div>
    </aside>
  );
}
