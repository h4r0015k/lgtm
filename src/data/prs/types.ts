import type { LanguageId } from '../../types/setup';

export type PrTier = 1 | 2 | 3;

export type PrVerdict = 'approve' | 'reject';

export type PrCategory =
  | 'clean'
  | 'security'
  | 'logic'
  | 'async'
  | 'testing'
  | 'state'
  | 'concurrency';

export interface DiffLine {
  num: number;
  kind: 'ctx' | 'add' | 'del';
  code: string;
  isBugLine?: boolean;
}

export interface PrFileDiff {
  path: string;
  lines: DiffLine[];
}

export interface PrVariant {
  title?: string;
  summary?: string;
  checks?: string;
  files: PrFileDiff[];
  verdict: PrVerdict;
  category: PrCategory;
  postMortem: string;
  fallout: string;
}

export interface PrScenario {
  id: string;
  tier: PrTier;
  author: string;
  branch: string;
  title: string;
  summary: string;
  checks: string;
  buggy: PrVariant;
  clean: PrVariant;
  fakeFix?: PrVariant;
}

export interface PullRequest {
  id: string;
  scenarioId: string;
  language: LanguageId;
  tier: PrTier;
  title: string;
  author: string;
  branch: string;
  summary: string;
  checks: string;
  files: PrFileDiff[];
  verdict: PrVerdict;
  category: PrCategory;
  postMortem: string;
  fallout: string;
}

export interface ScheduledPr extends PullRequest {
  prNumber: number;
  day: number;
  round?: 1 | 2;
  round2Kind?: 'fixed' | 'fake_fix';
  followUpCommit?: string;
  followUpNote?: string;
}
