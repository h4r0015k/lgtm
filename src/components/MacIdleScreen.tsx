import { getReviewerInitials } from '../lib/reviewerProfile';
import { DESK_THEMES } from '../three/deskThemes';
import type { SetupId } from '../types/setup';

export interface MacIdleScreenProps {
  setup: SetupId;
  reviewerName: string;
}

export const WALLPAPER_STYLES: Record<SetupId, string> = {
  loft: 'radial-gradient(circle at 22% 24%, rgba(196, 69, 54, 0.34), transparent 55%), radial-gradient(circle at 82% 76%, rgba(217, 146, 82, 0.22), transparent 50%), linear-gradient(145deg, #1d1715 0%, #121012 100%)',
  studio:
    'radial-gradient(circle at 24% 22%, rgba(72, 118, 150, 0.36), transparent 56%), radial-gradient(circle at 78% 78%, rgba(145, 178, 204, 0.18), transparent 50%), linear-gradient(145deg, #182028 0%, #11151b 100%)',
  nightshift:
    'radial-gradient(circle at 28% 26%, rgba(217, 130, 54, 0.28), transparent 54%), radial-gradient(circle at 76% 74%, rgba(69, 88, 128, 0.24), transparent 52%), linear-gradient(145deg, #12141c 0%, #0b0c11 100%)',
};

export function MacIdleScreen(props: MacIdleScreenProps) {
  const accent = () => DESK_THEMES[props.setup].screenAccent;

  return (
    <div
      class="flex h-full w-full flex-col justify-between text-[#f5f0e7] select-none"
      style={{ background: WALLPAPER_STYLES[props.setup] }}
    >
      {/* Crisp macOS menu bar (no backdrop-blur inside CSS3D to keep Retina text sharpness) */}
      <div class="flex items-center justify-between bg-black/35 px-9 py-2.5 text-[24px] font-medium">
        <span class="text-[#efe9df]">prod-core</span>
        <span class="font-mono text-[#efe9df]">Fri 4:42 PM</span>
      </div>

      {/* Lock Screen Clock & Deadpan Notifications */}
      <div class="flex flex-1 flex-col items-center justify-between px-12 py-6">
        <div class="text-center">
          <div class="text-[28px] font-medium tracking-wide text-[#f2ece2]/92">Friday, Oct 24</div>
          <div class="mt-1 text-[114px] leading-none font-semibold tracking-tight text-[#fffdf9]">
            4:42
          </div>
        </div>

        <div class="w-full max-w-[960px] space-y-4">
          <div class="flex items-center gap-5 rounded-2xl border border-white/18 bg-[#14151a]/92 px-7 py-4.5">
            <div
              class="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl font-mono text-[24px] font-bold text-white"
              style={{ 'background-color': accent() }}
            >
              GH
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between">
                <span class="text-[27px] font-semibold tracking-[0.01em] text-[#fffdf9]">
                  GitHub
                </span>
                <span class="font-mono text-[22px] font-medium text-[#cbc5ba]">now</span>
              </div>
              <p class="mt-0.5 truncate text-[26px] font-medium tracking-[0.01em] text-[#f5efe5]">
                claude-bot opened 6 PRs in prod-core
              </p>
            </div>
          </div>

          <div class="flex items-center gap-5 rounded-2xl border border-white/16 bg-[#14151a]/90 px-7 py-4.5">
            <div class="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/12 font-mono text-[28px] font-bold text-[#f5f0e7]">
              #
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between">
                <span class="text-[27px] font-semibold tracking-[0.01em] text-[#fffdf9]">
                  #release
                </span>
                <span class="font-mono text-[22px] font-medium text-[#cbc5ba]">3m ago</span>
              </div>
              <p class="mt-0.5 truncate text-[26px] font-medium tracking-[0.01em] text-[#efe9df]">
                maya: don&apos;t rubber-stamp auth before 5
              </p>
            </div>
          </div>
        </div>

        <div class="flex flex-col items-center gap-2">
          <div class="flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-white/15 font-mono text-[23px] font-semibold text-white">
            {getReviewerInitials(props.reviewerName)}
          </div>
          <span class="text-[23px] font-medium text-[#eae4d9]/92">
            {props.reviewerName || 'Touch ID or Enter Password'}
          </span>
        </div>
      </div>
    </div>
  );
}
