import { onCleanup, onMount } from 'solid-js';

export interface ReviewHotkeyHandlers {
  isConfirmExitOpen: () => boolean;
  isFinished: () => boolean;
  isSubModalOpen?: () => boolean;
  hasResult: () => boolean;
  canCycleFiles: () => boolean;
  canReject: () => boolean;
  canScan: () => boolean;
  onCancelExit: () => void;
  onConfirmExit: () => void;
  onRequestExit: () => void;
  onNextPr: () => void;
  onMoveFocus: (delta: -1 | 1) => void;
  onToggleFlag: () => void;
  onCycleFile: () => void;
  onScanDiff: () => void;
  onToggleConfident: () => void;
  onApprove: () => void;
  onReject: () => void;
}

export function registerReviewHotkeys(handlers: ReviewHotkeyHandlers): void {
  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (handlers.isConfirmExitOpen()) {
        if (e.key === 'Escape') {
          e.preventDefault();
          handlers.onCancelExit();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handlers.onConfirmExit();
        }
        return;
      }
      if (handlers.isFinished()) {
        if (e.key === 'Escape' && !handlers.isSubModalOpen?.()) handlers.onConfirmExit();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        handlers.onRequestExit();
        return;
      }
      if (handlers.hasResult()) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handlers.onNextPr();
        }
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        handlers.onMoveFocus(1);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        handlers.onMoveFocus(-1);
      } else if (e.key === ' ' || e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        handlers.onToggleFlag();
      } else if (e.key === 'Tab' && handlers.canCycleFiles()) {
        e.preventDefault();
        handlers.onCycleFile();
      } else if ((e.key === 's' || e.key === 'S') && handlers.canScan()) {
        e.preventDefault();
        handlers.onScanDiff();
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handlers.onToggleConfident();
      } else if (e.key === 'a' || e.key === 'A') {
        handlers.onApprove();
      } else if ((e.key === 'r' || e.key === 'R') && handlers.canReject()) {
        handlers.onReject();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    onCleanup(() => window.removeEventListener('keydown', onKeyDown));
  });
}
