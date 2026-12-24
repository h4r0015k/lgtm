import { For, Show } from 'solid-js';
import type { PrFileDiff } from '../../data/prs/types';
import type { FlaggedLine } from '../../lib/reviewEngine';
import { tokenizeTsLine, type TokenKind } from '../../lib/syntaxHighlight';

export type StampBadge = 'LGTM' | 'CHANGES REQ' | 'INCIDENT' | 'FALSE BLOCK';

export interface DiffViewerProps {
  files: PrFileDiff[];
  activeFileIdx: number;
  focusedLineIdx: number | null;
  flagged: FlaggedLine | null;
  locked: boolean;
  revealBugs: boolean;
  stamp: StampBadge | null;
  accent: string;
  onSelectFile: (idx: number) => void;
  onToggleFlag: (line: FlaggedLine) => void;
}

const TOKEN_CLASSES: Record<TokenKind, string> = {
  kw: 'text-[#d99b66]',
  str: 'text-[#a6c98a]',
  num: 'text-[#d6b376]',
  comment: 'text-[#757168] italic',
  fn: 'text-[#8db7d9]',
  plain: '',
};

export function DiffViewer(props: DiffViewerProps) {
  const activeFile = () => props.files[props.activeFileIdx] ?? props.files[0];

  const fileHasMarker = (fileIdx: number) => {
    if (props.flagged?.fileIdx === fileIdx) return 'flagged';
    if (props.revealBugs && props.files[fileIdx]?.lines.some((l) => l.isBugLine)) return 'bug';
    return null;
  };

  return (
    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-white/12 bg-[#101114] font-mono">
      {/* File tabs */}
      <div class="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#16171b] px-4 py-2">
        <For each={props.files}>
          {(file, idx) => {
            const active = () => props.activeFileIdx === idx();
            const marker = () => fileHasMarker(idx());
            return (
              <button
                type="button"
                onClick={() => props.onSelectFile(idx())}
                class={`flex cursor-pointer items-center gap-2 rounded px-3.5 py-1.5 text-[15px] transition ${
                  active()
                    ? 'bg-white/12 font-medium text-[#faf5ec]'
                    : 'text-[#969085] hover:bg-white/[0.05] hover:text-[#dfd9ce]'
                }`}
              >
                <span>{file.path}</span>
                {marker() === 'flagged' && (
                  <span class="h-2 w-2 rounded-full" style={{ 'background-color': props.accent }} />
                )}
                {marker() === 'bug' && <span class="h-2 w-2 rounded-full bg-rose-400" />}
              </button>
            );
          }}
        </For>
      </div>

      {/* Diff lines */}
      <div class="mac-scroll min-h-0 flex-1 overflow-y-auto py-3 text-[17px] leading-[1.65]">
        <For each={activeFile().lines}>
          {(line, lineIdx) => {
            const clickable = () => !props.locked && line.kind !== 'del';
            const isFlagged = () =>
              props.flagged?.fileIdx === props.activeFileIdx && props.flagged.lineIdx === lineIdx();
            const isFocused = () => !props.locked && props.focusedLineIdx === lineIdx();
            const isRevealedBug = () => props.revealBugs && Boolean(line.isBugLine);
            const tokens = () => tokenizeTsLine(line.code);

            return (
              <button
                type="button"
                disabled={!clickable()}
                onClick={() => {
                  if (clickable()) {
                    props.onToggleFlag({
                      fileIdx: props.activeFileIdx,
                      lineIdx: lineIdx(),
                      lineNum: line.num,
                    });
                  }
                }}
                style={
                  isFlagged() ? { 'box-shadow': `inset 3px 0 0 ${props.accent}` } : undefined
                }
                class={`flex w-full items-center gap-3 px-4 py-1 text-left transition ${
                  isFlagged()
                    ? 'bg-white/[0.11] text-[#fffdf9]'
                    : isRevealedBug()
                      ? 'bg-rose-500/22 text-rose-100'
                      : isFocused()
                        ? 'bg-white/[0.09] text-[#f4efe6]'
                        : line.kind === 'add'
                          ? 'bg-emerald-500/[0.06] text-[#dde4dc]'
                          : line.kind === 'del'
                            ? 'bg-rose-500/[0.05] text-rose-300/65'
                            : 'text-[#c9c3b8]'
                } ${clickable() ? 'cursor-pointer hover:bg-white/[0.08]' : 'cursor-default'}`}
              >
                <span class="w-9 shrink-0 text-right text-[14px] text-[#757067] select-none">
                  {line.num}
                </span>
                <span
                  class={`w-4 shrink-0 text-center font-semibold ${
                    line.kind === 'add'
                      ? 'text-emerald-400'
                      : line.kind === 'del'
                        ? 'text-rose-400/80'
                        : 'text-transparent'
                  }`}
                >
                  {line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '}
                </span>
                <span class="min-w-0 flex-1 whitespace-pre">
                  {line.kind === 'del' ? (
                    line.code
                  ) : (
                    <For each={tokens()}>
                      {(tok) => <span class={TOKEN_CLASSES[tok.kind]}>{tok.text}</span>}
                    </For>
                  )}
                </span>
                {isFlagged() && (
                  <span
                    class="shrink-0 rounded px-2 py-0.5 text-[12px] font-semibold uppercase tracking-wider text-white"
                    style={{ 'background-color': props.accent }}
                  >
                    Flagged
                  </span>
                )}
                {!isFlagged() && isRevealedBug() && (
                  <span class="shrink-0 rounded bg-rose-500/85 px-2 py-0.5 text-[12px] font-semibold uppercase tracking-wider text-white">
                    Bug
                  </span>
                )}
              </button>
            );
          }}
        </For>
      </div>

      {/* Physical rubber-stamp overlay after decision */}
      <Show when={props.stamp}>
        {(stamp) => {
          const isBad = () => stamp() === 'INCIDENT' || stamp() === 'FALSE BLOCK';
          return (
            <div
              class={`pointer-events-none absolute right-6 bottom-6 -rotate-6 rounded border-[3px] px-4 py-1.5 font-mono text-[22px] font-semibold tracking-[0.16em] uppercase ${
                isBad()
                  ? 'border-rose-400/80 bg-rose-950/55 text-rose-300'
                  : 'border-emerald-400/75 bg-emerald-950/50 text-emerald-300'
              }`}
            >
              {stamp()}
            </div>
          );
        }}
      </Show>
    </div>
  );
}
