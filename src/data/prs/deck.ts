import { TIER_1_BUGGY } from './tier1Buggy';
import { TIER_1_CLEAN } from './tier1Clean';
import { TIER_2_BUGGY } from './tier2Buggy';
import { TIER_2_CLEAN } from './tier2Clean';
import { TIER_3_BUGGY } from './tier3Buggy';
import { TIER_3_CLEAN } from './tier3Clean';
import type { PullRequest, ScheduledPr } from './types';

const ALL_TS_PRS: PullRequest[] = [
  ...TIER_1_BUGGY,
  ...TIER_1_CLEAN,
  ...TIER_2_BUGGY,
  ...TIER_2_CLEAN,
  ...TIER_3_BUGGY,
  ...TIER_3_CLEAN,
];

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function drawUnique(pool: PullRequest[], used: Set<string>, count: number): PullRequest[] {
  const picked: PullRequest[] = [];
  for (const pr of shuffle(pool)) {
    if (!used.has(pr.id)) {
      used.add(pr.id);
      picked.push(pr);
      if (picked.length === count) break;
    }
  }
  return picked;
}

const RELEASE_DAYS = [1, 2, 3, 4, 5, 5] as const;

export function buildReleaseWeekDeck(): ScheduledPr[] {
  const used = new Set<string>();
  const picked: PullRequest[] = [
    ...drawUnique(TIER_1_BUGGY, used, 1),
    ...drawUnique(TIER_2_BUGGY, used, 1),
    ...drawUnique([...TIER_2_BUGGY, ...TIER_3_BUGGY], used, 1),
    ...drawUnique(TIER_3_BUGGY, used, 1),
    ...drawUnique([...TIER_1_CLEAN, ...TIER_2_CLEAN], used, 1),
    ...drawUnique([...TIER_2_CLEAN, ...TIER_3_CLEAN], used, 1),
  ];

  const ordered = [
    ...shuffle(picked.filter((pr) => pr.tier === 1)),
    ...shuffle(picked.filter((pr) => pr.tier === 2)),
    ...shuffle(picked.filter((pr) => pr.tier === 3)),
  ];

  return ordered.map((pr, idx) => ({
    ...pr,
    day: RELEASE_DAYS[idx] ?? 5,
    prNumber: 41 + idx,
  }));
}

export function buildEndlessDeck(lastId?: string, startNumber = 41): ScheduledPr[] {
  const deck = shuffle(ALL_TS_PRS);
  if (lastId && deck.length > 1 && deck[0].id === lastId) {
    [deck[0], deck[1]] = [deck[1], deck[0]];
  }
  return deck.map((pr, idx) => ({ ...pr, day: 0, prNumber: startNumber + idx }));
}
