import { getLanguageMeta } from '../../types/setup';
import { formatDuration } from '../reviewEngine';
import { getPublicGameUrl, type ShareSummaryData } from './formatShareText';

const CARD_W = 1200;
const CARD_H = 630;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}

async function renderScorecardCanvas(data: ShareSummaryData): Promise<HTMLCanvasElement> {
  try {
    await document.fonts?.ready;
  } catch {
    // Font loading fallback is safe
  }

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create 2D canvas context');

  const accentColor = data.strikesLeft > 0 ? data.accent : '#b43b3b';
  const accuracy = data.reviewed > 0 ? Math.round((data.correct / data.reviewed) * 100) : 0;
  const avgSec =
    data.history.length > 0
      ? (data.history.reduce((sum, entry) => sum + entry.elapsedSec, 0) / data.history.length).toFixed(1)
      : '0.0';

  // Outer matte surface with faint 24px blueprint dot cadence
  ctx.fillStyle = '#101115';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let gx = 16; gx < CARD_W; gx += 24) {
    for (let gy = 16; gy < CARD_H; gy += 24) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  // Clean inner editorial release sheet
  drawRoundedRect(ctx, 42, 42, 1116, 546, 14);
  ctx.fillStyle = '#16181d';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.stroke();

  // Top accent stripe clipped cleanly to card corner radius
  ctx.save();
  drawRoundedRect(ctx, 42, 42, 1116, 546, 14);
  ctx.clip();
  ctx.fillStyle = accentColor;
  ctx.fillRect(42, 42, 1116, 4);
  ctx.restore();

  // Top ticket bar
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 28px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#faf5ec';
  ctx.fillText('LGTM?', 86, 98);

  const langSlug = getLanguageMeta(data.language).short.toLowerCase();
  const leftTag =
    data.gameMode === 'release'
      ? `prod-core · release-week · ${langSlug}`
      : `prod-core · endless-shift · ${langSlug}`;
  ctx.font = '500 17px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#8e887e';
  ctx.fillText(leftTag, 198, 97);

  const reviewerLabel = (data.reviewerName || 'dev').toUpperCase();
  ctx.textAlign = 'right';
  ctx.fillText(`${reviewerLabel} · FRI 5:00 PM`, 1114, 97);
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(86, 122, 1028, 1);

  // Hero grade block
  drawRoundedRect(ctx, 86, 158, 120, 120, 10);
  ctx.fillStyle = accentColor;
  ctx.fill();

  ctx.font = '600 68px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(data.gradeLetter, 146, 221);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 42px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#faf5ec';
  ctx.fillText(data.gradeTitle, 236, 200);

  ctx.font = '400 21px "IBM Plex Sans", sans-serif';
  ctx.fillStyle = '#b8b2a6';
  ctx.fillText(data.gradeNote, 236, 236);

  ctx.font = '500 16px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#8e887e';
  ctx.fillText(
    `${data.correct} of ${data.reviewed} clean · ${data.bugsCaught} AI bugs caught · ${data.strikesLeft}/3 prod left`,
    236,
    270,
  );

  // Visual PR Run Strip
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#7f796f';
  ctx.fillText('RUN DIFFS', 86, 320);

  const items = data.history.slice(0, 20);
  const barW = items.length <= 6 ? 72 : items.length <= 12 ? 42 : 30;
  const barH = items.length <= 6 ? 18 : items.length <= 12 ? 16 : 14;
  const barGap = items.length <= 6 ? 12 : items.length <= 12 ? 10 : 8;
  items.forEach((entry, i) => {
    const x = 86 + i * (barW + barGap);
    drawRoundedRect(ctx, x, 336, barW, barH, 3);
    ctx.fillStyle = entry.correct ? '#34d399' : '#f43f5e';
    ctx.fill();
  });

  // 4-column telemetry strip with hairline separators
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(86, 386, 1028, 1);
  ctx.fillRect(86, 496, 1028, 1);

  const metrics = [
    { label: 'SCORE', value: data.score.toLocaleString() },
    { label: 'ACCURACY', value: `${accuracy}%` },
    { label: 'SHIFT TIME', value: formatDuration(data.totalElapsedSec) },
    { label: 'AVG / PR', value: `${avgSec}s` },
  ];
  const colW = 1028 / 4;
  metrics.forEach((m, i) => {
    const colX = 86 + i * colW;
    if (i > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(colX - 20, 404, 1, 74);
    }
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#8e887e';
    ctx.fillText(m.label, colX, 424);

    ctx.font = '600 34px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#faf5ec';
    ctx.fillText(m.value, colX, 470);
  });

  // Footer attribution + double-bordered angled rubber stamp
  const publicUrl = getPublicGameUrl();
  const footerText = publicUrl ? publicUrl.replace(/^https?:\/\//, '') : 'LGTM? · AI PR REVIEW GAME';
  ctx.font = '500 15px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#7d776d';
  ctx.fillText(footerText, 86, 548);

  const stampText = data.strikesLeft > 0 ? 'SHIPPED' : 'ROLLED BACK';
  const stampColor = data.strikesLeft > 0 ? '#34d399' : '#fb7185';
  const stampBg = data.strikesLeft > 0 ? 'rgba(6, 78, 59, 0.36)' : 'rgba(76, 5, 25, 0.42)';

  ctx.save();
  ctx.translate(1022, 540);
  ctx.rotate((-5 * Math.PI) / 180);
  ctx.globalAlpha = 0.9;
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  const textWidth = ctx.measureText(stampText).width;
  const boxW = textWidth + 36;
  const boxH = 42;

  drawRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 5);
  ctx.fillStyle = stampBg;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = stampColor;
  ctx.stroke();

  drawRoundedRect(ctx, -boxW / 2 + 4, -boxH / 2 + 4, boxW - 8, boxH - 8, 3);
  ctx.lineWidth = 1;
  ctx.strokeStyle = stampColor;
  ctx.stroke();

  ctx.fillStyle = stampColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stampText, 0, 1);
  ctx.restore();

  return canvas;
}

export async function renderScorecardBlob(data: ShareSummaryData): Promise<Blob> {
  const canvas = await renderScorecardCanvas(data);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode scorecard PNG'));
    }, 'image/png');
  });
}

export async function copyScorecardPng(
  data: ShareSummaryData,
  preRenderedBlob?: Blob | null,
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    const blob = preRenderedBlob ?? (await renderScorecardBlob(data));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function downloadScorecardPng(data: ShareSummaryData): Promise<void> {
  const blob = await renderScorecardBlob(data);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const langTag = getLanguageMeta(data.language).short.toLowerCase();
  link.download = `lgtm-scorecard-${langTag}-${data.gradeLetter.toLowerCase()}-${data.score}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
