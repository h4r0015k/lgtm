import { For, Show } from 'solid-js';
import type { ScheduledPr } from '../../data/prs/types';
import { getBotPersona } from '../../lib/botPersonas';
import type { FlaggedLine, ReviewResult, ScoreBreakdown } from '../../lib/reviewEngine';

export interface ReviewSidebarProps {
  pr: ScheduledPr;
  flagged: FlaggedLine | null;
  result: ReviewResult | null;
  lastPoints: number;
  scoreBreakdown: ScoreBreakdown | null;
  scanCharges: number;
  maxScanCharges: number;
  scanUsedOnPr: boolean;
  rechargedScan: boolean;
  confidentArmed: boolean;
  compact?: boolean;
  accent: string;
  onScanDiff: () => void;
  onToggleConfident: () => void;
  onApprove: () => void;
  onReject: () => void;
  onNext: () => void;
}

function formatBreakdownLine(bd: ScoreBreakdown): string {
  const parts: string[] = [`${bd.base} base`];
  if (bd.rushBonus > 0) {
    const tag = bd.rushStreak >= 3 ? 'zone' : bd.rushStreak === 2 ? 'quickdraw' : 'fast';
    parts.push(`+${bd.rushBonus} ${tag}`);
  }
  if (bd.sniperBonus > 0) parts.push(`+${bd.sniperBonus} sniper`);
  if (bd.fakeFixBonus > 0) parts.push(`+${bd.fakeFixBonus} fake-fix`);
  if (bd.comboMultiplier > 1) parts.push(`${bd.comboMultiplier}x streak`);
  if (bd.confident) parts.push('2x stakes');
  if (bd.isBoss) parts.push('1.5x final');
  return parts.join(' · ');
}

export function ReviewSidebar(props: ReviewSidebarProps) {
  const persona = () => getBotPersona(props.pr.author, props.pr.prNumber);

  const flaggedLabel = () => {
    const f = props.flagged;
    if (!f) return null;
    const file = props.pr.files[f.fileIdx]?.path.split('/').pop() ?? 'file';
    return `${file}:${f.lineNum}`;
  };

  const botSpeech = () => {
    const res = props.result;
    if (!res) return '';
    if (res.kind === 'bug_caught') return persona().onCaught;
    if (res.kind === 'merged_clean') return persona().onClean;
    if (res.kind === 'false_block') return persona().onFalseBlock;
    return persona().onSlipped;
  };

  return (
    <Show
      when={!props.compact}
      fallback={
        <aside class="shrink-0 border-t border-white/12 bg-[#18191d] px-3.5 py-3 font-mono">
          <Show
            when={props.result}
            keyed
            fallback={
              <div class="space-y-2.5">
                <div class="flex items-center justify-between gap-2 text-[12px]">
                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={props.scanUsedOnPr || props.scanCharges <= 0}
                      onClick={() => props.onScanDiff()}
                      class={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 transition ${
                        props.scanUsedOnPr
                          ? 'cursor-default border-amber-400/35 bg-amber-500/10 text-amber-200'
                          : props.scanCharges > 0
                            ? 'cursor-pointer border-white/18 bg-white/[0.04] text-[#ece6db]'
                            : 'cursor-not-allowed border-white/8 bg-transparent text-[#67625a]'
                      }`}
                    >
                      <span>{props.scanUsedOnPr ? 'Scanned' : 'Scan'}</span>
                      <span class="flex items-center gap-1">
                        <For each={Array.from({ length: props.maxScanCharges })}>
                          {(_, idx) => (
                            <span
                              class={`h-1.5 w-1.5 rounded-full ${
                                idx() < props.scanCharges ? 'bg-amber-300' : 'bg-white/15'
                              }`}
                            />
                          )}
                        </For>
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={props.confidentArmed}
                      onClick={() => props.onToggleConfident()}
                      class={`cursor-pointer rounded border px-2.5 py-1.5 font-medium transition ${
                        props.confidentArmed
                          ? 'border-amber-400/75 bg-amber-500/22 text-amber-100'
                          : 'border-white/18 bg-white/[0.04] text-[#d6d0c4]'
                      }`}
                    >
                      {props.confidentArmed ? '2x On' : '2x'}
                    </button>
                  </div>

                  <div class="min-w-0 truncate text-right">
                    <Show
                      when={flaggedLabel()}
                      fallback={<span class="text-[#8d877d]">Tap a line to flag</span>}
                    >
                      {(label) => (
                        <span class="inline-flex items-center gap-1.5 text-[#efeae0]">
                          <span
                            class="h-2 w-2 rounded-full"
                            style={{ 'background-color': props.accent }}
                          />
                          <span>{label()}</span>
                        </span>
                      )}
                    </Show>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!props.flagged}
                    onClick={() => props.onReject()}
                    class={`min-h-[44px] rounded border px-3 py-2 text-[14px] font-medium transition ${
                      props.flagged
                        ? 'cursor-pointer border-white/30 bg-white/[0.08] text-[#faf5ec]'
                        : 'cursor-not-allowed border-white/8 bg-transparent text-[#6f6a61]'
                    }`}
                  >
                    {props.confidentArmed ? 'Reject (2x)' : 'Request Changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onApprove()}
                    class="min-h-[44px] cursor-pointer rounded px-3 py-2 text-[14px] font-semibold text-white transition"
                    style={{ 'background-color': props.accent }}
                  >
                    {props.confidentArmed ? 'Approve (2x)' : 'Approve'}
                  </button>
                </div>
              </div>
            }
          >
            {(res) => (
              <div class="space-y-2.5">
                <div class="mac-scroll max-h-[30vh] space-y-2 overflow-y-auto pr-1">
                  <div class="flex items-center justify-between">
                    <span
                      class={`text-[16px] font-semibold ${res.correct ? 'text-emerald-300' : 'text-rose-300'}`}
                    >
                      {res.headline}
                    </span>
                    {res.strikeLost ? (
                      <span class="rounded bg-rose-500/20 px-2 py-0.5 text-[12px] font-medium text-rose-300">
                        -{res.strikesDelta} {res.strikesDelta > 1 ? 'Strikes' : 'Strike'}
                      </span>
                    ) : (
                      <span class="rounded bg-emerald-500/18 px-2 py-0.5 text-[12px] font-medium text-emerald-300">
                        +{props.lastPoints} pts
                      </span>
                    )}
                  </div>

                  <Show when={res.correct && props.scoreBreakdown}>
                    {(bd) => (
                      <div class="space-y-0.5 text-[11px] text-[#9b958a]">
                        <div>{formatBreakdownLine(bd())}</div>
                        <Show when={props.rechargedScan}>
                          <div class="text-sky-300">+1 scan charge refilled</div>
                        </Show>
                      </div>
                    )}
                  </Show>

                  <div
                    class="border-l-2 pl-2.5 font-sans text-[13px] leading-snug text-[#ded8cc]"
                    style={{ 'border-color': persona().color }}
                  >
                    <span class="font-mono text-[11px] text-[#9b958a]">{props.pr.author}: </span>
                    &ldquo;{botSpeech()}&rdquo;
                  </div>

                  <p class="font-sans text-[13.5px] leading-relaxed text-[#e0dad0]">{res.detail}</p>

                  <Show when={res.fallout}>
                    {(fallout) => (
                      <div class="rounded border border-rose-500/30 bg-rose-500/12 p-2.5 text-[12.5px] leading-snug text-rose-200/95">
                        {fallout()}
                      </div>
                    )}
                  </Show>
                </div>

                <button
                  type="button"
                  onClick={() => props.onNext()}
                  class="min-h-[44px] w-full cursor-pointer rounded px-4 py-2.5 text-[15px] font-semibold text-white transition"
                  style={{ 'background-color': props.accent }}
                >
                  Next PR
                </button>
              </div>
            )}
          </Show>
        </aside>
      }
    >
      <aside class="col-span-4 flex min-h-0 flex-col justify-between rounded-lg border border-white/12 bg-[#18191d] p-4 font-mono">
      <Show
        when={props.result}
        keyed
        fallback={
          <>
            <div class="mac-scroll space-y-3.5 overflow-y-auto">
              {/* Author + CI header */}
              <div class="flex items-center justify-between border-b border-white/10 pb-3 text-[13px]">
                <div class="flex items-center gap-2 min-w-0">
                  <span
                    class="h-2 w-2 shrink-0 rounded-full"
                    style={{ 'background-color': persona().color }}
                  />
                  <span class="truncate font-semibold text-[#f3ede2]">{props.pr.author}</span>
                </div>
                <span class="shrink-0 text-emerald-300">{props.pr.checks}</span>
              </div>

              <p class="font-sans text-[16px] leading-relaxed text-[#d6d0c4]">
                {props.pr.summary}
              </p>

              <div class="space-y-1.5 border-t border-white/10 pt-3 text-[13px] text-[#9b958a]">
                <div class="flex justify-between gap-2">
                  <span>Branch</span>
                  <span class="truncate text-[#e0dad0]">{props.pr.branch}</span>
                </div>
                <div class="flex justify-between">
                  <span>Files</span>
                  <span class="text-[#e0dad0]">{props.pr.files.length}</span>
                </div>
              </div>
            </div>

            <div class="mt-3 space-y-2.5 border-t border-white/10 pt-3.5">
              {/* Tactical Tools Row */}
              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={props.scanUsedOnPr || props.scanCharges <= 0}
                  onClick={() => props.onScanDiff()}
                  title="Narrow focus window (S)"
                  class={`flex items-center justify-between rounded border px-2.5 py-2 text-[12px] transition ${
                    props.scanUsedOnPr
                      ? 'cursor-default border-amber-400/35 bg-amber-500/10 text-amber-200'
                      : props.scanCharges > 0
                        ? 'cursor-pointer border-white/18 bg-white/[0.04] text-[#ece6db] hover:border-amber-400/50 hover:bg-amber-500/12'
                        : 'cursor-not-allowed border-white/8 bg-transparent text-[#67625a]'
                  }`}
                >
                  <span class="flex items-center gap-1.5">
                    <span>{props.scanUsedOnPr ? 'Scanned' : 'Scan Diff'}</span>
                    <Show when={!props.scanUsedOnPr}>
                      <kbd class="text-[10px] opacity-55">S</kbd>
                    </Show>
                  </span>
                  <span class="flex items-center gap-1">
                    <For each={Array.from({ length: props.maxScanCharges })}>
                      {(_, idx) => (
                        <span
                          class={`h-1.5 w-1.5 rounded-full ${
                            idx() < props.scanCharges ? 'bg-amber-300' : 'bg-white/15'
                          }`}
                        />
                      )}
                    </For>
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={props.confidentArmed}
                  onClick={() => props.onToggleConfident()}
                  title="Double points on hit, -2 lives on miss (C)"
                  class={`flex items-center justify-between rounded border px-2.5 py-2 text-[12px] font-medium transition cursor-pointer ${
                    props.confidentArmed
                      ? 'border-amber-400/75 bg-amber-500/22 text-amber-100'
                      : 'border-white/18 bg-white/[0.04] text-[#d6d0c4] hover:border-white/35 hover:bg-white/[0.08]'
                  }`}
                >
                  <span>2x Stakes</span>
                  <Show
                    when={props.confidentArmed}
                    fallback={<kbd class="text-[10px] opacity-55">C</kbd>}
                  >
                    <span class="text-[10px] uppercase tracking-wider text-amber-200">On</span>
                  </Show>
                </button>
              </div>

              <div class="flex items-center justify-between text-[13px]">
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
                <Show when={props.confidentArmed}>
                  <span class="text-[11px] font-semibold text-amber-300">+2x / -2 strikes</span>
                </Show>
              </div>

              <button
                type="button"
                disabled={!props.flagged}
                onClick={() => props.onReject()}
                class={`w-full rounded border px-4 py-2.5 text-[15px] font-medium transition ${
                  props.flagged
                    ? 'cursor-pointer border-white/30 bg-white/[0.08] text-[#faf5ec] hover:border-white/45 hover:bg-white/14'
                    : 'cursor-not-allowed border-white/8 bg-transparent text-[#6f6a61]'
                }`}
              >
                {props.confidentArmed ? 'Request Changes (2x)' : 'Request Changes'}
                <kbd class="ml-2 font-mono text-[12px] opacity-55">R</kbd>
              </button>
              <button
                type="button"
                onClick={() => props.onApprove()}
                class="w-full cursor-pointer rounded px-4 py-2.5 text-[15px] font-semibold text-white transition hover:brightness-110"
                style={{ 'background-color': props.accent }}
              >
                {props.confidentArmed ? 'Approve (2x)' : 'Approve'}
                <kbd class="ml-2 font-mono text-[12px] opacity-70">A</kbd>
              </button>
            </div>
          </>
        }
      >
        {(res) => (
          <>
            <div class="mac-scroll space-y-3.5 overflow-y-auto">
              <div class="flex items-center justify-between border-b border-white/10 pb-3">
                <span
                  class={`text-[18px] font-semibold ${res.correct ? 'text-emerald-300' : 'text-rose-300'}`}
                >
                  {res.headline}
                </span>
                {res.strikeLost ? (
                  <span class="rounded bg-rose-500/20 px-2.5 py-1 text-[13px] font-medium text-rose-300">
                    -{res.strikesDelta} {res.strikesDelta > 1 ? 'Strikes' : 'Strike'}
                  </span>
                ) : (
                  <span class="rounded bg-emerald-500/18 px-2.5 py-1 text-[13px] font-medium text-emerald-300">
                    +{props.lastPoints} pts
                  </span>
                )}
              </div>

              {/* Score breakdown */}
              <Show when={res.correct && props.scoreBreakdown}>
                {(bd) => (
                  <div class="space-y-1 text-[12px] text-[#9b958a]">
                    <div>{formatBreakdownLine(bd())}</div>
                    <Show when={props.rechargedScan}>
                      <div class="text-sky-300">+1 scan charge refilled</div>
                    </Show>
                  </div>
                )}
              </Show>

              {/* Bot reaction */}
              <div
                class="border-l-2 pl-3 font-sans text-[14px] leading-snug text-[#ded8cc]"
                style={{ 'border-color': persona().color }}
              >
                <span class="font-mono text-[12px] text-[#9b958a]">{props.pr.author}: </span>
                &ldquo;{botSpeech()}&rdquo;
              </div>

              <p class="font-sans text-[15px] leading-relaxed text-[#e0dad0]">{res.detail}</p>

              <Show when={res.fallout}>
                {(fallout) => (
                  <div class="rounded border border-rose-500/30 bg-rose-500/12 p-3 text-[14px] leading-relaxed text-rose-200/95">
                    {fallout()}
                  </div>
                )}
              </Show>
            </div>

            <button
              type="button"
              onClick={() => props.onNext()}
              class="mt-3 w-full cursor-pointer rounded px-4 py-2.5 text-[15px] font-semibold text-white transition hover:brightness-110"
              style={{ 'background-color': props.accent }}
            >
              Next PR
              <kbd class="ml-2 font-mono text-[12px] opacity-70">&#8629;</kbd>
            </button>
          </>
        )}
      </Show>
      </aside>
    </Show>
  );
}
