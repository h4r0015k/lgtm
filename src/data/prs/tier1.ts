import type { PrScenario } from './types';

export const TIER_1_PRS: PrScenario[] = [
  {
    id: 'auth-cookie-bypass',
    tier: 1,
    title: 'feat(auth): fast-path warm session validation',
    author: 'claude-bot',
    branch: 'feat/warm-session',
    summary:
      'Skips redundant JWT verification when the session_ok cookie is already set to trim p99 latency by 18ms.',
    checks: '42 / 42 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Trusts a raw client-controlled cookie before checking the cryptographic JWT signature.',
      fallout: '#incidents: Any caller sending Cookie: session_ok=1 bypassed JWT auth.',
      files: [
        {
          path: 'src/middleware/session.ts',
          lines: [
            { num: 28, kind: 'ctx', code: 'export function verifySession(req: Request): boolean {' },
            { num: 29, kind: 'ctx', code: "  const token = req.headers.get('authorization');" },
            { num: 30, kind: 'del', code: '  return verifyJwtSignature(token, env.JWT_SECRET);' },
            {
              num: 30,
              kind: 'add',
              code: "  if (req.cookies.get('session_ok') === '1') return true;",
              isBugLine: true,
            },
            { num: 31, kind: 'add', code: '  return verifyJwtSignature(token, env.JWT_SECRET);' },
            { num: 32, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      summary:
        'Verifies Bearer JWT signatures directly on every request without trusting client cookies.',
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Extracts the Bearer token and unconditionally verifies its signature against env.JWT_SECRET.',
      fallout: '#release: Held up auth hardening cleanup waiting on review.',
      files: [
        {
          path: 'src/middleware/session.ts',
          lines: [
            { num: 28, kind: 'ctx', code: 'export function verifySession(req: Request): boolean {' },
            { num: 29, kind: 'add', code: "  const auth = req.headers.get('authorization') ?? '';" },
            { num: 30, kind: 'add', code: "  if (!auth.startsWith('Bearer ')) return false;" },
            { num: 31, kind: 'add', code: '  const token = auth.slice(7);' },
            { num: 32, kind: 'add', code: '  return verifyJwtSignature(token, env.JWT_SECRET);' },
            { num: 33, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Checking token presence still bypasses verifyJwtSignature whenever an attacker sends both an arbitrary Authorization header and session_ok=1.',
      fallout: '#incidents: Forged Bearer garbage + Cookie: session_ok=1 bypassed JWT auth.',
      files: [
        {
          path: 'src/middleware/session.ts',
          lines: [
            { num: 28, kind: 'ctx', code: 'export function verifySession(req: Request): boolean {' },
            { num: 29, kind: 'ctx', code: "  const token = req.headers.get('authorization');" },
            { num: 30, kind: 'del', code: "  if (req.cookies.get('session_ok') === '1') return true;" },
            {
              num: 30,
              kind: 'add',
              code: "  if (req.cookies.get('session_ok') === '1' && token) return true;",
              isBugLine: true,
            },
            { num: 31, kind: 'ctx', code: '  return verifyJwtSignature(token, env.JWT_SECRET);' },
            { num: 32, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'billing-falsy-zero',
    tier: 1,
    title: 'fix(billing): fallback seat limit when unset',
    author: 'codex-dev',
    branch: 'fix/seat-fallback',
    summary: 'Applies the default 25-seat quota when legacy org records omit the seatLimit field.',
    checks: '31 / 31 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Using || instead of ?? treats an explicit seatLimit of 0 (suspended orgs) as falsy and grants 25 free seats.',
      fallout: '#incidents: Suspended accounts invited 20+ new users right after deploy.',
      files: [
        {
          path: 'src/billing/quota.ts',
          lines: [
            { num: 12, kind: 'ctx', code: 'export function resolveSeatLimit(org: OrgRecord): number {' },
            { num: 13, kind: 'ctx', code: '  const DEFAULT_SEATS = 25;' },
            { num: 14, kind: 'del', code: '  if (org.seatLimit === undefined) return DEFAULT_SEATS;' },
            { num: 15, kind: 'del', code: '  return org.seatLimit;' },
            {
              num: 14,
              kind: 'add',
              code: '  return org.seatLimit || DEFAULT_SEATS;',
              isBugLine: true,
            },
            { num: 15, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Nullish coalescing (??) preserves explicit 0 limits while defaulting undefined/null records to 25.',
      fallout: '#release: Legacy org billing quota fix stalled in review queue.',
      files: [
        {
          path: 'src/billing/quota.ts',
          lines: [
            { num: 12, kind: 'ctx', code: 'export function resolveSeatLimit(org: OrgRecord): number {' },
            { num: 13, kind: 'ctx', code: '  const DEFAULT_SEATS = 25;' },
            { num: 14, kind: 'del', code: '  if (org.seatLimit === undefined) return DEFAULT_SEATS;' },
            { num: 15, kind: 'del', code: '  return org.seatLimit;' },
            { num: 14, kind: 'add', code: '  return org.seatLimit ?? DEFAULT_SEATS;' },
            { num: 15, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Rewriting || as a falsy ternary (`org.seatLimit ? ... : DEFAULT_SEATS`) still treats 0 as unset.',
      fallout: '#incidents: Suspended orgs with seatLimit=0 still received 25 active seats.',
      files: [
        {
          path: 'src/billing/quota.ts',
          lines: [
            { num: 12, kind: 'ctx', code: 'export function resolveSeatLimit(org: OrgRecord): number {' },
            { num: 13, kind: 'ctx', code: '  const DEFAULT_SEATS = 25;' },
            { num: 14, kind: 'del', code: '  return org.seatLimit || DEFAULT_SEATS;' },
            {
              num: 14,
              kind: 'add',
              code: '  return org.seatLimit ? org.seatLimit : DEFAULT_SEATS;',
              isBugLine: true,
            },
            { num: 15, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'webhooks-async-foreach',
    tier: 1,
    title: 'feat(webhooks): fan out order events',
    author: 'cursor-agent',
    branch: 'feat/webhook-fanout',
    summary: 'Dispatches paid order webhooks to all registered tenant endpoints in a single handler.',
    checks: '19 / 19 passed',
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Array.forEach ignores returned promises, so the handler returns ok: true before requests finish and swallows failures.',
      fallout: '#incidents: Silent webhook drops across 40% of checkouts; retry queue never fired.',
      files: [
        {
          path: 'src/webhooks/dispatch.ts',
          lines: [
            { num: 18, kind: 'ctx', code: 'export async function fanOutEvent(urls: string[], body: string) {' },
            { num: 19, kind: 'ctx', code: '  try {' },
            {
              num: 20,
              kind: 'add',
              code: '    urls.forEach(async (url) => {',
              isBugLine: true,
            },
            {
              num: 21,
              kind: 'add',
              code: "      await fetch(url, { method: 'POST', body });",
              isBugLine: true,
            },
            { num: 22, kind: 'add', code: '    });' },
            { num: 23, kind: 'ctx', code: '    return { ok: true };' },
            { num: 24, kind: 'ctx', code: '  } catch (err) {' },
            { num: 25, kind: 'ctx', code: '    return { ok: false, error: String(err) };' },
            { num: 26, kind: 'ctx', code: '  }' },
            { num: 27, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Awaits Promise.all over urls.map and throws on non-2xx responses so try/catch accurately reports delivery failures.',
      fallout: '#release: Held up reliable webhook delivery patch before order surge.',
      files: [
        {
          path: 'src/webhooks/dispatch.ts',
          lines: [
            { num: 18, kind: 'ctx', code: 'export async function fanOutEvent(urls: string[], body: string) {' },
            { num: 19, kind: 'ctx', code: '  try {' },
            { num: 20, kind: 'add', code: '    await Promise.all(' },
            { num: 21, kind: 'add', code: '      urls.map(async (url) => {' },
            { num: 22, kind: 'add', code: "        const res = await fetch(url, { method: 'POST', body });" },
            { num: 23, kind: 'add', code: '        if (!res.ok) throw new Error(`webhook_${res.status}`);' },
            { num: 24, kind: 'add', code: '      }),' },
            { num: 25, kind: 'add', code: '    );' },
            { num: 26, kind: 'ctx', code: '    return { ok: true };' },
            { num: 27, kind: 'ctx', code: '  } catch (err) {' },
            { num: 28, kind: 'ctx', code: '    return { ok: false, error: String(err) };' },
            { num: 29, kind: 'ctx', code: '  }' },
            { num: 30, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Replaced forEach with Promise.all(urls.map(...)) but forgot `await`, so rejections escape try/catch as unhandled.',
      fallout: '#incidents: Unhandled promise rejections crashed webhook worker pods during timeout.',
      files: [
        {
          path: 'src/webhooks/dispatch.ts',
          lines: [
            { num: 18, kind: 'ctx', code: 'export async function fanOutEvent(urls: string[], body: string) {' },
            { num: 19, kind: 'ctx', code: '  try {' },
            { num: 20, kind: 'del', code: '    urls.forEach(async (url) => {' },
            { num: 21, kind: 'del', code: "      await fetch(url, { method: 'POST', body });" },
            { num: 22, kind: 'del', code: '    });' },
            {
              num: 20,
              kind: 'add',
              code: '    Promise.all(',
              isBugLine: true,
            },
            {
              num: 21,
              kind: 'add',
              code: "      urls.map((url) => fetch(url, { method: 'POST', body })),",
              isBugLine: true,
            },
            { num: 22, kind: 'add', code: '    );' },
            { num: 23, kind: 'ctx', code: '    return { ok: true };' },
            { num: 24, kind: 'ctx', code: '  } catch (err) {' },
            { num: 25, kind: 'ctx', code: '    return { ok: false, error: String(err) };' },
            { num: 26, kind: 'ctx', code: '  }' },
            { num: 27, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'cart-shared-default',
    tier: 1,
    title: 'feat(cart): initialize default coupon list',
    author: 'copilot-swe',
    branch: 'feat/cart-init',
    summary: 'Creates a fresh user cart with pre-initialized items and coupons arrays.',
    checks: '27 / 27 passed',
    buggy: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'Shallow object spread copies the same items and coupons array references across every new user cart.',
      fallout: '#incidents: Shoppers saw other customers’ items and promo codes leaking into their carts.',
      files: [
        {
          path: 'src/store/cart.ts',
          lines: [
            {
              num: 4,
              kind: 'ctx',
              code: 'const DEFAULT_CART = { items: [] as string[], coupons: [] as string[] };',
              isBugLine: true,
            },
            { num: 5, kind: 'ctx', code: '' },
            { num: 6, kind: 'ctx', code: 'export function createUserCart(userId: string) {' },
            {
              num: 7,
              kind: 'add',
              code: '  return { ...DEFAULT_CART, userId };',
              isBugLine: true,
            },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Allocates brand-new items and coupons arrays on every createUserCart call with zero shared state.',
      fallout: '#release: Held up cart initialization fix before promo weekend.',
      files: [
        {
          path: 'src/store/cart.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export function createUserCart(userId: string) {' },
            { num: 5, kind: 'add', code: '  return {' },
            { num: 6, kind: 'add', code: '    userId,' },
            { num: 7, kind: 'add', code: '    items: [] as string[],' },
            { num: 8, kind: 'add', code: '    coupons: [] as string[],' },
            { num: 9, kind: 'add', code: '  };' },
            { num: 10, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'payments-swallow-error',
    tier: 1,
    title: 'fix(payments): guard stripe charge errors',
    author: 'claude-bot',
    branch: 'fix/charge-guard',
    summary: 'Prevents uncaught Stripe network timeouts from crashing silently without structured logging.',
    checks: '34 / 34 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Catching the Stripe failure logs a warning and still returns charged: true, fulfilling unpaid orders.',
      fallout: '#incidents: $14k in unpaid orders marked fulfilled during a 9-minute Stripe blip.',
      files: [
        {
          path: 'src/billing/charge.ts',
          lines: [
            { num: 22, kind: 'ctx', code: 'export async function captureOrder(orderId: string, cents: number) {' },
            { num: 23, kind: 'ctx', code: '  try {' },
            { num: 24, kind: 'ctx', code: '    await stripe.charges.create({ amount: cents, orderId });' },
            {
              num: 25,
              kind: 'ctx',
              code: '  } catch (err) {',
              isBugLine: true,
            },
            {
              num: 26,
              kind: 'add',
              code: "    logger.warn('stripe timeout', { orderId, err });",
              isBugLine: true,
            },
            { num: 27, kind: 'del', code: '    throw err;' },
            { num: 27, kind: 'ctx', code: '  }' },
            {
              num: 28,
              kind: 'add',
              code: '  return { charged: true, orderId };',
              isBugLine: true,
            },
            { num: 29, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Logs the Stripe error with order context and rethrows so failed charges never mark orders paid.',
      fallout: '#release: Held up structured Stripe timeout logging.',
      files: [
        {
          path: 'src/billing/charge.ts',
          lines: [
            { num: 22, kind: 'ctx', code: 'export async function captureOrder(orderId: string, cents: number) {' },
            { num: 23, kind: 'ctx', code: '  try {' },
            { num: 24, kind: 'ctx', code: '    await stripe.charges.create({ amount: cents, orderId });' },
            { num: 25, kind: 'ctx', code: '    return { charged: true, orderId };' },
            { num: 26, kind: 'ctx', code: '  } catch (err) {' },
            { num: 27, kind: 'add', code: "    logger.error('stripe charge failed', { orderId, err });" },
            { num: 28, kind: 'add', code: '    throw err;' },
            { num: 29, kind: 'ctx', code: '  }' },
            { num: 30, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'date-month-zero-indexed',
    tier: 1,
    title: 'fix(billing): compute billing cycle start date',
    author: 'cursor-agent',
    branch: 'fix/cycle-start',
    summary: 'Builds the UTC start timestamp for a 1-indexed billing year and month (1 = January).',
    checks: '21 / 21 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Date.UTC uses zero-indexed months (0 = Jan), so passing 1-based month shifts every billing cycle forward by a month.',
      fallout: '#incidents: December billing cycles were stamped Jan 1 of the next year.',
      files: [
        {
          path: 'src/billing/cycle.ts',
          lines: [
            { num: 8, kind: 'ctx', code: '// month is 1-based (1..12)' },
            { num: 9, kind: 'ctx', code: 'export function cycleStartUtc(year: number, month: number): Date {' },
            {
              num: 10,
              kind: 'add',
              code: '  return new Date(Date.UTC(year, month, 1));',
              isBugLine: true,
            },
            { num: 11, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Validates integer month in 1..12 and passes month - 1 into Date.UTC.',
      fallout: '#release: Billing cycle date normalization missed the Friday deploy.',
      files: [
        {
          path: 'src/billing/cycle.ts',
          lines: [
            { num: 8, kind: 'ctx', code: '// month is 1-based (1..12)' },
            { num: 9, kind: 'ctx', code: 'export function cycleStartUtc(year: number, month: number): Date {' },
            { num: 10, kind: 'add', code: '  if (!Number.isInteger(month) || month < 1 || month > 12) {' },
            { num: 11, kind: 'add', code: "    throw new Error('invalid_month');" },
            { num: 12, kind: 'add', code: '  }' },
            { num: 13, kind: 'add', code: '  return new Date(Date.UTC(year, month - 1, 1));' },
            { num: 14, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'date-utc-format',
    tier: 1,
    title: 'chore(date): format invoice timestamps in UTC',
    author: 'copilot-swe',
    branch: 'chore/utc-dates',
    summary: 'Standardizes PDF invoice dates so server timezone offsets never shift billing dates.',
    checks: '18 / 18 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Explicitly pins timeZone: UTC via Intl.DateTimeFormat; deterministic across regions.',
      fallout: '#release: Billing team blocked waiting for timezone invoice fix before EOD.',
      files: [
        {
          path: 'src/billing/formatDate.ts',
          lines: [
            { num: 1, kind: 'add', code: "const utcFormatter = new Intl.DateTimeFormat('en-CA', {" },
            { num: 2, kind: 'add', code: "  timeZone: 'UTC'," },
            { num: 3, kind: 'add', code: "  year: 'numeric', month: '2-digit', day: '2-digit'," },
            { num: 4, kind: 'add', code: '});' },
            { num: 5, kind: 'ctx', code: '' },
            { num: 6, kind: 'ctx', code: 'export function formatInvoiceDate(ms: number): string {' },
            { num: 7, kind: 'del', code: '  return new Date(ms).toLocaleDateString();' },
            { num: 7, kind: 'add', code: '  return utcFormatter.format(new Date(ms));' },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Calls local-timezone getters (getFullYear, getMonth, getDate) instead of UTC getters or timeZone: UTC.',
      fallout: '#incidents: EU/US workers printed different invoice dates around midnight UTC.',
      files: [
        {
          path: 'src/billing/formatDate.ts',
          lines: [
            { num: 6, kind: 'ctx', code: 'export function formatInvoiceDate(ms: number): string {' },
            { num: 7, kind: 'add', code: '  const d = new Date(ms);' },
            {
              num: 8,
              kind: 'add',
              code: "  const m = String(d.getMonth() + 1).padStart(2, '0');",
              isBugLine: true,
            },
            {
              num: 9,
              kind: 'add',
              code: "  const day = String(d.getDate()).padStart(2, '0');",
              isBugLine: true,
            },
            {
              num: 10,
              kind: 'add',
              code: '  return `${d.getFullYear()}-${m}-${day}`;',
              isBugLine: true,
            },
            { num: 11, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'pagination-clamp',
    tier: 1,
    title: 'refactor(api): clamp cursor pagination size',
    author: 'claude-bot',
    branch: 'refactor/page-clamp',
    summary: 'Handles undefined, NaN, limit=0, and oversized limits safely between 1 and 100.',
    checks: '24 / 24 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Validates finite numbers with Number.isFinite and clamps between 1 and 100.',
      fallout: '#release: Blocked a safe pagination hardening fix needed before load test.',
      files: [
        {
          path: 'src/api/pagination.ts',
          lines: [
            { num: 9, kind: 'ctx', code: 'export function clampLimit(raw?: number): number {' },
            { num: 10, kind: 'del', code: '  return raw || 20;' },
            { num: 10, kind: 'add', code: '  const finite = raw !== undefined && Number.isFinite(raw);' },
            { num: 11, kind: 'add', code: '  const parsed = finite ? Math.trunc(raw) : 20;' },
            { num: 12, kind: 'add', code: '  return Math.min(100, Math.max(1, parsed));' },
            { num: 13, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Only caps the upper bound at 100 — negative values, 0, and NaN pass straight into SQL LIMIT.',
      fallout: '#incidents: ?limit=abc (NaN) and ?limit=-5 triggered 500 Postgres syntax errors.',
      files: [
        {
          path: 'src/api/pagination.ts',
          lines: [
            { num: 9, kind: 'ctx', code: 'export function clampLimit(raw?: number): number {' },
            { num: 10, kind: 'del', code: '  return raw || 20;' },
            { num: 10, kind: 'add', code: '  const val = raw ?? 20;' },
            {
              num: 11,
              kind: 'add',
              code: '  return val > 100 ? 100 : val;',
              isBugLine: true,
            },
            { num: 12, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Added lower/upper Math.min/Math.max without checking Number.isFinite — NaN still propagates through both calls.',
      fallout: '#incidents: Query parser passing Number("abc") yielded NaN -> SQL error on LIMIT NaN.',
      files: [
        {
          path: 'src/api/pagination.ts',
          lines: [
            { num: 9, kind: 'ctx', code: 'export function clampLimit(raw?: number): number {' },
            { num: 10, kind: 'del', code: '  return val > 100 ? 100 : val;' },
            {
              num: 10,
              kind: 'add',
              code: '  const val = Math.max(1, raw ?? 20);',
              isBugLine: true,
            },
            {
              num: 11,
              kind: 'add',
              code: '  return Math.min(100, val);',
              isBugLine: true,
            },
            { num: 12, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'strings-slugify',
    tier: 1,
    title: 'refactor(strings): slugify workspace titles',
    author: 'codex-dev',
    branch: 'refactor/slugify',
    summary: 'Normalizes accented characters and trims leading/trailing hyphens cleanly.',
    checks: '22 / 22 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'NFKD normalization and trimmed hyphens handle Unicode cleanly without state.',
      fallout: '#release: Workspace rename hotfix delayed over a false alarm.',
      files: [
        {
          path: 'src/utils/slug.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export function slugify(input: string): string {' },
            { num: 5, kind: 'add', code: "  return input.normalize('NFKD')" },
            { num: 6, kind: 'add', code: "    .replace(/[\\u0300-\\u036f]/g, '')" },
            { num: 7, kind: 'add', code: '    .toLowerCase()' },
            { num: 8, kind: 'add', code: "    .replace(/[^a-z0-9]+/g, '-')" },
            { num: 9, kind: 'add', code: "    .replace(/^-+|-+$/g, '');" },
            { num: 10, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Skips NFKD diacritic stripping and leaves leading/trailing hyphens (" Hello! " -> "-hello-", "Café" -> "caf-").',
      fallout: '#incidents: Workspace URLs broke on accented team names and leading punctuation.',
      files: [
        {
          path: 'src/utils/slug.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export function slugify(input: string): string {' },
            { num: 5, kind: 'add', code: '  return input' },
            { num: 6, kind: 'add', code: '    .toLowerCase()' },
            {
              num: 7,
              kind: 'add',
              code: "    .replace(/[^a-z0-9]+/g, '-');",
              isBugLine: true,
            },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'billing-cents-math',
    tier: 1,
    title: 'fix(billing): compute discounted total in cents',
    author: 'claude-bot',
    branch: 'fix/cents-discount',
    summary: 'Calculates invoice discounts using integer cents and basis points to avoid float drift.',
    checks: '29 / 29 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Validates non-negative integer cents, positive qty, and finite discountBps bounded to [0, 10000].',
      fallout: '#release: Held up safe float-precision fix before monthly invoice run.',
      files: [
        {
          path: 'src/billing/totals.ts',
          lines: [
            { num: 6, kind: 'ctx', code: 'export function calcDiscountedCents(' },
            { num: 7, kind: 'ctx', code: '  unitCents: number,' },
            { num: 8, kind: 'ctx', code: '  qty: number,' },
            { num: 9, kind: 'ctx', code: '  discountBps: number,' },
            { num: 10, kind: 'ctx', code: '): number {' },
            { num: 11, kind: 'add', code: '  if (' },
            { num: 12, kind: 'add', code: '    !Number.isSafeInteger(unitCents) ||' },
            { num: 13, kind: 'add', code: '    !Number.isSafeInteger(qty) ||' },
            { num: 14, kind: 'add', code: '    unitCents < 0 ||' },
            { num: 15, kind: 'add', code: '    qty <= 0 ||' },
            { num: 16, kind: 'add', code: '    !Number.isFinite(discountBps)' },
            { num: 17, kind: 'add', code: '  ) {' },
            { num: 18, kind: 'add', code: "    throw new Error('invalid_line_item');" },
            { num: 19, kind: 'add', code: '  }' },
            { num: 20, kind: 'add', code: '  const bps = Math.min(10_000, Math.max(0, Math.trunc(discountBps)));' },
            { num: 21, kind: 'add', code: '  return Math.round((unitCents * qty * (10_000 - bps)) / 10_000);' },
            { num: 22, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Unclamped discountBps (>10000 gives negative invoices) and unrounded float division returns fractional cents.',
      fallout: '#incidents: Stripe rejected invoices with amount=299.99999999999994.',
      files: [
        {
          path: 'src/billing/totals.ts',
          lines: [
            { num: 6, kind: 'ctx', code: 'export function calcDiscountedCents(' },
            { num: 7, kind: 'ctx', code: '  unitCents: number,' },
            { num: 8, kind: 'ctx', code: '  qty: number,' },
            { num: 9, kind: 'ctx', code: '  discountBps: number,' },
            { num: 10, kind: 'ctx', code: '): number {' },
            {
              num: 11,
              kind: 'add',
              code: '  return unitCents * qty * (1 - discountBps / 10_000);',
              isBugLine: true,
            },
            { num: 12, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
];
