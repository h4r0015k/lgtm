import { For, Show } from 'solid-js';
import type { PrFileDiff } from '../../data/prs/types';
import type { FlaggedLine, ScanResult } from '../../lib/reviewEngine';
import { tokenizeCodeLine, type TokenKind } from '../../lib/syntaxHighlight';
import type { LanguageId } from '../../types/setup';

export type StampBadge = 'LGTM' | 'BLOCKED' | 'PROD DOWN' | 'FALSE BLOCK';

export interface ScorePop {
  id: number;
  text: string;
  sub?: string;
  good: boolean;
}

export interface DiffViewerProps {
  prId: string;
  language?: LanguageId;
  files: PrFileDiff[];
  activeFileIdx: number;
  focusedLineIdx: number | null;
  flagged: FlaggedLine | null;
  locked: boolean;
  revealBugs: boolean;
  stamp: StampBadge | null;
  scanResult: ScanResult | null;
  scorePop: ScorePop | null;
  isBoss: boolean;
  hotWindowRatio: number;
  hotWindowLeftSec: number;
  rushStreak: number;
  compact?: boolean;
  followUpCommit?: string;
  followUpNote?: string;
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
    if (props.scanResult?.found && props.scanResult.fileIdx === fileIdx) return 'scan';
    return null;
  };

  const isScanSuspectLine = (lineIdx: number) => {
    const scan = props.scanResult;
    if (!scan || !scan.found || scan.fileIdx !== props.activeFileIdx) return false;
    return lineIdx >= scan.startIdx && lineIdx <= scan.endIdx;
  };

  return (
    <Show when={props.prId} keyed>
      {(_id) => (
        <div
          class={`anim-dossier-in relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border bg-[#101114] font-mono ${
            props.isBoss ? 'border-amber-400/40' : 'border-white/12'
          }`}
        >
          {/* Hot window fuse bar */}
          <Show when={!props.locked || props.hotWindowRatio > 0}>
            <div class="h-[2px] w-full shrink-0 bg-white/[0.05]">
              <div
                class={`h-full transition-[width,background-color] duration-200 ease-linear ${
                  props.rushStreak >= 2
                    ? props.hotWindowRatio > 0.3
                      ? 'bg-amber-400/90'
                      : 'bg-orange-400/85'
                    : props.hotWindowRatio > 0.35
                      ? 'bg-[#d6a968]/75'
                      : 'bg-amber-400/70'
                }`}
                style={{ width: `${Math.max(0, Math.min(1, props.hotWindowRatio)) * 100}%` }}
              />
            </div>
          </Show>

          {/* File tabs */}
          <div
            class={`flex items-center justify-between gap-2 border-b border-white/10 bg-[#16171b] ${
              props.compact ? 'px-2.5 py-1.5' : 'px-4 py-2'
            }`}
          >
            <div class="flex items-center gap-1.5 overflow-x-auto">
              <For each={props.files}>
                {(file, idx) => {
                  const active = () => props.activeFileIdx === idx();
                  const marker = () => fileHasMarker(idx());
                  return (
                    <button
                      type="button"
                      onClick={() => props.onSelectFile(idx())}
                      class={`flex cursor-pointer items-center gap-2 rounded transition ${
                        props.compact ? 'px-2.5 py-1 text-[13px]' : 'px-3.5 py-1.5 text-[15px]'
                      } ${
                        active()
                          ? 'bg-white/12 font-medium text-[#faf5ec]'
                          : 'text-[#969085] hover:bg-white/[0.05] hover:text-[#dfd9ce]'
                      }`}
                    >
                      <span>{file.path}</span>
                      {marker() === 'flagged' && (
                        <span
                          class="h-2 w-2 rounded-full"
                          style={{ 'background-color': props.accent }}
                        />
                      )}
                      {marker() === 'bug' && <span class="h-2 w-2 rounded-full bg-rose-400" />}
                      {marker() === 'scan' && (
                        <span class="h-2 w-2 rounded-full bg-amber-300" />
                      )}
                    </button>
                  );
                }}
              </For>
            </div>

            <div class="flex shrink-0 items-center gap-2">
              <Show when={!props.locked && props.hotWindowRatio > 0}>
                <span
                  class={`font-mono text-[11px] tabular-nums ${
                    props.hotWindowLeftSec <= 4 ? 'text-amber-300' : 'text-[#969085]'
                  }`}
                  title="Fast-review bonus window"
                >
                  {props.hotWindowLeftSec}s
                </span>
              </Show>
              <Show when={props.scanResult?.found ? props.scanResult : null}>
                {(scan) => (
                  <span class="shrink-0 rounded border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[12px] font-medium text-amber-200">
                    Focus: L{scan().startLineNum}&ndash;L{scan().endLineNum}
                  </span>
                )}
              </Show>
            </div>
          </div>

          <Show when={props.followUpCommit && props.followUpNote}>
            <div class="flex items-center justify-between gap-3 border-b border-sky-400/20 bg-sky-500/[0.08] px-4 py-1.5 text-[13px]">
              <div class="flex min-w-0 items-center gap-2.5">
                <span class="shrink-0 rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-sky-200">
                  {props.followUpCommit}
                </span>
                <span class="truncate text-[#e6e0d5]">{props.followUpNote}</span>
              </div>
              <span class="shrink-0 text-[11px] uppercase tracking-wider text-sky-300/80">
                Follow-up Commit
              </span>
            </div>
          </Show>

          {/* Diff lines */}
          <div
            class={`mac-scroll min-h-0 flex-1 overflow-auto ${
              props.compact ? 'py-2 text-[13.5px] leading-[1.55]' : 'py-3 text-[17px] leading-[1.65]'
            }`}
          >
            <div class="min-w-full w-max">
              <For each={activeFile().lines}>
                {(line, lineIdx) => {
                  const clickable = () => !props.locked && line.kind !== 'del';
                  const isFlagged = () =>
                    props.flagged?.fileIdx === props.activeFileIdx &&
                    props.flagged.lineIdx === lineIdx();
                  const isFocused = () => !props.locked && props.focusedLineIdx === lineIdx();
                  const isRevealedBug = () => props.revealBugs && Boolean(line.isBugLine);
                  const isSuspect = () => !isRevealedBug() && isScanSuspectLine(lineIdx());
                  const tokens = () => tokenizeCodeLine(line.code, props.language ?? 'ts');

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
                        isFlagged()
                          ? { 'box-shadow': `inset 3px 0 0 ${props.accent}` }
                          : isSuspect()
                            ? { 'box-shadow': 'inset 3px 0 0 #f59e0b' }
                            : undefined
                      }
                      class={`flex w-full items-center text-left transition ${
                        props.compact ? 'gap-2 px-2.5 py-1.5' : 'gap-3 px-4 py-1'
                      } ${
                        isFlagged()
                          ? 'bg-white/[0.11] text-[#fffdf9]'
                          : isRevealedBug()
                            ? 'bg-rose-500/22 text-rose-100'
                            : isSuspect()
                              ? 'bg-amber-400/[0.11] text-[#fff6df]'
                              : isFocused()
                                ? 'bg-white/[0.09] text-[#f4efe6]'
                                : line.kind === 'add'
                                  ? 'bg-emerald-500/[0.06] text-[#dde4dc]'
                                  : line.kind === 'del'
                                    ? 'bg-rose-500/[0.05] text-rose-300/65'
                                    : 'text-[#c9c3b8]'
                      } ${clickable() ? 'cursor-pointer hover:bg-white/[0.08]' : 'cursor-default'}`}
                    >
                      <span
                        class={`shrink-0 text-right text-[#757067] select-none ${
                          props.compact ? 'w-7 text-[12px]' : 'w-9 text-[14px]'
                        }`}
                      >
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
                      <span class="flex-1 whitespace-pre pr-4">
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
          </div>

          {/* Floating Score Pop */}
          <Show when={props.scorePop} keyed>
            {(pop) => (
              <div
                class={`anim-score-pop pointer-events-none absolute right-8 bottom-20 z-20 flex flex-col items-end font-mono ${
                  pop.good ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                <span class="text-[22px] font-bold tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                  {pop.text}
                </span>
                <Show when={pop.sub}>
                  {(sub) => (
                    <span class="text-[12px] font-semibold tracking-wider text-amber-200 uppercase">
                      {sub()}
                    </span>
                  )}
                </Show>
              </div>
            )}
          </Show>

          {/* Physical rubber-stamp SLAM overlay after decision */}
          <Show when={props.stamp} keyed>
            {(stamp) => {
              const isBad = stamp === 'PROD DOWN' || stamp === 'FALSE BLOCK';
              return (
                <div
                  class={`anim-stamp-slam pointer-events-none absolute rounded border-[3px] font-mono font-semibold tracking-[0.16em] uppercase shadow-xl ${
                    props.compact
                      ? 'right-3 bottom-3 px-3 py-1 text-[16px]'
                      : 'right-6 bottom-6 px-4 py-1.5 text-[22px]'
                  } ${
                    isBad
                      ? 'border-rose-400/85 bg-rose-950/75 text-rose-200'
                      : 'border-emerald-400/80 bg-emerald-950/70 text-emerald-200'
                  }`}
                >
                  {stamp}
                </div>
              );
            }}
          </Show>
        </div>
      )}
    </Show>
  );
}
