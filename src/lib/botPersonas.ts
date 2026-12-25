import type { ScheduledPr } from '../data/prs/types';

export interface BotPersonaView {
  color: string;
  onCaught: string;
  onSlipped: string;
  onClean: string;
  onFalseBlock: string;
}

interface PersonaTemplate {
  color: string;
  caught: string[];
  slipped: string[];
  clean: string[];
  falseBlock: string[];
}

const PERSONAS: Record<string, PersonaTemplate> = {
  'claude-bot': {
    color: '#d97757',
    caught: [
      "You're absolutely right — pushing a fix now.",
      'Missed that boundary condition on the first pass. Updating branch.',
    ],
    slipped: [
      'Merged to main — watching rollout.',
      'Shipped cleanly! Wait — why is Sentry paging?',
    ],
    clean: ['Merged! Have a quiet Friday.', 'Pipeline is green on main.'],
    falseBlock: [
      'Wait, look again — that guard actually handles it cleanly.',
      'False alarm on that line — still aiming to land before 5.',
    ],
  },
  'codex-dev': {
    color: '#7aa2f7',
    caught: [
      'Good catch. Rewriting that branch before re-running CI.',
      'Valid concern — addressing that edge case now.',
    ],
    slipped: [
      'Merged to main — monitoring prod error rate.',
      'Landed! Check #incidents just in case.',
    ],
    clean: ['Landed on main with zero alerts.', 'Clean merge, moving to the next diff.'],
    falseBlock: [
      'That invariant is guaranteed upstream — safe to ship.',
      'No regression there; caller already validates that input.',
    ],
  },
  'copilot-swe': {
    color: '#5b8fd9',
    caught: [
      'Good spot — adjusting that call site now.',
      'Subtle edge case. Reworking that check.',
    ],
    slipped: [
      'Merged to main! Wait... error rate just spiked.',
      'Merged — staging looked quiet, checking prod logs.',
    ],
    clean: ['Shipped! Zero issues on staging.', 'One fewer item in the Friday queue.'],
    falseBlock: [
      'Actually that line matches the spec — safe to ship.',
      'Double-checked that invariant; it holds here.',
    ],
  },
  'cursor-agent': {
    color: '#52b788',
    caught: [
      'Nice catch — fixing that assumption right away.',
      'Missed that failure mode. Good eye.',
    ],
    slipped: [
      'Shipped in 3s! Hold on, rollback bot is pinging.',
      'Auto-merged! Why is PagerDuty firing?',
    ],
    clean: ['Landed smoothly.', 'Clean merge! Moving on.'],
    falseBlock: [
      'No bug there — the caller already validates that path.',
      'That behavior is intentional; unblocking for release.',
    ],
  },
};

const FALLBACK_PERSONA: PersonaTemplate = {
  color: '#8f96a3',
  caught: ['Good catch — updating PR now.'],
  slipped: ['Merged to main — watching prod graphs.'],
  clean: ['Merged cleanly!'],
  falseBlock: ['Wait — that code was actually safe.'],
};

function pick(arr: string[], seed: number): string {
  return arr[Math.abs(seed) % arr.length];
}

export function getBotPersona(author: string, prNumber: number): BotPersonaView {
  const tpl = PERSONAS[author] ?? FALLBACK_PERSONA;
  return {
    color: tpl.color,
    onCaught: pick(tpl.caught, prNumber + 1),
    onSlipped: pick(tpl.slipped, prNumber),
    onClean: pick(tpl.clean, prNumber),
    onFalseBlock: pick(tpl.falseBlock, prNumber),
  };
}

export interface SlackPing {
  id: number;
  channel: string;
  sender: string;
  text: string;
  tone: 'info' | 'warn' | 'good' | 'danger';
}

export function getFollowUpSlackPing(pr: ScheduledPr): SlackPing | null {
  if (pr.round !== 2) return null;
  const hash = pr.followUpCommit ?? 'fix';
  const note = pr.followUpNote ?? 'addressed review feedback';
  return {
    id: Date.now(),
    channel: '#release',
    sender: pr.author,
    text: `Pushed ${hash} to #${pr.prNumber} — "${note}"`,
    tone: 'info',
  };
}

export function getMidReviewSlackPing(
  pr: ScheduledPr,
  prIndex: number,
  isBoss: boolean,
): SlackPing | null {
  if (pr.round === 2) return null;
  if (isBoss) {
    return {
      id: Date.now(),
      channel: '#release',
      sender: 'maya',
      text: `4:58 PM — freeze in 2m. Final diff (#${pr.prNumber}), check every line.`,
      tone: 'warn',
    };
  }
  if (prIndex === 1) {
    return {
      id: Date.now(),
      channel: '#release',
      sender: 'priya (PM)',
      text: `Enterprise demo starts in 10m — any chance #${pr.prNumber} can get a quick LGTM?`,
      tone: 'warn',
    };
  }
  if (prIndex === 3) {
    return {
      id: Date.now(),
      channel: '#ci-bot',
      sender: 'github-actions',
      text: `Checks green (${pr.checks}) on #${pr.prNumber} — auto-merge ready once approved.`,
      tone: 'info',
    };
  }
  return null;
}
