import { Show, createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import type { RunHistoryEntry } from '../../lib/reviewEngine';
import { DiffViewer } from './DiffViewer';

export interface AuditDiffModalProps {
  entries: RunHistoryEntry[];
  selectedIndex: number;
  accent: string;
  compact?: boolean;
  onSelectIndex: (idx: number) => void;
  onClose: () => void;
}

const OUTCOME_LABELS: Record<RunHistoryEntry['outcome'], string> = {
  bug_caught: 'Bug Caught',
  merged_clean: 'Merged Clean',
  prod_incident: 'Prod Incident',
  false_block: 'False Block',
  wrong_line: 'Missed Root Line',
};

export function AuditDiffModal(props: AuditDiffModalProps) {
  const [activeFileIdx, setActiveFileIdx] = createSignal(0);

  const entry = () => props.entries[props.selectedIndex];

  createEffect(() => {
    const current = entry();
    if (!current?.pr) {
      setActiveFileIdx(0);
      return;
    }
    const bugFileIdx = current.pr.files.findIndex((f) => f.lines.some((l) => l.isBugLine));
    if (bugFileIdx >= 0) {
      setActiveFileIdx(bugFileIdx);
    } else if (current.flagged && current.pr.files[current.flagged.fileIdx]) {
      setActiveFileIdx(current.flagged.fileIdx);
    } else {
      setActiveFileIdx(0);
    }
  });

  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        props.onClose();
      } else if (e.key === 'Tab' && (entry()?.pr?.files.length ?? 0) > 1) {
        e.preventDefault();
        const totalFiles = entry()!.pr!.files.length;
        setActiveFileIdx((i) => (i + 1) % totalFiles);
      } else if (e.key === 'ArrowLeft' && props.selectedIndex > 0) {
        e.preventDefault();
        props.onSelectIndex(props.selectedIndex - 1);
      } else if (e.key === 'ArrowRight' && props.selectedIndex < props.entries.length - 1) {
        e.preventDefault();
        props.onSelectIndex(props.selectedIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    onCleanup(() => window.removeEventListener('keydown', onKeyDown, { capture: true }));
  });

  return (
    <Show when={entry()?.pr ? entry() : null}>
      {(item) => {
        const pr = () => item().pr!;
        const canPrev = () => props.selectedIndex > 0;
        const canNext = () => props.selectedIndex < props.entries.length - 1;

        return (
          <div
            class="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) props.onClose();
            }}
          >
            <div
              class={`flex h-full w-full max-w-[920px] flex-col overflow-hidden rounded-lg border border-white/15 bg-[#15161a] font-mono text-[#efeae0] shadow-2xl ${
                props.compact ? 'max-h-[calc(100dvh-24px)]' : 'max-h-[680px]'
              }`}
            >
              {/* Header */}
              <div class="flex items-start justify-between gap-3 border-b border-white/10 bg-[#1a1b20] px-4 py-3 sm:px-5">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2 text-[12px]">
                    <span class="text-[#9b958a]">PR #{item().prNumber}</span>
                    <span
                      class={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                        item().correct
                          ? 'bg-emerald-500/18 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {OUTCOME_LABELS[item().outcome]}
                    </span>
                    <Show when={item().round === 2}>
                      <span class="rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200 uppercase">
                        Round 2
                      </span>
                    </Show>
                    <Show when={item().round2Kind === 'fake_fix'}>
                      <span class="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 uppercase">
                        Fake Fix
                      </span>
                    </Show>
                  </div>
                  <div class="mt-1 truncate text-[15px] font-semibold text-[#faf5ec] sm:text-[17px]">
                    {item().title}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => props.onClose()}
                  class="shrink-0 cursor-pointer rounded border border-white/16 bg-white/[0.04] px-2.5 py-1 text-[12px] text-[#ded8cd] transition hover:border-white/35 hover:bg-white/10 hover:text-white"
                >
                  Close
                </button>
              </div>

              {/* Read-only Diff Viewer */}
              <div class="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
                <DiffViewer
                  prId={`${pr().id}-audit-${props.selectedIndex}`}
                  language={pr().language}
                  files={pr().files}
                  activeFileIdx={activeFileIdx()}
                  focusedLineIdx={null}
                  flagged={item().flagged ?? null}
                  locked={true}
                  revealBugs={true}
                  stamp={null}
                  scanResult={null}
                  scorePop={null}
                  isBoss={Boolean(item().isBoss)}
                  hotWindowRatio={0}
                  hotWindowLeftSec={0}
                  rushStreak={0}
                  compact={props.compact}
                  followUpCommit={pr().followUpCommit}
                  followUpNote={pr().followUpNote}
                  accent={props.accent}
                  onSelectFile={setActiveFileIdx}
                  onToggleFlag={() => {}}
                />
              </div>

              {/* Footer: Explanation & Paging */}
              <div class="border-t border-white/10 bg-[#18191d] px-4 py-3 sm:px-5">
                <Show when={item().detail}>
                  {(detail) => (
                    <p class="font-sans text-[13px] leading-relaxed text-[#e0dad0] sm:text-[14px]">
                      {detail()}
                    </p>
                  )}
                </Show>
                <Show when={item().fallout}>
                  {(fallout) => (
                    <div class="mt-2 rounded border border-rose-500/30 bg-rose-500/12 px-3 py-2 text-[12px] leading-relaxed text-rose-200 sm:text-[13px]">
                      {fallout()}
                    </div>
                  )}
                </Show>

                <div class="mt-3 flex items-center justify-between text-[12px]">
                  <span class="text-[#9b958a]">
                    {props.selectedIndex + 1} / {props.entries.length}
                  </span>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!canPrev()}
                      onClick={() => props.onSelectIndex(props.selectedIndex - 1)}
                      class={`rounded border px-3 py-1 transition ${
                        canPrev()
                          ? 'cursor-pointer border-white/20 bg-white/[0.05] text-[#f0eae0] hover:border-white/35 hover:bg-white/10'
                          : 'cursor-not-allowed border-white/8 text-[#67625a]'
                      }`}
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={!canNext()}
                      onClick={() => props.onSelectIndex(props.selectedIndex + 1)}
                      class={`rounded border px-3 py-1 transition ${
                        canNext()
                          ? 'cursor-pointer border-white/20 bg-white/[0.05] text-[#f0eae0] hover:border-white/35 hover:bg-white/10'
                          : 'cursor-not-allowed border-white/8 text-[#67625a]'
                      }`}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }}
    </Show>
  );
}
