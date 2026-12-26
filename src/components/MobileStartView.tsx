import { For } from 'solid-js';
import { getRankForXp, readCareerProfile } from '../lib/careerProfile';
import { DESK_THEMES } from '../three/deskThemes';
import {
  LANGUAGES,
  SETUPS,
  type GameMode,
  type LanguageId,
  type SetupId,
} from '../types/setup';
import { WALLPAPER_STYLES } from './MacIdleScreen';

export interface MobileStartViewProps {
  setup: SetupId;
  language: LanguageId;
  muted: boolean;
  onSelectSetup: (id: SetupId) => void;
  onSelectLanguage: (lang: LanguageId) => void;
  onStartGame: (mode: GameMode) => void;
  onToggleMute: () => void;
}

export function MobileStartView(props: MobileStartViewProps) {
  const accent = () => DESK_THEMES[props.setup].screenAccent;
  const rank = () => getRankForXp(readCareerProfile().xp);

  return (
    <div
      class="flex h-[100dvh] w-full flex-col justify-between overflow-hidden px-6 py-5 font-mono text-[#f5f0e7] select-none"
      style={{ background: WALLPAPER_STYLES[props.setup] }}
    >
      {/* Top status bar */}
      <div class="flex items-center justify-between text-[13px] text-[#cfc9be]">
        <span>prod-core</span>
        <span class="text-[#9e988d]">
          {rank().level} &middot; {rank().title}
        </span>
      </div>

      {/* Centered start block */}
      <div class="my-auto w-full max-w-[340px] self-center">
        <div>
          <h1 class="text-4xl font-semibold tracking-tight text-[#fffdf9]">LGTM?</h1>
          <div class="mt-3 h-[2px] w-10" style={{ 'background-color': accent() }} />
          <p class="mt-3 font-sans text-[15px] text-[#d8d2c7]">Friday PR review.</p>
        </div>

        <nav class="mt-7 space-y-2.5 border-b border-white/10 pb-6">
          <button
            type="button"
            onClick={() => props.onStartGame('release')}
            class="flex min-h-[52px] w-full cursor-pointer items-center justify-between rounded-md border border-white/14 bg-white/[0.06] px-4 py-3 text-left transition active:scale-[0.99]"
          >
            <span class="flex items-center gap-3 text-[16px] font-semibold text-[#fffdf9]">
              <span class="h-4 w-[3px]" style={{ 'background-color': accent() }} />
              Release Week
            </span>
            <span class="text-[12px] text-[#ccc6bb]">6 diffs</span>
          </button>

          <button
            type="button"
            onClick={() => props.onStartGame('endless')}
            class="flex min-h-[52px] w-full cursor-pointer items-center justify-between rounded-md border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition active:scale-[0.99]"
          >
            <span class="flex items-center gap-3 text-[15px] text-[#e6e0d6]">
              <span class="h-4 w-[3px] bg-white/30" />
              Endless
            </span>
            <span class="text-[12px] text-[#b8b2a7]">shuffle</span>
          </button>
        </nav>

        <div class="mt-5 flex items-center justify-between text-[13px]">
          <div class="flex items-center gap-4">
            <For each={LANGUAGES}>
              {(lang) => {
                const selected = () => props.language === lang.id && !lang.disabled;
                return (
                  <button
                    type="button"
                    aria-pressed={selected()}
                    disabled={lang.disabled}
                    onClick={() => {
                      if (!lang.disabled) props.onSelectLanguage(lang.id);
                    }}
                    class={
                      lang.disabled
                        ? 'cursor-not-allowed text-[#b5afa4]/70'
                        : selected()
                          ? 'cursor-pointer border-b-2 border-[#fffdf9]/85 pb-0.5 font-semibold text-[#fffdf9]'
                          : 'cursor-pointer text-[#d8d2c7]'
                    }
                  >
                    {lang.short}
                    {lang.disabled && <span class="ml-1 text-[10px] opacity-80">soon</span>}
                  </button>
                );
              }}
            </For>
          </div>

          <button
            type="button"
            onClick={() => props.onToggleMute()}
            class="cursor-pointer rounded border border-white/12 px-2.5 py-1 text-[12px] text-[#d6d0c5]"
          >
            {props.muted ? 'Sound off' : 'Sound on'}
          </button>
        </div>
      </div>

      {/* Bottom theme & credit */}
      <div class="flex items-center justify-between gap-2 text-[11.5px]">
        <div class="flex shrink-0 items-center gap-2.5">
          <For each={SETUPS}>
            {(item) => {
              const active = () => props.setup === item.id;
              return (
                <button
                  type="button"
                  onClick={() => props.onSelectSetup(item.id)}
                  class={`cursor-pointer whitespace-nowrap pb-0.5 ${
                    active()
                      ? 'border-b-2 border-[#fffdf9] font-semibold text-[#fffdf9]'
                      : 'border-b-2 border-transparent text-[#ccc6bb]'
                  }`}
                >
                  {item.label}
                </button>
              );
            }}
          </For>
        </div>

        <div class="flex shrink-0 items-center gap-1 whitespace-nowrap text-[#ded8cd]/70">
          <span class="opacity-70">v0.5.0</span>
          <span class="opacity-40">&middot;</span>
          <a
            href="https://nikhilsahani.com"
            target="_blank"
            rel="noopener noreferrer"
            class="transition hover:text-[#fffdf9]"
          >
            nikhilsahani.com
          </a>
        </div>
      </div>
    </div>
  );
}
