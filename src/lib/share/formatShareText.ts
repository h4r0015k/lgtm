import { getLanguageMeta } from '../../types/setup';
import { formatDuration, type RunHistoryEntry } from '../reviewEngine';
import {
  buildScoreShareUrl,
  getPublicGameUrl,
  type ShareSummaryData,
} from './scoreLink';

export type { ShareSummaryData } from './scoreLink';
export { getPublicGameUrl } from './scoreLink';

export type SharePlatform = 'x' | 'linkedin' | 'facebook';

function buildResultStrip(history: RunHistoryEntry[]): string {
  const glyphs = history.slice(0, 24).map((h) => (h.correct ? '🟩' : '🟥'));
  if (glyphs.length === 0) return '';
  if (glyphs.length <= 12) return glyphs.join('');
  return `${glyphs.slice(0, 12).join('')}\n${glyphs.slice(12).join('')}`;
}

export function buildShareText(data: ShareSummaryData): string {
  const accuracy = data.reviewed > 0 ? Math.round((data.correct / data.reviewed) * 100) : 0;
  const langShort = getLanguageMeta(data.language).short;
  const modeLabel =
    data.gameMode === 'release' ? `Release Week (${langShort})` : `Endless Shift (${langShort})`;
  const hasCustomName = Boolean(
    data.reviewerName && data.reviewerName.trim().toLowerCase() !== 'dev',
  );
  const header = hasCustomName ? `LGTM? — ${modeLabel} · ${data.reviewerName}` : `LGTM? — ${modeLabel}`;
  const lines = [
    header,
    `Grade ${data.gradeLetter} · ${data.gradeTitle}`,
    `${data.score.toLocaleString()} pts · ${data.correct}/${data.reviewed} (${accuracy}%) · ${formatDuration(data.totalElapsedSec)} · ${data.bugsCaught} bugs caught`,
  ];

  const strip = buildResultStrip(data.history);
  if (strip) {
    lines.push('', strip);
  }

  if (getPublicGameUrl()) {
    lines.push('', buildScoreShareUrl(data));
  }

  return lines.join('\n');
}

export function buildShareUrl(platform: SharePlatform, data: ShareSummaryData): string {
  const text = buildShareText(data);
  if (platform === 'x') {
    return `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
  }
  if (platform === 'linkedin') {
    return `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;
  }
  if (getPublicGameUrl()) {
    const scoreUrl = buildScoreShareUrl(data);
    return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(scoreUrl)}&quote=${encodeURIComponent(text)}`;
  }
  return 'https://www.facebook.com/';
}

async function copyPlainText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below on non-HTTPS or unfocused origins
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    area.style.top = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function copyShareText(data: ShareSummaryData): Promise<boolean> {
  return copyPlainText(buildShareText(data));
}

export function copyScoreLink(data: ShareSummaryData): Promise<boolean> {
  return copyPlainText(buildScoreShareUrl(data));
}

export function openSharePopup(url: string): void {
  if (typeof window === 'undefined') return;
  window.open(url, '_blank', 'width=620,height=680,noopener,noreferrer');
}
