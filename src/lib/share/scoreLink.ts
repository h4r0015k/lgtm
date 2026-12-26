import type { GameMode, LanguageId } from '../../types/setup';
import type { RunHistoryEntry } from '../reviewEngine';
import { DEFAULT_REVIEWER_NAME, sanitizeReviewerName } from '../reviewerProfile';

export interface ShareSummaryData {
  reviewerName: string;
  language: LanguageId;
  gameMode: GameMode;
  gradeLetter: string;
  gradeTitle: string;
  gradeNote: string;
  reviewed: number;
  correct: number;
  bugsCaught: number;
  strikesLeft: number;
  score: number;
  totalElapsedSec: number;
  history: RunHistoryEntry[];
  accent: string;
}

export interface SharedScorePayload {
  reviewerName?: string;
  language: LanguageId;
  gameMode: GameMode;
  score: number;
  correct: number;
  reviewed: number;
  bugsCaught: number;
  strikesLeft: number;
  totalElapsedSec: number;
  bits: boolean[];
}

export function getPublicGameUrl(): string | null {
  const configured = (import.meta.env.VITE_PUBLIC_URL ?? '').trim();
  if (configured.startsWith('https://') || configured.startsWith('http://')) {
    return `${configured.replace(/\/+$/, '')}/`;
  }
  if (typeof window !== 'undefined') {
    const { protocol, hostname, origin, pathname } = window.location;
    if (protocol === 'https:' && hostname !== 'localhost' && hostname !== '127.0.0.1') {
      const cleanPath = pathname.replace(/\/+$/, '');
      return `${origin}${cleanPath}/`;
    }
  }
  return null;
}

const clampInt = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)));

function encodeScoreParam(data: ShareSummaryData): string {
  const modeChar = data.gameMode === 'release' ? 'r' : 'e';
  const score = clampInt(data.score, 100000);
  const reviewed = Math.max(1, clampInt(data.reviewed, 200));
  const correct = clampInt(data.correct, reviewed);
  const bugsCaught = clampInt(data.bugsCaught, correct);
  const strikesLeft = clampInt(data.strikesLeft, 3);
  const totalElapsedSec = clampInt(data.totalElapsedSec, 86400);
  const bits = data.history
    .slice(0, 24)
    .map((h) => (h.correct ? '1' : '0'))
    .join('');
  return `${modeChar}.${score}.${correct}.${reviewed}.${bugsCaught}.${strikesLeft}.${totalElapsedSec}.${bits}`;
}

function encodeLanguageParam(language: LanguageId): string | null {
  if (language === 'go') return 'go';
  if (language === 'python') return 'py';
  return null;
}

function decodeLanguageParam(raw: string | null): LanguageId {
  if (raw === 'go') return 'go';
  if (raw === 'py' || raw === 'python') return 'python';
  return 'ts';
}

export function buildScoreShareUrl(data: ShareSummaryData): string {
  const publicUrl = getPublicGameUrl();
  const base =
    publicUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname.replace(/\/+$/, '')}/`
      : '');
  const langToken = encodeLanguageParam(data.language);
  const langQuery = langToken ? `&l=${langToken}` : '';
  const cleanName = sanitizeReviewerName(data.reviewerName ?? '');
  const nameQuery =
    cleanName && cleanName.toLowerCase() !== DEFAULT_REVIEWER_NAME
      ? `&n=${encodeURIComponent(cleanName)}`
      : '';
  return `${base}?r=${encodeScoreParam(data)}${langQuery}${nameQuery}`;
}

const SCORE_PARAM_RE = /^[re]\.\d+\.\d+\.\d+\.\d+\.[0-3]\.\d+\.[01]{0,24}$/;

export function decodeScoreFromSearch(search: string): SharedScorePayload | null {
  const params = new URLSearchParams(search);
  const raw = params.get('r');
  if (!raw || !SCORE_PARAM_RE.test(raw)) return null;

  const [modeChar, scoreStr, correctStr, reviewedStr, bugsStr, strikesStr, timeStr, bitStr] =
    raw.split('.');
  const score = Number(scoreStr);
  const correct = Number(correctStr);
  const reviewed = Number(reviewedStr);
  const bugsCaught = Number(bugsStr);
  const strikesLeft = Number(strikesStr);
  const totalElapsedSec = Number(timeStr);

  if (
    !Number.isSafeInteger(score) ||
    !Number.isSafeInteger(correct) ||
    !Number.isSafeInteger(reviewed) ||
    !Number.isSafeInteger(bugsCaught) ||
    !Number.isSafeInteger(strikesLeft) ||
    !Number.isSafeInteger(totalElapsedSec)
  ) {
    return null;
  }
  if (
    reviewed < 1 ||
    reviewed > 200 ||
    correct > reviewed ||
    bugsCaught > correct ||
    score > 100000 ||
    totalElapsedSec > 86400
  ) {
    return null;
  }

  const rawName = params.get('n');
  const reviewerName = rawName ? sanitizeReviewerName(rawName) : '';
  const language = decodeLanguageParam(params.get('l'));

  return {
    reviewerName: reviewerName || undefined,
    language,
    gameMode: modeChar === 'r' ? 'release' : 'endless',
    score,
    correct,
    reviewed,
    bugsCaught,
    strikesLeft,
    totalElapsedSec,
    bits: bitStr.split('').map((ch) => ch === '1'),
  };
}

export function clearScoreQueryParam(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has('r') && !url.searchParams.has('n') && !url.searchParams.has('l')) return;
  url.searchParams.delete('r');
  url.searchParams.delete('n');
  url.searchParams.delete('l');
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}
