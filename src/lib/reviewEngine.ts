import type { PrTier, ScheduledPr } from '../data/prs/types';
import type { LanguageId } from '../types/setup';

const BEST_ENDLESS_KEY = 'lgtm:bestEndless';
const BEST_RELEASE_SCORE_KEY = 'lgtm:bestReleaseScore';

function scopedKey(baseKey: string, language: LanguageId = 'ts'): string {
  return language === 'ts' ? baseKey : `${baseKey}:${language}`;
}

export interface FlaggedLine {
  fileIdx: number;
  lineIdx: number;
  lineNum: number;
}

export type ReviewOutcomeKind =
  | 'merged_clean'
  | 'bug_caught'
  | 'prod_incident'
  | 'false_block'
  | 'wrong_line';

export interface ReviewResult {
  kind: ReviewOutcomeKind;
  correct: boolean;
  strikeLost: boolean;
  strikesDelta: number;
  headline: string;
  detail: string;
  fallout?: string;
}

export interface RunHistoryEntry {
  prNumber: number;
  title: string;
  correct: boolean;
  outcome: ReviewOutcomeKind;
  elapsedSec: number;
  points: number;
  confident?: boolean;
  isBoss?: boolean;
  pr?: ScheduledPr;
  flagged?: FlaggedLine | null;
  detail?: string;
  fallout?: string;
  round?: 1 | 2;
  round2Kind?: 'fixed' | 'fake_fix';
}

export interface ScoreBreakdown {
  total: number;
  base: number;
  rushBonus: number;
  rushStreak: number;
  sniperBonus: number;
  fakeFixBonus: number;
  comboMultiplier: number;
  confident: boolean;
  isBoss: boolean;
}

export interface ScanResult {
  found: boolean;
  fileIdx: number;
  startIdx: number;
  endIdx: number;
  startLineNum: number;
  endLineNum: number;
}

export function formatDuration(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getComboMultiplier(streak: number): number {
  if (streak >= 4) return 2.0;
  if (streak >= 3) return 1.5;
  if (streak >= 2) return 1.25;
  return 1.0;
}

export function getHotWindowSec(tier: PrTier, isBoss = false): number {
  if (isBoss || tier === 3) return 25;
  if (tier === 2) return 20;
  return 15;
}

export function getSpeedComboBonus(rushStreak: number): number {
  if (rushStreak >= 3) return 80;
  if (rushStreak === 2) return 50;
  if (rushStreak === 1) return 25;
  return 0;
}

export function getSpeedComboLabel(rushStreak: number): string | null {
  if (rushStreak >= 3) return 'In The Zone';
  if (rushStreak === 2) return 'Quickdraw';
  if (rushStreak === 1) return 'Fast';
  return null;
}

export function computeScoreBreakdown(
  correct: boolean,
  streak: number,
  opts?: {
    confident?: boolean;
    isBoss?: boolean;
    firstClickSniper?: boolean;
    caughtFakeFix?: boolean;
    rushStreak?: number;
  },
): ScoreBreakdown {
  const confident = Boolean(opts?.confident);
  const isBoss = Boolean(opts?.isBoss);
  if (!correct) {
    return {
      total: 0,
      base: 0,
      rushBonus: 0,
      rushStreak: 0,
      sniperBonus: 0,
      fakeFixBonus: 0,
      comboMultiplier: 1.0,
      confident,
      isBoss,
    };
  }
  const base = 100;
  const rushStreak = Math.max(0, Math.floor(opts?.rushStreak ?? 0));
  const rushBonus = getSpeedComboBonus(rushStreak);
  const sniperBonus = opts?.firstClickSniper ? 30 : 0;
  const fakeFixBonus = opts?.caughtFakeFix ? 60 : 0;
  const comboMultiplier = getComboMultiplier(streak);
  let total = Math.round((base + rushBonus + sniperBonus + fakeFixBonus) * comboMultiplier);
  if (confident) total *= 2;
  if (isBoss) total = Math.round(total * 1.5);
  return {
    total,
    base,
    rushBonus,
    rushStreak,
    sniperBonus,
    fakeFixBonus,
    comboMultiplier,
    confident,
    isBoss,
  };
}

export function computeProdUptime(
  strikesLeft: number,
): { label: string; tone: 'ok' | 'warn' | 'critical' | 'down' } {
  if (strikesLeft >= 3) return { label: '99.99%', tone: 'ok' };
  if (strikesLeft === 2) return { label: '97.42%', tone: 'warn' };
  if (strikesLeft === 1) return { label: '91.08%', tone: 'critical' };
  return { label: 'OFFLINE', tone: 'down' };
}

export function computeReleaseClock(
  prIndex: number,
  prElapsedSec: number,
  deckLength = 6,
): string {
  const preBossSlots = [
    { day: 'MON', hour: 11, min: 20 },
    { day: 'TUE', hour: 2, min: 15 },
    { day: 'WED', hour: 3, min: 40 },
    { day: 'THU', hour: 4, min: 10 },
    { day: 'FRI', hour: 4, min: 42 },
  ];
  const bossIdx = Math.max(1, deckLength - 1);
  const isBossSlot = prIndex >= bossIdx;
  const preIdx = Math.min(
    preBossSlots.length - 1,
    Math.floor((Math.max(0, prIndex) * preBossSlots.length) / bossIdx),
  );
  const slot = isBossSlot ? { day: 'FRI', hour: 4, min: 58 } : preBossSlots[preIdx];
  const extraMin = isBossSlot ? Math.floor(Math.max(0, prElapsedSec) / 45) : 0;
  let hour = slot.hour;
  let totalMin = slot.min + extraMin;
  if (hour === 11 && totalMin >= 60) {
    hour = 12;
    totalMin %= 60;
  } else if (hour === 4 && totalMin >= 60) {
    hour = 5;
    totalMin = Math.min(9, totalMin % 60);
  }
  const suffix = hour === 11 ? 'AM' : 'PM';
  return `${slot.day} ${hour}:${String(totalMin).padStart(2, '0')} ${suffix}`;
}

export function computeScanWindow(pr: ScheduledPr, activeFileIdx: number): ScanResult {
  const pickTarget = (): { fileIdx: number; lineIdx: number } => {
    if (pr.verdict === 'reject') {
      for (let i = 0; i < pr.files.length; i++) {
        const idx = pr.files[i].lines.findIndex((l) => l.isBugLine && l.kind === 'add');
        if (idx !== -1) return { fileIdx: i, lineIdx: idx };
      }
      for (let i = 0; i < pr.files.length; i++) {
        const idx = pr.files[i].lines.findIndex((l) => l.isBugLine);
        if (idx !== -1) return { fileIdx: i, lineIdx: idx };
      }
    }

    let bestCleanIdx = -1;
    let bestCleanLineIdx = 0;
    let bestAddCount = 0;
    let bestTotalLines = -1;
    for (let i = 0; i < pr.files.length; i++) {
      const addIndices = pr.files[i].lines
        .map((l, idx) => (l.kind === 'add' ? idx : -1))
        .filter((idx) => idx >= 0);
      const total = pr.files[i].lines.length;
      if (
        addIndices.length > 0 &&
        (addIndices.length > bestAddCount ||
          (addIndices.length === bestAddCount && total > bestTotalLines))
      ) {
        bestCleanIdx = i;
        bestCleanLineIdx = addIndices[Math.floor(addIndices.length / 2)];
        bestAddCount = addIndices.length;
        bestTotalLines = total;
      }
    }
    if (bestCleanIdx !== -1) {
      return { fileIdx: bestCleanIdx, lineIdx: bestCleanLineIdx };
    }

    const fallbackFile = pr.files[activeFileIdx] ? activeFileIdx : 0;
    const len = pr.files[fallbackFile]?.lines.length ?? 0;
    return { fileIdx: fallbackFile, lineIdx: Math.floor(len / 2) };
  };

  const { fileIdx, lineIdx } = pickTarget();
  const lines = pr.files[fileIdx]?.lines ?? [];
  if (lines.length === 0) {
    return {
      found: false,
      fileIdx: activeFileIdx,
      startIdx: -1,
      endIdx: -1,
      startLineNum: 0,
      endLineNum: 0,
    };
  }

  const startIdx = Math.max(0, Math.min(lineIdx - 1, Math.max(0, lines.length - 3)));
  const endIdx = Math.min(lines.length - 1, startIdx + 2);
  const windowNums = lines.slice(startIdx, endIdx + 1).map((l) => l.num);
  return {
    found: true,
    fileIdx,
    startIdx,
    endIdx,
    startLineNum: Math.min(...windowNums),
    endLineNum: Math.max(...windowNums),
  };
}

export function evaluateDecision(
  pr: ScheduledPr,
  action: 'approve' | 'reject',
  flagged: FlaggedLine | null,
  confident = false,
): ReviewResult {
  const penalty = confident ? 2 : 1;

  if (action === 'approve') {
    if (pr.verdict === 'approve') {
      return {
        kind: 'merged_clean',
        correct: true,
        strikeLost: false,
        strikesDelta: 0,
        headline: 'Merged Clean',
        detail: pr.postMortem,
      };
    }
    return {
      kind: 'prod_incident',
      correct: false,
      strikeLost: true,
      strikesDelta: penalty,
      headline: 'Prod Incident',
      detail: pr.postMortem,
      fallout: pr.fallout,
    };
  }

  if (pr.verdict === 'approve') {
    return {
      kind: 'false_block',
      correct: false,
      strikeLost: true,
      strikesDelta: penalty,
      headline: 'False Block',
      detail: pr.postMortem,
      fallout: pr.fallout,
    };
  }

  const targetLine = flagged ? pr.files[flagged.fileIdx]?.lines[flagged.lineIdx] : undefined;
  if (targetLine?.isBugLine) {
    return {
      kind: 'bug_caught',
      correct: true,
      strikeLost: false,
      strikesDelta: 0,
      headline: 'Bug Caught',
      detail: pr.postMortem,
    };
  }

  return {
    kind: 'wrong_line',
    correct: false,
    strikeLost: true,
    strikesDelta: penalty,
    headline: 'Missed the Root Line',
    detail: pr.postMortem,
    fallout: 'Flagged the wrong line — the actual bug slipped past review.',
  };
}

export function computeGrade(
  correct: number,
  total: number,
  strikesLeft: number,
): { letter: string; title: string; note: string } {
  if (strikesLeft <= 0) {
    return {
      letter: 'F',
      title: 'Friday Rollback',
      note: 'Three prod hits before 5 PM. Deploy frozen.',
    };
  }
  const ratio = total > 0 ? correct / total : 0;
  if (ratio >= 0.92 && strikesLeft === 3) {
    return {
      letter: 'S',
      title: 'Merge Gatekeeper',
      note: 'Zero rollbacks. Pager stayed silent all weekend.',
    };
  }
  if (ratio >= 0.8) {
    return {
      letter: 'A',
      title: 'Trusted Approver',
      note: 'Prod held. Only one Slack thread to explain on Monday.',
    };
  }
  if (ratio >= 0.65) {
    return {
      letter: 'B',
      title: 'Shipped at 4:58 PM',
      note: 'Build went green. On-call is watching the graphs.',
    };
  }
  return {
    letter: 'C',
    title: 'Hotfix Monday',
    note: 'Deploy finished, mostly. Incident channel is open.',
  };
}

export function readBestEndless(language: LanguageId = 'ts'): number {
  const raw = Number(localStorage.getItem(scopedKey(BEST_ENDLESS_KEY, language)));
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

export function saveBestEndless(score: number, language: LanguageId = 'ts'): number {
  const best = Math.max(score, readBestEndless(language));
  localStorage.setItem(scopedKey(BEST_ENDLESS_KEY, language), String(best));
  return best;
}

export function readBestReleaseScore(language: LanguageId = 'ts'): number {
  const raw = Number(localStorage.getItem(scopedKey(BEST_RELEASE_SCORE_KEY, language)));
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

export function saveBestReleaseScore(score: number, language: LanguageId = 'ts'): number {
  const best = Math.max(score, readBestReleaseScore(language));
  localStorage.setItem(scopedKey(BEST_RELEASE_SCORE_KEY, language), String(best));
  return best;
}
