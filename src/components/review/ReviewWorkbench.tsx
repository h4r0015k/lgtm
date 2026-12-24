import { Show, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import { buildEndlessDeck, buildReleaseWeekDeck } from '../../data/prs/deck';
import type { ScheduledPr } from '../../data/prs/types';
import { playFlagTick, playIncidentBuzz, playKeyThock, playReviewPass } from '../../lib/audio/foley';
import {
  computeReviewPoints,
  evaluateDecision,
  readBestEndless,
  readBestReleaseScore,
  saveBestEndless,
  saveBestReleaseScore,
  type FlaggedLine,
  type ReviewResult,
  type RunHistoryEntry,
} from '../../lib/reviewEngine';
import { DESK_THEMES } from '../../three/deskThemes';
import type { GameMode, SetupId } from '../../types/setup';
import { DiffViewer, type StampBadge } from './DiffViewer';
import { ExitConfirmModal } from './ExitConfirmModal';
import { ReviewSidebar } from './ReviewSidebar';
import { ReviewTopBar } from './ReviewTopBar';
import { RunSummaryView } from './RunSummaryView';
import { registerReviewHotkeys } from './useReviewHotkeys';

export interface ReviewWorkbenchProps {
  setup: SetupId;
  gameMode: GameMode;
  reviewerName: string;
  onBackToDesk: () => void;
  onAlertStateChange: (alert: boolean) => void;
}

export function ReviewWorkbench(props: ReviewWorkbenchProps) {
  const initialDeck = (): ScheduledPr[] =>
    props.gameMode === 'release' ? buildReleaseWeekDeck() : buildEndlessDeck();

  const [deck, setDeck] = createSignal<ScheduledPr[]>(initialDeck());
  const [index, setIndex] = createSignal(0);
  const [activeFileIdx, setActiveFileIdx] = createSignal(0);
  const [focusedLineIdx, setFocusedLineIdx] = createSignal<number | null>(null);
  const [flagged, setFlagged] = createSignal<FlaggedLine | null>(null);
  const [result, setResult] = createSignal<ReviewResult | null>(null);
  const [stamp, setStamp] = createSignal<StampBadge | null>(null);
  const [strikesLeft, setStrikesLeft] = createSignal(3);
  const [reviewed, setReviewed] = createSignal(0);
  const [correct, setCorrect] = createSignal(0);
  const [streak, setStreak] = createSignal(0);
  const [score, setScore] = createSignal(0);
  const [lastPoints, setLastPoints] = createSignal(0);
  const [bugsCaught, setBugsCaught] = createSignal(0);
  const [history, setHistory] = createSignal<RunHistoryEntry[]>([]);
  const [bestScore, setBestScore] = createSignal(
    props.gameMode === 'release' ? readBestReleaseScore() : readBestEndless(),
  );
  const [confirmExit, setConfirmExit] = createSignal(false);
  const [finished, setFinished] = createSignal(false);
  const [prElapsedSec, setPrElapsedSec] = createSignal(0);
  const [totalElapsedSec, setTotalElapsedSec] = createSignal(0);

  const currentPr = createMemo(() => deck()[index()] ?? deck()[0]);
  const accent = () => DESK_THEMES[props.setup].screenAccent;

  function resetRun(): void {
    setDeck(initialDeck());
    setIndex(0);
    setActiveFileIdx(0);
    setFocusedLineIdx(null);
    setFlagged(null);
    setResult(null);
    setStamp(null);
    setStrikesLeft(3);
    setReviewed(0);
    setCorrect(0);
    setStreak(0);
    setScore(0);
    setLastPoints(0);
    setBugsCaught(0);
    setHistory([]);
    setConfirmExit(false);
    setFinished(false);
    setPrElapsedSec(0);
    setTotalElapsedSec(0);
    props.onAlertStateChange(false);
  }

  function recordOutcome(pr: ScheduledPr, res: ReviewResult, badge: StampBadge): void {
    const elapsedSec = Math.max(1, Math.round(prElapsedSec()));
    setResult(res);
    setStamp(badge);
    setReviewed((n) => n + 1);

    if (res.correct) {
      const nextStreak = streak() + 1;
      const pts = computeReviewPoints(true, prElapsedSec(), nextStreak);
      setStreak(nextStreak);
      setLastPoints(pts);
      const nextScore = score() + pts;
      setScore(nextScore);
      const nextCorrect = correct() + 1;
      setCorrect(nextCorrect);
      if (pr.verdict === 'reject') setBugsCaught((b) => b + 1);
      if (props.gameMode === 'release') setBestScore(saveBestReleaseScore(nextScore));
      else setBestScore(saveBestEndless(nextCorrect));
      setHistory((prev) => [
        ...prev,
        { prNumber: pr.prNumber, title: pr.title, correct: true, outcome: res.kind, elapsedSec, points: pts },
      ]);
      playReviewPass();
    } else {
      setStreak(0);
      setLastPoints(0);
      const nextStrikes = Math.max(0, strikesLeft() - 1);
      setStrikesLeft(nextStrikes);
      setHistory((prev) => [
        ...prev,
        { prNumber: pr.prNumber, title: pr.title, correct: false, outcome: res.kind, elapsedSec, points: 0 },
      ]);
      playIncidentBuzz();
      props.onAlertStateChange(nextStrikes <= 1);
    }
  }

  function submitDecision(action: 'approve' | 'reject'): void {
    if (finished() || result()) return;
    if (action === 'reject' && !flagged()) return;
    const pr = currentPr();
    const res = evaluateDecision(pr, action, flagged());
    const badge: StampBadge =
      res.kind === 'false_block'
        ? 'FALSE BLOCK'
        : res.strikeLost
          ? 'INCIDENT'
          : action === 'approve'
            ? 'LGTM'
            : 'CHANGES REQ';
    recordOutcome(pr, res, badge);
  }

  function requestExit(): void {
    if (finished()) {
      props.onBackToDesk();
      return;
    }
    playKeyThock('esc');
    setConfirmExit(true);
  }

  function advancePr(): void {
    if (!result()) return;
    if (strikesLeft() <= 0) {
      setFinished(true);
      return;
    }
    const nextIdx = index() + 1;
    if (nextIdx >= deck().length) {
      if (props.gameMode === 'endless') {
        const last = deck()[deck().length - 1];
        setDeck(buildEndlessDeck(last?.id, (last?.prNumber ?? 40) + 1));
        setIndex(0);
      } else {
        setFinished(true);
        return;
      }
    } else {
      setIndex(nextIdx);
    }
    setActiveFileIdx(0);
    setFocusedLineIdx(null);
    setFlagged(null);
    setResult(null);
    setStamp(null);
    setPrElapsedSec(0);
  }

  function moveLineFocus(delta: -1 | 1): void {
    const lines = currentPr().files[activeFileIdx()]?.lines ?? [];
    const clickableIndices = lines
      .map((l, i) => (l.kind !== 'del' ? i : -1))
      .filter((i) => i >= 0);
    if (clickableIndices.length === 0) return;

    const cur = focusedLineIdx();
    if (cur === null) {
      setFocusedLineIdx(delta > 0 ? clickableIndices[0] : clickableIndices[clickableIndices.length - 1]);
      return;
    }
    const pos = clickableIndices.indexOf(cur);
    const nextPos = pos === -1 ? 0 : (pos + delta + clickableIndices.length) % clickableIndices.length;
    setFocusedLineIdx(clickableIndices[nextPos]);
  }

  function toggleFocusedLine(): void {
    const lines = currentPr().files[activeFileIdx()]?.lines ?? [];
    const idx = focusedLineIdx();
    if (idx === null || !lines[idx] || lines[idx].kind === 'del') return;
    playFlagTick();
    const cur = flagged();
    if (cur && cur.fileIdx === activeFileIdx() && cur.lineIdx === idx) {
      setFlagged(null);
    } else {
      setFlagged({ fileIdx: activeFileIdx(), lineIdx: idx, lineNum: lines[idx].num });
    }
  }

  onMount(() => {
    const timer = window.setInterval(() => {
      if (finished() || result() || confirmExit()) return;
      setPrElapsedSec((t) => t + 0.25);
      setTotalElapsedSec((t) => t + 0.25);
    }, 250);
    onCleanup(() => window.clearInterval(timer));
  });

  registerReviewHotkeys({
    isConfirmExitOpen: confirmExit,
    isFinished: finished,
    hasResult: () => Boolean(result()),
    canCycleFiles: () => currentPr().files.length > 1,
    canReject: () => Boolean(flagged()),
    onCancelExit: () => {
      playKeyThock('click');
      setConfirmExit(false);
    },
    onConfirmExit: () => props.onBackToDesk(),
    onRequestExit: requestExit,
    onNextPr: advancePr,
    onMoveFocus: moveLineFocus,
    onToggleFlag: toggleFocusedLine,
    onCycleFile: () => {
      setActiveFileIdx((i) => (i + 1) % currentPr().files.length);
      setFocusedLineIdx(null);
    },
    onApprove: () => submitDecision('approve'),
    onReject: () => submitDecision('reject'),
  });

  return (
    <div class="relative flex h-full w-full flex-col bg-[#131417] text-[#efeae0] select-none">
      <ReviewTopBar
        gameMode={props.gameMode}
        finished={finished()}
        paused={Boolean(result()) || confirmExit()}
        day={currentPr().day}
        correct={correct()}
        score={score()}
        prElapsedSec={prElapsedSec()}
        prNumber={currentPr().prNumber}
        prIndex={index()}
        deckLength={deck().length}
        strikesLeft={strikesLeft()}
        onRequestExit={requestExit}
      />

      <Show
        when={!finished()}
        fallback={
          <RunSummaryView
            reviewerName={props.reviewerName}
            gameMode={props.gameMode}
            reviewed={reviewed()}
            correct={correct()}
            bugsCaught={bugsCaught()}
            strikesLeft={strikesLeft()}
            score={score()}
            bestScore={bestScore()}
            totalElapsedSec={Math.round(totalElapsedSec())}
            history={history()}
            accent={accent()}
            onNewRun={resetRun}
            onBackToDesk={() => props.onBackToDesk()}
          />
        }
      >
        <div class="grid min-h-0 flex-1 grid-cols-12 gap-6 px-7 py-5">
          <div class="col-span-8 flex min-h-0 flex-col gap-3">
            <div class="truncate font-mono text-[19px] font-semibold text-[#faf5ec]">
              {currentPr().title}
            </div>
            <DiffViewer
              files={currentPr().files}
              activeFileIdx={activeFileIdx()}
              focusedLineIdx={focusedLineIdx()}
              flagged={flagged()}
              locked={Boolean(result())}
              revealBugs={Boolean(result())}
              stamp={stamp()}
              accent={accent()}
              onSelectFile={(idx) => {
                setActiveFileIdx(idx);
                setFocusedLineIdx(null);
              }}
              onToggleFlag={(line) => {
                playFlagTick();
                setFocusedLineIdx(line.lineIdx);
                const cur = flagged();
                if (cur && cur.fileIdx === line.fileIdx && cur.lineIdx === line.lineIdx) {
                  setFlagged(null);
                } else {
                  setFlagged(line);
                }
              }}
            />
          </div>

          <ReviewSidebar
            pr={currentPr()}
            flagged={flagged()}
            result={result()}
            lastPoints={lastPoints()}
            accent={accent()}
            onApprove={() => submitDecision('approve')}
            onReject={() => submitDecision('reject')}
            onNext={advancePr}
          />
        </div>
      </Show>

      <Show when={confirmExit()}>
        <ExitConfirmModal
          gameMode={props.gameMode}
          prNumber={currentPr().prNumber}
          progressLabel={
            props.gameMode === 'release'
              ? `${index() + 1}/${deck().length}`
              : `${correct()} clean`
          }
          score={score()}
          accent={accent()}
          onResume={() => {
            playKeyThock('click');
            setConfirmExit(false);
          }}
          onConfirmExit={() => props.onBackToDesk()}
        />
      </Show>
    </div>
  );
}
