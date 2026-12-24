const REVIEWER_NAME_KEY = 'lgtm:reviewerName';
export const DEFAULT_REVIEWER_NAME = 'dev';

export function sanitizeReviewerName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
}

export function readReviewerName(): string {
  if (typeof localStorage === 'undefined') return '';
  try {
    return sanitizeReviewerName(localStorage.getItem(REVIEWER_NAME_KEY) ?? '');
  } catch {
    return '';
  }
}

export function saveReviewerName(raw: string): string {
  const clean = sanitizeReviewerName(raw);
  if (typeof localStorage !== 'undefined') {
    try {
      if (clean) localStorage.setItem(REVIEWER_NAME_KEY, clean);
      else localStorage.removeItem(REVIEWER_NAME_KEY);
    } catch {
      // Ignore storage quota errors
    }
  }
  return clean || DEFAULT_REVIEWER_NAME;
}

export function getReviewerInitials(raw: string): string {
  const clean = sanitizeReviewerName(raw).replace(/^@+/, '');
  if (!clean) return DEFAULT_REVIEWER_NAME;
  const parts = clean.split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}
