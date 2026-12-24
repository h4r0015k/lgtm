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

export interface PullRequest {
  id: string;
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
}
