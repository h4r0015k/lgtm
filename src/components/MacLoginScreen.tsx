import { Show, createSignal, onCleanup, onMount } from 'solid-js';
import { getRankForXp, readCareerProfile } from '../lib/careerProfile';
import { getReviewerInitials } from '../lib/reviewerProfile';
import { DESK_THEMES } from '../three/deskThemes';
import { getLanguageMeta, type GameMode, type LanguageId, type SetupId } from '../types/setup';
import { WALLPAPER_STYLES } from './MacIdleScreen';
import { DeskBackButton } from './review/DeskBackButton';

export interface MacLoginScreenProps {
  setup: SetupId;
  language: LanguageId;
  gameMode: GameMode;
  initialName: string;
  compact?: boolean;
  onUnlock: (name: string) => void;
  onBackToDesk: () => void;
  onTypeKey: () => void;
}

export function MacLoginScreen(props: MacLoginScreenProps) {
  const [draft, setDraft] = createSignal(props.initialName);
  let inputRef: HTMLInputElement | undefined;

  const accent = () => DESK_THEMES[props.setup].screenAccent;
  const hasDraft = () => draft().trim().length > 0;
  const rank = () => getRankForXp(readCareerProfile().xp);

  onMount(() => {
    const focusTimer = window.setTimeout(() => {
      inputRef?.focus();
      inputRef?.select();
    }, 180);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        props.onBackToDesk();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    onCleanup(() => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    });
  });

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    props.onUnlock(draft());
  };

  return (
    <div
      class="flex h-full w-full flex-col justify-between text-[#f5f0e7] select-none"
      style={{ background: WALLPAPER_STYLES[props.setup] }}
    >
      {/* Top bar */}
      <div
        class={`flex items-center justify-between bg-black/35 font-medium ${
          props.compact ? 'px-3.5 py-2 text-[13px]' : 'px-7 py-2.5'
        }`}
      >
        <div class="flex items-center gap-2.5 sm:gap-3.5">
          <DeskBackButton label={props.compact ? 'Menu' : 'Desk'} onClick={() => props.onBackToDesk()} />
          <span class="h-4 w-px bg-white/12" aria-hidden="true" />
          <span
            class={`font-mono leading-none text-[#d4cec3] ${
              props.compact ? 'text-[13px]' : 'text-[16px]'
            }`}
          >
            prod-core &middot; {props.gameMode === 'release' ? 'Release Week' : 'Endless'}
          </span>
          <span class="rounded border border-white/12 bg-black/35 px-1.5 py-0.5 font-mono text-[11px] leading-none text-[#aba59a]">
            {getLanguageMeta(props.language).short}
          </span>
        </div>
        <span
          class={`font-mono leading-none text-[#efe9df] ${
            props.compact ? 'text-[13px]' : 'text-[17px]'
          }`}
        >
          Fri 4:42 PM
        </span>
      </div>

      {/* Account unlock */}
      <div class="flex flex-1 flex-col items-center justify-center px-6 pb-8 sm:px-10">
        <div class="flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-white/10 font-mono text-[32px] font-semibold text-white">
          <Show
            when={hasDraft()}
            fallback={
              <svg
                viewBox="0 0 24 24"
                class="h-10 w-10 stroke-current text-white/80"
                fill="none"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M20 21a8 8 0 0 0-16 0" />
                <circle cx="12" cy="8" r="4" />
              </svg>
            }
          >
            {getReviewerInitials(draft())}
          </Show>
        </div>

        <div class="mt-4 font-mono text-[24px] font-semibold text-[#fffdf9]">
          {draft().trim() || 'dev'}
        </div>
        <div class="mt-1 font-mono text-[13px] text-[#c7c1b5]/90">
          {rank().level} &middot; {rank().title}
        </div>

        <form onSubmit={handleSubmit} class="relative mt-5 w-full max-w-[320px]">
          <input
            ref={inputRef}
            type="text"
            maxlength={20}
            autocomplete="off"
            spellcheck={false}
            placeholder="Name or handle"
            aria-label="Reviewer name or handle"
            value={draft()}
            onInput={(e) => {
              setDraft(e.currentTarget.value);
              props.onTypeKey();
            }}
            class="w-full rounded-full border border-white/20 bg-black/45 py-3 pl-5 pr-12 font-mono text-[18px] text-[#fffdf9] placeholder:text-white/35 focus:border-white/50 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Unlock Desk"
            class="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-white transition hover:brightness-110"
            style={{ 'background-color': accent() }}
          >
            <svg
              viewBox="0 0 24 24"
              class="h-4 w-4 stroke-current"
              fill="none"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
              <path d="M13 6l6 6-6 6" />
            </svg>
          </button>
        </form>

        <Show when={!props.compact}>
          <p class="mt-4 font-mono text-[13px] text-[#b4aea3]/85">Press Enter to unlock</p>
        </Show>
      </div>
    </div>
  );
}
