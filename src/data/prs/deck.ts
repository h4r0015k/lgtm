import type { LanguageId } from '../../types/setup';
import { GO_TIER_1_PRS } from './go/tier1';
import { GO_TIER_2_PRS } from './go/tier2';
import { GO_TIER_3_PRS } from './go/tier3';
import { PY_TIER_1_PRS } from './py/tier1';
import { PY_TIER_2_PRS } from './py/tier2';
import { PY_TIER_3_PRS } from './py/tier3';
import { TIER_1_PRS } from './tier1';
import { TIER_2_PRS } from './tier2';
import { TIER_3_PRS } from './tier3';
import type { PrScenario, PullRequest, ScheduledPr } from './types';

export type VariantKey = 'buggy' | 'clean' | 'fakeFix';

interface LanguagePool {
  tier1: PrScenario[];
  tier2: PrScenario[];
  tier3: PrScenario[];
  all: PrScenario[];
}

export const SCENARIOS_BY_LANGUAGE: Record<LanguageId, LanguagePool> = {
  ts: {
    tier1: TIER_1_PRS,
    tier2: TIER_2_PRS,
    tier3: TIER_3_PRS,
    all: [...TIER_1_PRS, ...TIER_2_PRS, ...TIER_3_PRS],
  },
  go: {
    tier1: GO_TIER_1_PRS,
    tier2: GO_TIER_2_PRS,
    tier3: GO_TIER_3_PRS,
    all: [...GO_TIER_1_PRS, ...GO_TIER_2_PRS, ...GO_TIER_3_PRS],
  },
  python: {
    tier1: PY_TIER_1_PRS,
    tier2: PY_TIER_2_PRS,
    tier3: PY_TIER_3_PRS,
    all: [...PY_TIER_1_PRS, ...PY_TIER_2_PRS, ...PY_TIER_3_PRS],
  },
};

export const ALL_SCENARIOS: PrScenario[] = [
  ...SCENARIOS_BY_LANGUAGE.ts.all,
  ...SCENARIOS_BY_LANGUAGE.go.all,
  ...SCENARIOS_BY_LANGUAGE.python.all,
];

export function getScenariosForLanguage(language: LanguageId = 'ts'): PrScenario[] {
  return (SCENARIOS_BY_LANGUAGE[language] ?? SCENARIOS_BY_LANGUAGE.ts).all;
}

const SCENARIO_BY_ID = new Map<string, { scenario: PrScenario; language: LanguageId }>(
  (['ts', 'go', 'python'] as const).flatMap((lang) =>
    SCENARIOS_BY_LANGUAGE[lang].all.map((scenario) => [scenario.id, { scenario, language: lang }] as const),
  ),
);

export function materializeScenario(
  scenario: PrScenario,
  key: VariantKey,
  language: LanguageId = 'ts',
): PullRequest {
  const variant =
    key === 'fakeFix' && scenario.fakeFix
      ? scenario.fakeFix
      : key === 'clean'
        ? scenario.clean
        : scenario.buggy;

  return {
    id: `${scenario.id}:${key}`,
    scenarioId: scenario.id,
    language,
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

export function buildReleaseWeekDeck(language: LanguageId = 'ts'): ScheduledPr[] {
  const pool = SCENARIOS_BY_LANGUAGE[language] ?? SCENARIOS_BY_LANGUAGE.ts;
  const used = new Set<string>();
  const picked = [
    ...drawScenarios(pool.tier1, used, 2),
    ...drawScenarios(pool.tier2, used, 2),
    ...drawScenarios(pool.tier3, used, 2),
  ];

  const buggyCount =
    BUGGY_COUNT_CHOICES[Math.floor(Math.random() * BUGGY_COUNT_CHOICES.length)];
  const slotIndices = shuffle([0, 1, 2, 3, 4, 5]);
  const buggySlots = new Set(slotIndices.slice(0, buggyCount));

  return picked.map((scenario, idx) => {
    const key: VariantKey = buggySlots.has(idx) ? 'buggy' : 'clean';
    return {
      ...materializeScenario(scenario, key, language),
      day: RELEASE_DAYS[idx] ?? 5,
      prNumber: 41 + idx,
      round: 1,
    };
  });
}

export function buildEndlessDeck(
  language: LanguageId = 'ts',
  lastScenarioId?: string,
  startNumber = 41,
): ScheduledPr[] {
  const deck = shuffle(getScenariosForLanguage(language));
  if (lastScenarioId && deck.length > 1 && deck[0].id === lastScenarioId) {
    [deck[0], deck[1]] = [deck[1], deck[0]];
  }
  return deck.map((scenario, idx) => {
    const key: VariantKey = Math.random() < 0.65 ? 'buggy' : 'clean';
    return {
      ...materializeScenario(scenario, key, language),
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
  const entry = SCENARIO_BY_ID.get(original.scenarioId);
  if (!entry) return null;

  const { scenario, language } = entry;
  const hasFakeFix = Boolean(scenario.fakeFix);
  const round2Kind: 'fixed' | 'fake_fix' =
    hasFakeFix && Math.random() < 0.5 ? 'fake_fix' : 'fixed';
  const variantKey: VariantKey = round2Kind === 'fake_fix' ? 'fakeFix' : 'clean';
  const base = materializeScenario(scenario, variantKey, language);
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
