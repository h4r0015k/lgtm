import { TIER_1_PRS } from './tier1';
import { TIER_2_PRS } from './tier2';
import { TIER_3_PRS } from './tier3';
import type { PrScenario, PullRequest, ScheduledPr } from './types';

export type VariantKey = 'buggy' | 'clean' | 'fakeFix';

export const ALL_SCENARIOS: PrScenario[] = [
  ...TIER_1_PRS,
  ...TIER_2_PRS,
  ...TIER_3_PRS,
];

const SCENARIO_BY_ID = new Map<string, PrScenario>(ALL_SCENARIOS.map((s) => [s.id, s]));

export function materializeScenario(scenario: PrScenario, key: VariantKey): PullRequest {
  const variant =
    key === 'fakeFix' && scenario.fakeFix
      ? scenario.fakeFix
      : key === 'clean'
        ? scenario.clean
        : scenario.buggy;

  return {
    id: `${scenario.id}:${key}`,
    scenarioId: scenario.id,
    tier: scenario.tier,
    title: variant.title ?? scenario.title,
    author: scenario.author,
    branch: scenario.branch,
    summary: variant.summary ?? scenario.summary,
    checks: variant.checks ?? scenario.checks,
    files: variant.files,
    verdict: variant.verdict,
    category: variant.category,
    postMortem: variant.postMortem,
    fallout: variant.fallout,
  };
}

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function drawScenarios(pool: PrScenario[], used: Set<string>, count: number): PrScenario[] {
  const picked: PrScenario[] = [];
  for (const scenario of shuffle(pool)) {
    if (!used.has(scenario.id)) {
      used.add(scenario.id);
      picked.push(scenario);
      if (picked.length === count) break;
    }
  }
  return picked;
}

const BUGGY_COUNT_CHOICES = [2, 3, 3, 4, 4, 5] as const;
const RELEASE_DAYS = [1, 2, 3, 4, 5, 5] as const;

export function buildReleaseWeekDeck(): ScheduledPr[] {
  const used = new Set<string>();
  const picked = [
    ...drawScenarios(TIER_1_PRS, used, 2),
    ...drawScenarios(TIER_2_PRS, used, 2),
    ...drawScenarios(TIER_3_PRS, used, 2),
  ];

  const buggyCount =
    BUGGY_COUNT_CHOICES[Math.floor(Math.random() * BUGGY_COUNT_CHOICES.length)];
  const slotIndices = shuffle([0, 1, 2, 3, 4, 5]);
  const buggySlots = new Set(slotIndices.slice(0, buggyCount));

  return picked.map((scenario, idx) => {
    const key: VariantKey = buggySlots.has(idx) ? 'buggy' : 'clean';
    return {
      ...materializeScenario(scenario, key),
      day: RELEASE_DAYS[idx] ?? 5,
      prNumber: 41 + idx,
      round: 1,
    };
  });
}

export function buildEndlessDeck(lastScenarioId?: string, startNumber = 41): ScheduledPr[] {
  const deck = shuffle(ALL_SCENARIOS);
  if (lastScenarioId && deck.length > 1 && deck[0].id === lastScenarioId) {
    [deck[0], deck[1]] = [deck[1], deck[0]];
  }
  return deck.map((scenario, idx) => {
    const key: VariantKey = Math.random() < 0.65 ? 'buggy' : 'clean';
    return {
      ...materializeScenario(scenario, key),
      day: 0,
      prNumber: startNumber + idx,
      round: 1,
    };
  });
}

const FOLLOW_UP_NOTES: Record<'fixed' | 'fake_fix', readonly string[]> = {
  fixed: [
    'fix: addressed review feedback',
    'fix: handle edge case on follow-up commit',
    'chore: updated guard per review comment',
  ],
  fake_fix: [
    'fix: addressed review comment — ready to merge',
    'fix: patched edge case, all checks green',
    'chore: updated branch per feedback',
  ],
};

function randomCommitHash(): string {
  return Math.floor(0x1000000 + Math.random() * 0xeffffff).toString(16);
}

export function buildFollowUpPr(original: ScheduledPr, day: number): ScheduledPr | null {
  const scenario = SCENARIO_BY_ID.get(original.scenarioId);
  if (!scenario) return null;

  const hasFakeFix = Boolean(scenario.fakeFix);
  const round2Kind: 'fixed' | 'fake_fix' =
    hasFakeFix && Math.random() < 0.5 ? 'fake_fix' : 'fixed';
  const variantKey: VariantKey = round2Kind === 'fake_fix' ? 'fakeFix' : 'clean';
  const base = materializeScenario(scenario, variantKey);
  const notes = FOLLOW_UP_NOTES[round2Kind];
  const note = notes[Math.floor(Math.random() * notes.length)];

  return {
    ...base,
    id: `${scenario.id}:${variantKey}:r2`,
    prNumber: original.prNumber,
    day,
    round: 2,
    round2Kind,
    followUpCommit: randomCommitHash(),
    followUpNote: note,
  };
}
