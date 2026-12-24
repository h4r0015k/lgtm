import type { ScheduledPr } from '../data/prs/types';

const BEST_ENDLESS_KEY = 'lgtm:bestEndless';
const BEST_RELEASE_SCORE_KEY = 'lgtm:bestReleaseScore';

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
}

export function formatDuration(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function computeReviewPoints(
  correct: boolean,
  elapsedSec: number,
  streak: number,
): number {
  if (!correct) return 0;
  // Full +80 speed bonus up to 10s, tapering smoothly to 0 at 90s (never penalizes careful reads)
  const speedRatio = Math.max(0, 1 - Math.max(0, elapsedSec - 10) / 80);
  const speedBonus = Math.round(speedRatio * 80);
  const streakBonus = Math.min(100, streak * 20);
  return 100 + speedBonus + streakBonus;
}

export function evaluateDecision(
  pr: ScheduledPr,
  action: 'approve' | 'reject',
  flagged: FlaggedLine | null,
): ReviewResult {
  if (action === 'approve') {
    if (pr.verdict === 'approve') {
      return {
        kind: 'merged_clean',
        correct: true,
        strikeLost: false,
        headline: 'Merged Clean',
        detail: pr.postMortem,
      };
    }
    return {
      kind: 'prod_incident',
      correct: false,
      strikeLost: true,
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
      headline: 'Bug Caught',
      detail: pr.postMortem,
    };
  }

  return {
    kind: 'wrong_line',
    correct: false,
    strikeLost: true,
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

export function readBestEndless(): number {
  const raw = Number(localStorage.getItem(BEST_ENDLESS_KEY));
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

export function saveBestEndless(score: number): number {
  const best = Math.max(score, readBestEndless());
  localStorage.setItem(BEST_ENDLESS_KEY, String(best));
  return best;
}

export function readBestReleaseScore(): number {
  const raw = Number(localStorage.getItem(BEST_RELEASE_SCORE_KEY));
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
}

export function saveBestReleaseScore(score: number): number {
  const best = Math.max(score, readBestReleaseScore());
  localStorage.setItem(BEST_RELEASE_SCORE_KEY, String(best));
  return best;
}
