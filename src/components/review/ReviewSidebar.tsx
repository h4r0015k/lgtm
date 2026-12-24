import { Show } from 'solid-js';
import type { ScheduledPr } from '../../data/prs/types';
import type { FlaggedLine, ReviewResult } from '../../lib/reviewEngine';

export interface ReviewSidebarProps {
  pr: ScheduledPr;
  flagged: FlaggedLine | null;
  result: ReviewResult | null;
  lastPoints: number;
  accent: string;
  onApprove: () => void;
  onReject: () => void;
  onNext: () => void;
}

export function ReviewSidebar(props: ReviewSidebarProps) {
  const flaggedLabel = () => {
    const f = props.flagged;
    if (!f) return null;
    const file = props.pr.files[f.fileIdx]?.path.split('/').pop() ?? 'file';
    return `${file}:${f.lineNum}`;
  };

  return (
    <aside class="col-span-4 flex min-h-0 flex-col justify-between rounded-lg border border-white/12 bg-[#18191d] p-6 font-mono">
      <Show
        when={props.result}
        keyed
        fallback={
          <>
            <div class="mac-scroll space-y-4 overflow-y-auto">
              <div class="flex items-center justify-between border-b border-white/10 pb-3 text-[14px] uppercase tracking-wider text-[#9b958a]">
                <span>{props.pr.author}</span>
                <span class="text-emerald-300">{props.pr.checks}</span>
              </div>

              <p class="text-[17px] leading-relaxed text-[#d6d0c4]">{props.pr.summary}</p>

              <div class="space-y-2 border-t border-white/10 pt-3.5 text-[15px] text-[#9b958a]">
                <div class="flex justify-between">
                  <span>Branch</span>
                  <span class="truncate pl-3 text-[#e0dad0]">{props.pr.branch}</span>
                </div>
                <div class="flex justify-between">
                  <span>Files</span>
                  <span class="text-[#e0dad0]">{props.pr.files.length}</span>
                </div>
              </div>
            </div>

            <div class="mt-4 space-y-3 border-t border-white/10 pt-4">
              <div class="flex items-center gap-2 text-[14px]">
                <Show
                  when={flaggedLabel()}
                  fallback={
                    <span class="text-[#8d877d]">Select a line to request changes</span>
                  }
                >
                  {(label) => (
                    <span class="flex items-center gap-2 text-[#efeae0]">
                      <span
                        class="h-2 w-2 rounded-full"
                        style={{ 'background-color': props.accent }}
                      />
                      <span>Flagged {label()}</span>
                    </span>
                  )}
                </Show>
              </div>

              <button
                type="button"
                disabled={!props.flagged}
                onClick={() => props.onReject()}
                class={`w-full rounded border px-4 py-3 text-[16px] font-medium transition ${
                  props.flagged
                    ? 'cursor-pointer border-white/30 bg-white/[0.08] text-[#faf5ec] hover:border-white/45 hover:bg-white/14'
                    : 'cursor-not-allowed border-white/8 bg-transparent text-[#6f6a61]'
                }`}
              >
                Request Changes
                <kbd class="ml-2 font-mono text-[12px] opacity-55">R</kbd>
              </button>
              <button
                type="button"
                onClick={() => props.onApprove()}
                class="w-full cursor-pointer rounded px-4 py-3 text-[16px] font-semibold text-white transition hover:brightness-110"
                style={{ 'background-color': props.accent }}
              >
                Approve
                <kbd class="ml-2 font-mono text-[12px] opacity-70">A</kbd>
              </button>
            </div>
          </>
        }
      >
        {(res) => (
          <>
            <div class="mac-scroll space-y-4 overflow-y-auto">
              <div class="flex items-center justify-between border-b border-white/10 pb-3">
                <span
                  class={`text-[18px] font-semibold ${res.correct ? 'text-emerald-300' : 'text-rose-300'}`}
                >
                  {res.headline}
                </span>
                {res.strikeLost ? (
                  <span class="rounded bg-rose-500/20 px-2.5 py-1 text-[13px] font-medium text-rose-300">
                    -1 Strike
                  </span>
                ) : (
                  <span class="rounded bg-emerald-500/18 px-2.5 py-1 text-[13px] font-medium text-emerald-300">
                    +{props.lastPoints} pts
                  </span>
                )}
              </div>

              <p class="text-[17px] leading-relaxed text-[#e0dad0]">{res.detail}</p>

              <Show when={res.fallout}>
                {(fallout) => (
                  <div class="rounded border border-rose-500/30 bg-rose-500/12 p-3.5 text-[15px] leading-relaxed text-rose-200/95">
                    {fallout()}
                  </div>
                )}
              </Show>
            </div>

            <button
              type="button"
              onClick={() => props.onNext()}
              class="mt-4 w-full cursor-pointer rounded px-4 py-3 text-[16px] font-semibold text-white transition hover:brightness-110"
              style={{ 'background-color': props.accent }}
            >
              Next PR
              <kbd class="ml-2 font-mono text-[12px] opacity-70">&#8629;</kbd>
            </button>
          </>
        )}
      </Show>
    </aside>
  );
}
