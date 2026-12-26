import { Show, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import { buildEndlessDeck, buildFollowUpPr, buildReleaseWeekDeck } from '../../data/prs/deck';
import type { ScheduledPr } from '../../data/prs/types';
import {
  playBossAlert,
  playComboUp,
  playFlagTick,
  playKeyThock,
  playLevelUp,
  playProdOffline,
  playRushChime,
  playScanPing,
  playSlackPing,
  playStampSlam,
} from '../../lib/audio/foley';
import {
  getFollowUpSlackPing,
  getMidReviewSlackPing,
  type SlackPing,
} from '../../lib/botPersonas';
import {
  type CareerDelta,
  type DeskTrophies,
  recordRunToCareer,
} from '../../lib/careerProfile';
import {
  computeReleaseClock,
  computeScanWindow,
  computeScoreBreakdown,
  evaluateDecision,
  formatDuration,
  getComboMultiplier,
  getHotWindowSec,
  getSpeedComboLabel,
  readBestEndless,
  readBestReleaseScore,
  saveBestEndless,
  saveBestReleaseScore,
  type FlaggedLine,
  type ReviewResult,
  type RunHistoryEntry,
  type ScanResult,
  type ScoreBreakdown,
} from '../../lib/reviewEngine';
import { DESK_THEMES } from '../../three/deskThemes';
import type { GameMode, LanguageId, SetupId } from '../../types/setup';
import { BossDiffBanner } from './BossDiffBanner';
import { DiffViewer, type ScorePop, type StampBadge } from './DiffViewer';
import { ExitConfirmModal } from './ExitConfirmModal';
import { ReviewSidebar } from './ReviewSidebar';
import { ReviewTopBar } from './ReviewTopBar';
import { RunSummaryView } from './RunSummaryView';
import { SlackToast } from './SlackToast';
import { registerReviewHotkeys } from './useReviewHotkeys';

const MAX_SCAN_CHARGES = 2;

export interface ReviewWorkbenchProps {
  setup: SetupId;
  language: LanguageId;
  gameMode: GameMode;
  reviewerName: string;
  compact?: boolean;
  onBackToDesk: () => void;
  onAlertStateChange: (alert: boolean) => void;
  onBossModeChange?: (boss: boolean) => void;
  onTrophiesUpdated?: (trophies: DeskTrophies) => void;
}

export function ReviewWorkbench(props: ReviewWorkbenchProps) {
  const initialDeck = (): ScheduledPr[] =>
    props.gameMode === 'release'
      ? buildReleaseWeekDeck(props.language)
      : buildEndlessDeck(props.language);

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
  const [rushStreak, setRushStreak] = createSignal(0);
  const [score, setScore] = createSignal(0);
  const [lastPoints, setLastPoints] = createSignal(0);
  const [scoreBreakdown, setScoreBreakdown] = createSignal<ScoreBreakdown | null>(null);
  const [scorePop, setScorePop] = createSignal<ScorePop | null>(null);
  const [bugsCaught, setBugsCaught] = createSignal(0);
  const [fakeFixesCaught, setFakeFixesCaught] = createSignal(0);
  const [round2Scheduled, setRound2Scheduled] = createSignal(0);
  const [confidentWins, setConfidentWins] = createSignal(0);
  const [sniperCount, setSniperCount] = createSignal(0);
  const [bossSlain, setBossSlain] = createSignal(false);
  const [history, setHistory] = createSignal<RunHistoryEntry[]>([]);
  const [bestScore, setBestScore] = createSignal(
    props.gameMode === 'release'
      ? readBestReleaseScore(props.language)
      : readBestEndless(props.language),
  );
  const [confirmExit, setConfirmExit] = createSignal(false);
  const [auditModalOpen, setAuditModalOpen] = createSignal(false);
  const [finished, setFinished] = createSignal(false);
  const [careerDelta, setCareerDelta] = createSignal<CareerDelta | null>(null);
  const [prElapsedSec, setPrElapsedSec] = createSignal(0);
  const [totalElapsedSec, setTotalElapsedSec] = createSignal(0);

  const [scanCharges, setScanCharges] = createSignal(MAX_SCAN_CHARGES);
  const [scanResult, setScanResult] = createSignal<ScanResult | null>(null);
  const [rechargedScan, setRechargedScan] = createSignal(false);
  const [confidentArmed, setConfidentArmed] = createSignal(false);
  const [flagClicksOnPr, setFlagClicksOnPr] = createSignal(0);
  const [shakeKind, setShakeKind] = createSignal<'hit' | 'stamp' | null>(null);
  const [redFlash, setRedFlash] = createSignal(false);
  const [slackPing, setSlackPing] = createSignal<SlackPing | null>(null);
  const [showBossBanner, setShowBossBanner] = createSignal(false);

  let shakeTimer: number | undefined;
  let flashTimer: number | undefined;
  let slackTimer: number | undefined;
  let bossTimer: number | undefined;
  let pingAutoHideTimer: number | undefined;
  let popSeq = 0;

  const currentPr = createMemo(() => deck()[index()] ?? deck()[0]);
  const isBoss = () => props.gameMode === 'release' && index() === deck().length - 1;
  const hotWindowSec = () => getHotWindowSec(currentPr().tier, isBoss());
  const hotWindowRatio = () =>
    Math.max(0, Math.min(1, (hotWindowSec() - prElapsedSec()) / hotWindowSec()));
  const hotWindowLeftSec = () => Math.max(0, Math.ceil(hotWindowSec() - prElapsedSec()));
  const accent = () => DESK_THEMES[props.setup].screenAccent;

  const clockLabel = () =>
    props.gameMode === 'release'
      ? computeReleaseClock(index(), prElapsedSec(), deck().length)
      : formatDuration(prElapsedSec());

  const clearTimers = () => {
    window.clearTimeout(shakeTimer);
    window.clearTimeout(flashTimer);
    window.clearTimeout(slackTimer);
    window.clearTimeout(bossTimer);
    window.clearTimeout(pingAutoHideTimer);
  };

  function pushSlackPing(ping: SlackPing | null): void {
    window.clearTimeout(pingAutoHideTimer);
    setSlackPing(ping);
    if (ping) {
      playSlackPing();
      pingAutoHideTimer = window.setTimeout(() => setSlackPing(null), 5200);
    }
  }

  function enterPrEvents(pr: ScheduledPr, idx: number): void {
    window.clearTimeout(slackTimer);
    window.clearTimeout(bossTimer);
    const boss = props.gameMode === 'release' && idx === deck().length - 1;
    props.onBossModeChange?.(boss);

    if (boss) {
      setShowBossBanner(true);
      playBossAlert();
      bossTimer = window.setTimeout(() => setShowBossBanner(false), 1480);
    } else {
      setShowBossBanner(false);
    }

    const followUpPing = getFollowUpSlackPing(pr);
    if (followUpPing) {
      slackTimer = window.setTimeout(() => {
        if (!finished() && !result()) pushSlackPing(followUpPing);
      }, 450);
      return;
    }

    const bait = getMidReviewSlackPing(pr, idx, boss);
    if (bait) {
      slackTimer = window.setTimeout(() => {
        if (!finished() && !result()) pushSlackPing(bait);
      }, boss ? 2100 : 3800);
    }
  }

  function triggerImpact(kind: 'hit' | 'stamp'): void {
    window.clearTimeout(shakeTimer);
    window.clearTimeout(flashTimer);
    setShakeKind(null);
    window.requestAnimationFrame(() => setShakeKind(kind));
    shakeTimer = window.setTimeout(() => setShakeKind(null), kind === 'hit' ? 350 : 170);
    if (kind === 'hit') {
      setRedFlash(true);
      flashTimer = window.setTimeout(() => setRedFlash(false), 420);
    }
  }

  function finishRun(): void {
    props.onBossModeChange?.(false);
    window.clearTimeout(slackTimer);
    window.clearTimeout(bossTimer);
    setShowBossBanner(false);
    setSlackPing(null);

    const delta = recordRunToCareer({
      gameMode: props.gameMode,
      reviewed: reviewed(),
      correct: correct(),
      bugsCaught: bugsCaught(),
      fakeFixesCaught: fakeFixesCaught(),
      strikesLeft: strikesLeft(),
      score: score(),
      totalElapsedSec: Math.round(totalElapsedSec()),
      confidentWins: confidentWins(),
      sniperCount: sniperCount(),
      bossSlain: bossSlain(),
    });
    setCareerDelta(delta);
    props.onTrophiesUpdated?.(delta.profile.trophies);
    if (delta.leveledUp || delta.newTrophies.length > 0) {
      playLevelUp();
    }
    setFinished(true);
  }

  function resetRun(): void {
    clearTimers();
    const fresh = initialDeck();
    setDeck(fresh);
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
    setRushStreak(0);
    setScore(0);
    setLastPoints(0);
    setScoreBreakdown(null);
    setScorePop(null);
    setBugsCaught(0);
    setFakeFixesCaught(0);
    setRound2Scheduled(0);
    setConfidentWins(0);
    setSniperCount(0);
    setBossSlain(false);
    setHistory([]);
    setConfirmExit(false);
    setAuditModalOpen(false);
    setFinished(false);
    setCareerDelta(null);
    setPrElapsedSec(0);
    setTotalElapsedSec(0);
    setScanCharges(MAX_SCAN_CHARGES);
    setScanResult(null);
    setRechargedScan(false);
    setConfidentArmed(false);
    setFlagClicksOnPr(0);
    setShakeKind(null);
    setRedFlash(false);
    setSlackPing(null);
    props.onAlertStateChange(false);
    enterPrEvents(fresh[0], 0);
  }

  function activateScan(): void {
    if (finished() || result() || scanResult() || scanCharges() <= 0) return;
    const scan = computeScanWindow(currentPr(), activeFileIdx());
    setScanCharges((c) => Math.max(0, c - 1));
    setScanResult(scan);
    if (scan.found) {
      setActiveFileIdx(scan.fileIdx);
      setFocusedLineIdx(scan.startIdx);
    }
    playScanPing();
  }

  function toggleConfident(): void {
    if (finished() || result()) return;
    playKeyThock('click');
    setConfidentArmed((v) => !v);
  }

  function recordOutcome(
    pr: ScheduledPr,
    res: ReviewResult,
    badge: StampBadge,
    confident: boolean,
    boss: boolean,
  ): void {
    const elapsedSec = Math.max(1, Math.round(prElapsedSec()));
    const firstClickSniper =
      res.kind === 'bug_caught' && flagClicksOnPr() === 1 && !scanResult();
    const caughtFakeFix =
      res.kind === 'bug_caught' && pr.round === 2 && pr.round2Kind === 'fake_fix';

    setResult(res);
    setStamp(badge);
    setReviewed((n) => n + 1);
    setRechargedScan(false);

    if (res.correct) {
      const nextStreak = streak() + 1;
      const inHotWindow = prElapsedSec() <= hotWindowSec();
      const nextRush = inHotWindow ? rushStreak() + 1 : 0;
      setRushStreak(nextRush);
      const bd = computeScoreBreakdown(true, nextStreak, {
        confident,
        isBoss: boss,
        firstClickSniper,
        caughtFakeFix,
        rushStreak: nextRush,
      });
      setStreak(nextStreak);
      setLastPoints(bd.total);
      setScoreBreakdown(bd);

      if (firstClickSniper) setSniperCount((n) => n + 1);
      if (caughtFakeFix) setFakeFixesCaught((n) => n + 1);
      if (confident) setConfidentWins((n) => n + 1);
      if (boss) setBossSlain(true);

      if (res.kind === 'bug_caught' && (pr.round ?? 1) === 1) {
        const curIdx = index();
        const curDeck = deck();
        const canSchedule =
          props.gameMode === 'release'
            ? round2Scheduled() < 2 && curIdx < curDeck.length - 1
            : true;
        if (canSchedule) {
          const insertIdx =
            props.gameMode === 'release'
              ? Math.min(curIdx + 3, curDeck.length - 1)
              : Math.min(curIdx + 3, curDeck.length);
          const targetDay = curDeck[Math.max(0, insertIdx - 1)]?.day ?? pr.day;
          const followUp = buildFollowUpPr(pr, targetDay);
          if (followUp) {
            setDeck((prev) => [
              ...prev.slice(0, insertIdx),
              followUp,
              ...prev.slice(insertIdx),
            ]);
            setRound2Scheduled((n) => n + 1);
          }
        }
      }

      let didRecharge = false;
      if (nextStreak > 0 && nextStreak % 3 === 0 && scanCharges() < MAX_SCAN_CHARGES) {
        setScanCharges((c) => Math.min(MAX_SCAN_CHARGES, c + 1));
        didRecharge = true;
      }
      setRechargedScan(didRecharge);

      const nextScore = score() + bd.total;
      setScore(nextScore);
      const nextCorrect = correct() + 1;
      setCorrect(nextCorrect);
      if (pr.verdict === 'reject') setBugsCaught((b) => b + 1);
      if (props.gameMode === 'release') {
        setBestScore(saveBestReleaseScore(nextScore, props.language));
      } else {
        setBestScore(saveBestEndless(nextCorrect, props.language));
      }

      setHistory((prev) => [
        ...prev,
        {
          prNumber: pr.prNumber,
          title: pr.title,
          correct: true,
          outcome: res.kind,
          elapsedSec,
          points: bd.total,
          confident,
          isBoss: boss,
          pr,
          flagged: flagged(),
          detail: res.detail,
          round: pr.round,
          round2Kind: pr.round2Kind,
        },
      ]);

      popSeq += 1;
      const popSub = caughtFakeFix
        ? 'Fake Fix Caught'
        : pr.round === 2 && res.kind === 'merged_clean'
          ? 'Fix Verified'
          : firstClickSniper
            ? 'First-Click'
            : confident
              ? '2x Stakes Won'
              : nextRush >= 2
                ? (getSpeedComboLabel(nextRush) ?? undefined)
                : nextStreak >= 2
                  ? `${nextStreak} Streak`
                  : undefined;
      setScorePop({
        id: popSeq,
        text: `+${bd.total}`,
        sub: popSub,
        good: true,
      });

      triggerImpact('stamp');
      playStampSlam(true);
      if (nextRush >= 2) playRushChime(nextRush);
      else if (nextStreak >= 2) playComboUp(nextStreak);
    } else {
      setStreak(0);
      setRushStreak(0);
      setLastPoints(0);
      setScoreBreakdown(null);
      const nextStrikes = Math.max(0, strikesLeft() - res.strikesDelta);
      setStrikesLeft(nextStrikes);
      setHistory((prev) => [
        ...prev,
        {
          prNumber: pr.prNumber,
          title: pr.title,
          correct: false,
          outcome: res.kind,
          elapsedSec,
          points: 0,
          confident,
          isBoss: boss,
          pr,
          flagged: flagged(),
          detail: res.detail,
          fallout: res.fallout,
          round: pr.round,
          round2Kind: pr.round2Kind,
        },
      ]);

      popSeq += 1;
      setScorePop({
        id: popSeq,
        text: `-${res.strikesDelta} ${res.strikesDelta > 1 ? 'Strikes' : 'Strike'}`,
        sub: confident ? '2x Stakes Lost' : undefined,
        good: false,
      });

      triggerImpact('hit');
      if (nextStrikes <= 0) {
        playProdOffline();
      } else {
        playStampSlam(false);
      }
      props.onAlertStateChange(nextStrikes <= 1);
    }

    setSlackPing(null);
  }

  function submitDecision(action: 'approve' | 'reject'): void {
    if (finished() || result()) return;
    if (action === 'reject' && !flagged()) return;
    const pr = currentPr();
    const confident = confidentArmed();
    const boss = isBoss();
    const res = evaluateDecision(pr, action, flagged(), confident);
    const badge: StampBadge =
      res.kind === 'false_block'
        ? 'FALSE BLOCK'
        : res.strikeLost
          ? 'PROD DOWN'
          : action === 'approve'
            ? 'LGTM'
            : 'BLOCKED';
    recordOutcome(pr, res, badge, confident, boss);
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
      finishRun();
      return;
    }
    const nextIdx = index() + 1;
    if (nextIdx >= deck().length) {
      if (props.gameMode === 'endless') {
        const last = deck()[deck().length - 1];
        const fresh = buildEndlessDeck(
          props.language,
          last?.scenarioId,
          (last?.prNumber ?? 40) + 1,
        );
        setDeck(fresh);
        setIndex(0);
        setActiveFileIdx(0);
        setFocusedLineIdx(null);
        setFlagged(null);
        setResult(null);
        setStamp(null);
        setScanResult(null);
        setConfidentArmed(false);
        setFlagClicksOnPr(0);
        setScorePop(null);
        setPrElapsedSec(0);
        enterPrEvents(fresh[0], 0);
        return;
      }
      finishRun();
      return;
    }

    setIndex(nextIdx);
    setActiveFileIdx(0);
    setFocusedLineIdx(null);
    setFlagged(null);
    setResult(null);
    setStamp(null);
    setScanResult(null);
    setConfidentArmed(false);
    setFlagClicksOnPr(0);
    setScorePop(null);
    setPrElapsedSec(0);
    enterPrEvents(deck()[nextIdx], nextIdx);
  }

  function toggleLineSelection(line: FlaggedLine): void {
    playFlagTick();
    setFocusedLineIdx(line.lineIdx);
    const cur = flagged();
    if (cur && cur.fileIdx === line.fileIdx && cur.lineIdx === line.lineIdx) {
      setFlagged(null);
    } else {
      setFlagClicksOnPr((n) => n + 1);
      setFlagged(line);
    }
  }

  function moveLineFocus(delta: -1 | 1): void {
    const lines = currentPr().files[activeFileIdx()]?.lines ?? [];
    const clickableIndices = lines
      .map((l, i) => (l.kind !== 'del' ? i : -1))
      .filter((i) => i >= 0);
    if (clickableIndices.length === 0) return;

    const cur = focusedLineIdx();
    if (cur === null) {
      setFocusedLineIdx(
        delta > 0 ? clickableIndices[0] : clickableIndices[clickableIndices.length - 1],
      );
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
    toggleLineSelection({ fileIdx: activeFileIdx(), lineIdx: idx, lineNum: lines[idx].num });
  }

  onMount(() => {
    enterPrEvents(currentPr(), 0);
    const timer = window.setInterval(() => {
      if (finished() || result() || confirmExit()) return;
      setPrElapsedSec((t) => t + 0.25);
      setTotalElapsedSec((t) => t + 0.25);
    }, 250);
    onCleanup(() => {
      window.clearInterval(timer);
      clearTimers();
      props.onBossModeChange?.(false);
    });
  });

  registerReviewHotkeys({
    isConfirmExitOpen: confirmExit,
    isFinished: finished,
    isSubModalOpen: auditModalOpen,
    hasResult: () => Boolean(result()),
    canCycleFiles: () => currentPr().files.length > 1,
    canReject: () => Boolean(flagged()),
    canScan: () => !scanResult() && scanCharges() > 0,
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
    onScanDiff: activateScan,
    onToggleConfident: toggleConfident,
    onApprove: () => submitDecision('approve'),
    onReject: () => submitDecision('reject'),
  });

  return (
    <div
      class={`relative flex h-full w-full flex-col bg-[#131417] text-[#efeae0] select-none ${
        shakeKind() === 'hit'
          ? 'anim-shake-hit'
          : shakeKind() === 'stamp'
            ? 'anim-shake-stamp'
            : ''
      }`}
    >
      {/* Red perimeter flash on prod incident */}
      <Show when={redFlash()}>
        <div class="pointer-events-none absolute inset-0 z-40 border-[4px] border-rose-500/80 bg-rose-500/12" />
      </Show>

      <ReviewTopBar
        language={props.language}
        gameMode={props.gameMode}
        finished={finished()}
        paused={Boolean(result()) || confirmExit()}
        correct={correct()}
        score={score()}
        streak={streak()}
        rushStreak={rushStreak()}
        comboMultiplier={getComboMultiplier(streak())}
        clockLabel={clockLabel()}
        isBoss={isBoss()}
        round={currentPr().round}
        prNumber={currentPr().prNumber}
        prIndex={index()}
        deckLength={deck().length}
        strikesLeft={strikesLeft()}
        compact={props.compact}
        onRequestExit={requestExit}
      />

      <Show
        when={!finished()}
        fallback={
          <RunSummaryView
            reviewerName={props.reviewerName}
            language={props.language}
            gameMode={props.gameMode}
            reviewed={reviewed()}
            correct={correct()}
            bugsCaught={bugsCaught()}
            strikesLeft={strikesLeft()}
            score={score()}
            bestScore={bestScore()}
            totalElapsedSec={Math.round(totalElapsedSec())}
            history={history()}
            careerDelta={careerDelta()}
            accent={accent()}
            compact={props.compact}
            onInspectChange={setAuditModalOpen}
            onNewRun={resetRun}
            onBackToDesk={() => props.onBackToDesk()}
          />
        }
      >
        <div
          class={
            props.compact
              ? 'flex min-h-0 flex-1 flex-col'
              : 'grid min-h-0 flex-1 grid-cols-12 gap-5 px-7 py-5'
          }
        >
          <div
            class={
              props.compact
                ? 'flex min-h-0 flex-1 flex-col gap-2 px-3 pt-2.5 pb-2'
                : 'col-span-8 flex min-h-0 flex-col gap-3'
            }
          >
            <Show
              when={!props.compact}
              fallback={
                <div class="space-y-1">
                  <div class="flex items-center justify-between gap-2 font-mono text-[11px] text-[#9b958a]">
                    <span class="truncate text-[#ded8cd]">{currentPr().author}</span>
                    <span class="shrink-0 text-emerald-300">{currentPr().checks}</span>
                  </div>
                  <div class="font-mono text-[15px] leading-snug font-semibold text-[#faf5ec]">
                    {currentPr().title}
                  </div>
                  <p class="line-clamp-2 font-sans text-[12.5px] leading-snug text-[#b8b2a7]">
                    {currentPr().summary}
                  </p>
                </div>
              }
            >
              <div class="truncate font-mono text-[19px] font-semibold text-[#faf5ec]">
                {currentPr().title}
              </div>
            </Show>
            <DiffViewer
              prId={currentPr().id}
              language={currentPr().language}
              files={currentPr().files}
              activeFileIdx={activeFileIdx()}
              focusedLineIdx={focusedLineIdx()}
              flagged={flagged()}
              locked={Boolean(result())}
              revealBugs={Boolean(result())}
              stamp={stamp()}
              scanResult={scanResult()}
              scorePop={scorePop()}
              isBoss={isBoss()}
              hotWindowRatio={hotWindowRatio()}
              hotWindowLeftSec={hotWindowLeftSec()}
              rushStreak={rushStreak()}
              compact={props.compact}
              followUpCommit={currentPr().followUpCommit}
              followUpNote={currentPr().followUpNote}
              accent={accent()}
              onSelectFile={(idx) => {
                setActiveFileIdx(idx);
                setFocusedLineIdx(null);
              }}
              onToggleFlag={toggleLineSelection}
            />
          </div>

          <ReviewSidebar
            pr={currentPr()}
            flagged={flagged()}
            result={result()}
            lastPoints={lastPoints()}
            scoreBreakdown={scoreBreakdown()}
            scanCharges={scanCharges()}
            maxScanCharges={MAX_SCAN_CHARGES}
            scanUsedOnPr={Boolean(scanResult())}
            rechargedScan={rechargedScan()}
            confidentArmed={confidentArmed()}
            compact={props.compact}
            accent={accent()}
            onScanDiff={activateScan}
            onToggleConfident={toggleConfident}
            onApprove={() => submitDecision('approve')}
            onReject={() => submitDecision('reject')}
            onNext={advancePr}
          />
        </div>

        <SlackToast
          ping={slackPing()}
          compact={props.compact}
          onDismiss={() => setSlackPing(null)}
        />
        <BossDiffBanner
          visible={showBossBanner()}
          prNumber={currentPr().prNumber}
          title={currentPr().title}
        />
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
