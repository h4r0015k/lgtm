export type SetupId = 'loft' | 'studio' | 'nightshift';

export type LanguageId = 'ts' | 'go' | 'python';

export type GameMode = 'release' | 'endless';

export type CameraMode = 'menu' | 'focus';

export interface SetupMeta {
  id: SetupId;
  label: string;
  tag: string;
}

export interface LanguageOption {
  id: LanguageId;
  label: string;
  short: string;
  disabled?: boolean;
}

export const SETUPS: SetupMeta[] = [
  { id: 'loft', label: 'Loft', tag: 'Warm tungsten' },
  { id: 'studio', label: 'Studio', tag: 'Daylight birch' },
  { id: 'nightshift', label: 'Night Shift', tag: 'Late amber' },
];

export const LANGUAGES: LanguageOption[] = [
  { id: 'ts', label: 'TypeScript', short: 'TS' },
  { id: 'go', label: 'Go', short: 'GO' },
  { id: 'python', label: 'Python', short: 'PY' },
];

export function getLanguageMeta(id: LanguageId): LanguageOption {
  return LANGUAGES.find((item) => item.id === id) ?? LANGUAGES[0];
}
