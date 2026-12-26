import { createEffect, createSignal, onCleanup } from 'solid-js';
import { playKeyThock } from '../../lib/audio/foley';
import {
  buildShareUrl,
  copyScoreLink,
  copyShareText,
  openSharePopup,
  type SharePlatform,
  type ShareSummaryData,
} from '../../lib/share/formatShareText';
import {
  copyScorecardPng,
  downloadScorecardPng,
  renderScorecardBlob,
} from '../../lib/share/renderScorecardPng';

export interface ShareBarProps {
  data: ShareSummaryData;
  compact?: boolean;
}

export function ShareBar(props: ShareBarProps) {
  const [status, setStatus] = createSignal<string | null>(null);
  let cachedBlob: Blob | null = null;
  let clearTimer: number | undefined;

  createEffect(() => {
    const snapshot = props.data;
    let cancelled = false;
    cachedBlob = null;
    void renderScorecardBlob(snapshot)
      .then((blob) => {
        if (!cancelled) cachedBlob = blob;
      })
      .catch(() => {
        // Fallback path in handlePlatform handles lazy rendering/text fallback
      });
    onCleanup(() => {
      cancelled = true;
    });
  });

  const setTransientStatus = (msg: string) => {
    setStatus(msg);
    if (clearTimer !== undefined) {
      window.clearTimeout(clearTimer);
    }
    clearTimer = window.setTimeout(() => setStatus(null), 3200);
  };

  onCleanup(() => {
    if (clearTimer !== undefined) {
      window.clearTimeout(clearTimer);
    }
  });

  const handlePlatform = async (platform: SharePlatform) => {
    playKeyThock('click');
    // Start clipboard PNG write while page holds focus, open composer synchronously for zero popup blocking
    const pngCopy = cachedBlob ? copyScorecardPng(props.data, cachedBlob) : Promise.resolve(false);
    openSharePopup(buildShareUrl(platform, props.data));

    const copiedPng = await pngCopy;
    if (copiedPng) {
      setTransientStatus(props.compact ? 'PNG copied' : 'PNG copied · Ctrl+V');
      return;
    }
    const copiedText = await copyShareText(props.data);
    setTransientStatus(
      copiedText ? 'Text copied · Save PNG to attach' : 'Use PNG button to attach card',
    );
  };

  const handleCopyText = async () => {
    playKeyThock('click');
    const ok = await copyShareText(props.data);
    setTransientStatus(ok ? 'Text copied' : 'Clipboard unavailable');
  };

  const handleCopyLink = async () => {
    playKeyThock('click');
    const ok = await copyScoreLink(props.data);
    setTransientStatus(ok ? 'Link copied' : 'Clipboard unavailable');
  };

  const handleDownloadPng = async () => {
    playKeyThock('click');
    try {
      await downloadScorecardPng(props.data);
      setTransientStatus('PNG saved');
    } catch {
      setTransientStatus('PNG export failed');
    }
  };

  const btnClass =
    'flex cursor-pointer items-center gap-1.5 rounded border border-white/14 bg-white/[0.04] px-2.5 py-1.5 text-[#e6e0d5] transition hover:border-white/30 hover:bg-white/10 hover:text-white';

  return (
    <div class="mt-4">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] uppercase tracking-[0.14em] text-[#8e887e]">Share Scorecard</span>
        <span class="text-[11px] text-[#9b958a]">
          {status() ?? (props.compact ? 'Share or save card' : 'Copies PNG card · Ctrl+V')}
        </span>
      </div>

      <div class="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
        <button
          type="button"
          title="Post on X"
          aria-label="Post on X"
          onClick={() => handlePlatform('x')}
          class="flex cursor-pointer items-center justify-center rounded border border-white/14 bg-white/[0.04] px-3 py-1.5 text-[#e6e0d5] transition hover:border-white/30 hover:bg-white/10 hover:text-white"
        >
          <svg viewBox="0 0 24 24" class="h-[14px] w-[14px] fill-current" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </button>

        <button type="button" onClick={() => handlePlatform('linkedin')} class={btnClass}>
          <svg viewBox="0 0 24 24" class="h-[13px] w-[13px] fill-current" aria-hidden="true">
            <path d="M4.98 3.5a2.48 2.48 0 1 1 0 4.96 2.48 2.48 0 0 1 0-4.96M3 9h3.96v12H3zm7.48 0H14.3v1.64h.05c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.78 2.65 4.78 6.1V21h-3.96v-5.58c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.95V21H10.48z" />
          </svg>
          <span>LinkedIn</span>
        </button>

        <button type="button" onClick={() => handlePlatform('facebook')} class={btnClass}>
          <svg viewBox="0 0 24 24" class="h-[13px] w-[13px] fill-current" aria-hidden="true">
            <path d="M13.5 22v-8.8h2.95l.44-3.42H13.5V7.6c0-.99.27-1.66 1.7-1.66h1.82V2.88c-.32-.04-1.4-.13-2.66-.13-2.63 0-4.43 1.6-4.43 4.55v2.48H7v3.42h2.93V22z" />
          </svg>
          <span>Facebook</span>
        </button>

        <span class="mx-0.5 h-5 w-px bg-white/10" aria-hidden="true" />

        <button
          type="button"
          title="Copy shareable score link"
          onClick={() => handleCopyLink()}
          class={btnClass}
        >
          <span>Link</span>
        </button>

        <button
          type="button"
          title="Copy result text"
          onClick={() => handleCopyText()}
          class={btnClass}
        >
          <span>Text</span>
        </button>

        <button
          type="button"
          title="Download 1200x630 scorecard PNG"
          onClick={() => handleDownloadPng()}
          class={btnClass}
        >
          <span>PNG</span>
        </button>
      </div>
    </div>
  );
}
