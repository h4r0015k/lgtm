import type { GameMode } from '../types/setup';

const CAREER_KEY = 'lgtm:career';

export interface DeskTrophies {
  duck: boolean;
  stamp: boolean;
  stickyNote: boolean;
}

export type AchievementId =
  | 'zero_rollback'
  | 'high_roller'
  | 'sniper'
  | 'speed_runner'
  | 'boss_slayer'
  | 'trust_issues';

export interface CareerProfile {
  xp: number;
  runsCompleted: number;
  bugsCaughtTotal: number;
  achievements: AchievementId[];
  trophies: DeskTrophies;
}

export interface CareerRank {
  level: string;
  title: string;
  minXp: number;
}

export const CAREER_RANKS: CareerRank[] = [
  { level: 'L3', title: 'Intern', minXp: 0 },
  { level: 'L4', title: 'Software Engineer', minXp: 400 },
  { level: 'L5', title: 'Senior Engineer', minXp: 1100 },
  { level: 'L6', title: 'Staff Reviewer', minXp: 2200 },
  { level: 'L7', title: 'Principal Gatekeeper', minXp: 3800 },
];

export const ACHIEVEMENT_META: Record<AchievementId, { title: string; note: string }> = {
  zero_rollback: { title: 'Zero-Rollback Friday', note: 'Finish Release Week with zero prod strikes.' },
  high_roller: { title: 'High Roller', note: 'Win a 2x Confident call during a shift.' },
  sniper: { title: 'First-Click Sniper', note: 'Catch 3 bugs on the first line you flag.' },
  speed_runner: { title: 'Speed Reviewer', note: 'Finish Release Week cleanly in under 75s.' },
  boss_slayer: { title: 'Freeze Closer', note: 'Clear the 4:58 PM Friday deploy-freeze PR.' },
  trust_issues: { title: 'Trust Issues', note: 'Catch an agent pushing a sneaky fake fix in Round 2.' },
};

export const TROPHY_LABELS: Record<keyof DeskTrophies, string> = {
  duck: 'Rubber Duck',
  stamp: 'Zero-Rollback Plaque',
  stickyNote: 'Verify Bot Sticky Note',
};

export interface RankProgress {
  level: string;
  title: string;
  minXp: number;
  nextXp: number | null;
  progressPct: number;
}

export function getRankForXp(xp: number): RankProgress {
  let idx = 0;
  for (let i = 0; i < CAREER_RANKS.length; i++) {
    if (xp >= CAREER_RANKS[i].minXp) idx = i;
  }
  const current = CAREER_RANKS[idx];
  const next = CAREER_RANKS[idx + 1] ?? null;
  const progressPct = next
    ? Math.min(100, Math.max(0, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100)))
    : 100;
  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextXp: next ? next.minXp : null,
    progressPct,
  };
}

function defaultProfile(): CareerProfile {
  return {
    xp: 0,
    runsCompleted: 0,
    bugsCaughtTotal: 0,
    achievements: [],
    trophies: { duck: false, stamp: false, stickyNote: false },
  };
}

export function readCareerProfile(): CareerProfile {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw) as Partial<CareerProfile>;
    return {
      xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.round(parsed.xp)) : 0,
      runsCompleted: typeof parsed.runsCompleted === 'number' ? Math.max(0, parsed.runsCompleted) : 0,
      bugsCaughtTotal: typeof parsed.bugsCaughtTotal === 'number' ? Math.max(0, parsed.bugsCaughtTotal) : 0,
      achievements: Array.isArray(parsed.achievements)
        ? parsed.achievements.filter((id): id is AchievementId => id in ACHIEVEMENT_META)
        : [],
      trophies: {
        duck: Boolean(parsed.trophies?.duck),
        stamp: Boolean(parsed.trophies?.stamp),
        stickyNote: Boolean(parsed.trophies?.stickyNote),
      },
    };
  } catch {
    return defaultProfile();
  }
}

export interface RunCareerInput {
  gameMode: GameMode;
  reviewed: number;
  correct: number;
  bugsCaught: number;
  fakeFixesCaught: number;
  strikesLeft: number;
  score: number;
  totalElapsedSec: number;
  confidentWins: number;
  sniperCount: number;
  bossSlain: boolean;
}

export interface CareerDelta {
  prevXp: number;
  nextXp: number;
  xpGained: number;
  prevRank: RankProgress;
  nextRank: RankProgress;
  leveledUp: boolean;
  newAchievements: AchievementId[];
  newTrophies: (keyof DeskTrophies)[];
  profile: CareerProfile;
}

export function recordRunToCareer(input: RunCareerInput): CareerDelta {
  const prev = readCareerProfile();
  const prevXp = prev.xp;
  const prevRank = getRankForXp(prevXp);

  const cleanSweepBonus = input.strikesLeft === 3 && input.reviewed >= 6 ? 120 : 0;
  const xpGained = Math.max(
    40,
    Math.round(input.score / 4) + input.bugsCaught * 25 + input.fakeFixesCaught * 20 + cleanSweepBonus,
  );
  const nextXp = prevXp + xpGained;

  const unlockedTrophies: DeskTrophies = {
    duck: prev.trophies.duck || (input.strikesLeft > 0 && (input.reviewed >= 6 || input.correct >= 4)),
    stamp: prev.trophies.stamp || (input.gameMode === 'release' && input.strikesLeft === 3 && input.reviewed >= 6),
    stickyNote: prev.trophies.stickyNote || input.confidentWins > 0,
  };

  const newTrophies = (['duck', 'stamp', 'stickyNote'] as const).filter(
    (k) => unlockedTrophies[k] && !prev.trophies[k],
  );

  const earned = new Set<AchievementId>(prev.achievements);
  const newAchievements: AchievementId[] = [];
  const grant = (cond: boolean, id: AchievementId) => {
    if (cond && !earned.has(id)) {
      earned.add(id);
      newAchievements.push(id);
    }
  };

  grant(input.gameMode === 'release' && input.strikesLeft === 3 && input.reviewed >= 6, 'zero_rollback');
  grant(input.confidentWins > 0, 'high_roller');
  grant(input.sniperCount >= 3, 'sniper');
  grant(input.gameMode === 'release' && input.strikesLeft > 0 && input.reviewed >= 6 && input.totalElapsedSec <= 75, 'speed_runner');
  grant(input.bossSlain, 'boss_slayer');
  grant(input.fakeFixesCaught > 0, 'trust_issues');

  const profile: CareerProfile = {
    xp: nextXp,
    runsCompleted: prev.runsCompleted + 1,
    bugsCaughtTotal: prev.bugsCaughtTotal + input.bugsCaught,
    achievements: Array.from(earned),
    trophies: unlockedTrophies,
  };

  try {
    localStorage.setItem(CAREER_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota / private mode failures
  }

  const nextRank = getRankForXp(nextXp);
  return {
    prevXp,
    nextXp,
    xpGained,
    prevRank,
    nextRank,
    leveledUp: nextRank.level !== prevRank.level,
    newAchievements,
    newTrophies,
    profile,
  };
}
