import type { PrScenario } from './types';

export const TIER_2_PRS: PrScenario[] = [
  {
    id: 'pricing-sort-lex',
    tier: 2,
    title: 'fix(pricing): sort plan tiers low to high',
    author: 'codex-dev',
    branch: 'fix/tier-sort',
    summary: 'Sorts monthly plan prices ascending before rendering the pricing table.',
    checks: '16 / 16 passed',
    buggy: {
      verdict: 'reject',
      category: 'testing',
      postMortem:
        'Array.sort() without a comparator sorts strings lexicographically ($100 before $20); tests only tried single-digit numbers.',
      fallout: '#incidents: Enterprise $199 plan rendered first as "Starting at $199" above $29.',
      files: [
        {
          path: 'src/billing/pricing.ts',
          lines: [
            { num: 7, kind: 'ctx', code: 'export function sortPricesAsc(prices: number[]): number[] {' },
            {
              num: 8,
              kind: 'add',
              code: '  return [...prices].sort();',
              isBugLine: true,
            },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/billing/pricing.test.ts',
          lines: [
            { num: 3, kind: 'ctx', code: "test('sorts plan prices ascending', () => {" },
            {
              num: 4,
              kind: 'add',
              code: '  expect(sortPricesAsc([9, 2, 5])).toEqual([2, 5, 9]);',
              isBugLine: true,
            },
            { num: 5, kind: 'ctx', code: '});' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Provides numeric comparator (a, b) => a - b without mutating input, verified with multi-digit prices.',
      fallout: '#release: Held up numeric pricing table fix.',
      files: [
        {
          path: 'src/billing/pricing.ts',
          lines: [
            { num: 7, kind: 'ctx', code: 'export function sortPricesAsc(prices: number[]): number[] {' },
            { num: 8, kind: 'add', code: '  return [...prices].sort((a, b) => a - b);' },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/billing/pricing.test.ts',
          lines: [
            { num: 3, kind: 'ctx', code: "test('sorts plan prices ascending', () => {" },
            { num: 4, kind: 'add', code: '  expect(sortPricesAsc([199, 29, 99])).toEqual([29, 99, 199]);' },
            { num: 5, kind: 'ctx', code: '});' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'testing',
      postMortem:
        'Comparator returns Number(a > b) (0 or 1, never -1), so smaller items do not swap before larger ones.',
      fallout: '#incidents: [199, 29, 99] stayed out of order because comparator omitted -1.',
      files: [
        {
          path: 'src/billing/pricing.ts',
          lines: [
            { num: 7, kind: 'ctx', code: 'export function sortPricesAsc(prices: number[]): number[] {' },
            { num: 8, kind: 'del', code: '  return [...prices].sort();' },
            {
              num: 8,
              kind: 'add',
              code: '  return [...prices].sort((a, b) => Number(a > b));',
              isBugLine: true,
            },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/billing/pricing.test.ts',
          lines: [
            { num: 3, kind: 'ctx', code: "test('sorts plan prices ascending', () => {" },
            { num: 4, kind: 'add', code: '  expect(sortPricesAsc([10, 20, 30])).toEqual([10, 20, 30]);' },
            { num: 5, kind: 'ctx', code: '});' },
          ],
        },
      ],
    },
  },
  {
    id: 'admin-missing-return',
    tier: 2,
    title: 'fix(admin): block non-admins from user export',
    author: 'cursor-agent',
    branch: 'fix/admin-guard',
    summary: 'Rejects CSV export requests from non-admin users with HTTP 403 before streaming.',
    checks: '29 / 29 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Missing return after res.status(403).json(...) lets execution fall straight through to streamUsersCsv(res).',
      fallout:
        '#incidents: Non-admin callers triggered 403 and still ran streamUsersCsv(res), crashing workers with ERR_HTTP_HEADERS_SENT.',
      files: [
        {
          path: 'src/types/auth.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export interface AuthedReq {' },
            { num: 5, kind: 'ctx', code: '  user: {' },
            { num: 6, kind: 'ctx', code: '    id: string; orgId: string;' },
            { num: 7, kind: 'add', code: '    isAdmin: boolean;' },
            { num: 8, kind: 'ctx', code: '  };' },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/routes/exportUsers.ts',
          lines: [
            { num: 14, kind: 'ctx', code: 'export async function exportUsers(req: AuthedReq, res: Response) {' },
            { num: 15, kind: 'ctx', code: '  if (!req.user.isAdmin) {' },
            {
              num: 16,
              kind: 'add',
              code: "    res.status(403).json({ error: 'forbidden' });",
              isBugLine: true,
            },
            { num: 17, kind: 'ctx', code: '  }' },
            {
              num: 18,
              kind: 'ctx',
              code: '  return streamUsersCsv(res);',
              isBugLine: true,
            },
            { num: 19, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Returns immediately after sending the 403 response so CSV streaming never runs.',
      fallout: '#release: Held up admin export authorization check.',
      files: [
        {
          path: 'src/types/auth.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export interface AuthedReq {' },
            { num: 5, kind: 'ctx', code: '  user: {' },
            { num: 6, kind: 'ctx', code: '    id: string; orgId: string;' },
            { num: 7, kind: 'add', code: '    isAdmin: boolean;' },
            { num: 8, kind: 'ctx', code: '  };' },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/routes/exportUsers.ts',
          lines: [
            { num: 14, kind: 'ctx', code: 'export async function exportUsers(req: AuthedReq, res: Response) {' },
            { num: 15, kind: 'ctx', code: '  if (!req.user.isAdmin) {' },
            { num: 16, kind: 'add', code: "    return res.status(403).json({ error: 'forbidden' });" },
            { num: 17, kind: 'ctx', code: '  }' },
            { num: 18, kind: 'ctx', code: '  return streamUsersCsv(res);' },
            { num: 19, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'audit-sql-interp',
    tier: 2,
    title: 'feat(audit): filter audit log by actor email',
    author: 'claude-bot',
    branch: 'feat/audit-email',
    summary: 'Adds optional actor email filtering to the org audit log SQL query.',
    checks: '33 / 33 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem: 'Parameterizes orgId ($1) while interpolating actorEmail directly inside SQL single quotes.',
      fallout: '#incidents: Security scanner flagged live SQL injection on /api/audit.',
      files: [
        {
          path: 'src/db/auditLog.ts',
          lines: [
            { num: 11, kind: 'ctx', code: 'export async function listAudit(orgId: string, actorEmail?: string) {' },
            { num: 12, kind: 'ctx', code: '  let sql = `SELECT * FROM audit_logs WHERE org_id = $1`;' },
            { num: 13, kind: 'ctx', code: '  if (actorEmail) {' },
            {
              num: 14,
              kind: 'add',
              code: "    sql += ` AND actor_email = '${actorEmail}'`;",
              isBugLine: true,
            },
            { num: 15, kind: 'ctx', code: '  }' },
            { num: 16, kind: 'ctx', code: '  return db.query(sql, [orgId]);' },
            { num: 17, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/types/audit.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface AuditFilter {' },
            { num: 2, kind: 'ctx', code: '  orgId: string;' },
            { num: 3, kind: 'add', code: '  actorEmail?: string;' },
            { num: 4, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Binds actorEmail as parameter $2 in db.query(sql, params) with zero string interpolation.',
      fallout: '#release: Audit log email filter stalled waiting on review.',
      files: [
        {
          path: 'src/db/auditLog.ts',
          lines: [
            { num: 11, kind: 'ctx', code: 'export async function listAudit(orgId: string, actorEmail?: string) {' },
            { num: 12, kind: 'add', code: '  const params: string[] = [orgId];' },
            { num: 13, kind: 'ctx', code: '  let sql = `SELECT * FROM audit_logs WHERE org_id = $1`;' },
            { num: 14, kind: 'ctx', code: '  if (actorEmail) {' },
            { num: 15, kind: 'add', code: '    params.push(actorEmail);' },
            { num: 16, kind: 'add', code: '    sql += ` AND actor_email = $${params.length}`;' },
            { num: 17, kind: 'ctx', code: '  }' },
            { num: 18, kind: 'add', code: '  return db.query(sql, params);' },
            { num: 19, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/types/audit.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface AuditFilter {' },
            { num: 2, kind: 'ctx', code: '  orgId: string;' },
            { num: 3, kind: 'add', code: '  actorEmail?: string;' },
            { num: 4, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Replacing single quotes still interpolates untrusted SQL; backslash escapes or encoding edge cases still allow injection instead of $2 parameters.',
      fallout: '#incidents: Pentester bypassed naive quote strip on /api/audit query string.',
      files: [
        {
          path: 'src/db/auditLog.ts',
          lines: [
            { num: 11, kind: 'ctx', code: 'export async function listAudit(orgId: string, actorEmail?: string) {' },
            { num: 12, kind: 'ctx', code: '  let sql = `SELECT * FROM audit_logs WHERE org_id = $1`;' },
            { num: 13, kind: 'ctx', code: '  if (actorEmail) {' },
            { num: 14, kind: 'del', code: "    sql += ` AND actor_email = '${actorEmail}'`;" },
            {
              num: 14,
              kind: 'add',
              code: "    const safe = actorEmail.replace(/'/g, '');",
              isBugLine: true,
            },
            {
              num: 15,
              kind: 'add',
              code: "    sql += ` AND actor_email = '${safe}'`;",
              isBugLine: true,
            },
            { num: 16, kind: 'ctx', code: '  }' },
            { num: 17, kind: 'ctx', code: '  return db.query(sql, [orgId]);' },
            { num: 18, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/types/audit.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface AuditFilter {' },
            { num: 2, kind: 'ctx', code: '  orgId: string;' },
            { num: 3, kind: 'add', code: '  actorEmail?: string;' },
            { num: 4, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'discounts-mock-test',
    tier: 2,
    title: 'fix(discounts): cap seasonal promo percent',
    author: 'codex-dev',
    branch: 'fix/promo-cap',
    summary: 'Applies capped promo percentages to unit prices with unit test coverage.',
    checks: '21 / 21 passed',
    buggy: {
      verdict: 'reject',
      category: 'testing',
      postMortem:
        'Subtracts whole pct (20 instead of 0.20) producing negative totals; the AI asserted on a standalone mock instead of calling applyPromo.',
      fallout: '#incidents: Customers checked out with -$1,900 cart totals on promo code FALL20.',
      files: [
        {
          path: 'src/billing/discounts.ts',
          lines: [
            { num: 5, kind: 'ctx', code: 'export function applyPromo(price: number, percent: number): number {' },
            {
              num: 6,
              kind: 'ctx',
              code: '  const pct = Math.min(50, Math.max(0, percent));',
              isBugLine: true,
            },
            {
              num: 7,
              kind: 'add',
              code: '  return Number((price * (1 - pct)).toFixed(2));',
              isBugLine: true,
            },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/billing/discounts.test.ts',
          lines: [
            { num: 4, kind: 'ctx', code: "test('applies 20% discount', () => {" },
            {
              num: 5,
              kind: 'add',
              code: '  const fn = vi.fn().mockReturnValue(80);',
              isBugLine: true,
            },
            {
              num: 6,
              kind: 'add',
              code: '  expect(fn(100, 20)).toBe(80);',
              isBugLine: true,
            },
            { num: 7, kind: 'ctx', code: '});' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Divides pct by 100, rounds to cents, and tests the real applyPromo function directly.',
      fallout: '#release: Seasonal promo cap PR missed launch cutover.',
      files: [
        {
          path: 'src/billing/discounts.ts',
          lines: [
            { num: 5, kind: 'ctx', code: 'export function applyPromo(price: number, percent: number): number {' },
            { num: 6, kind: 'ctx', code: '  const pct = Math.min(50, Math.max(0, percent));' },
            { num: 7, kind: 'add', code: '  return Number((price * (1 - pct / 100)).toFixed(2));' },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/billing/discounts.test.ts',
          lines: [
            { num: 4, kind: 'ctx', code: "test('applies 20% discount', () => {" },
            { num: 5, kind: 'add', code: '  expect(applyPromo(100, 20)).toBe(80);' },
            { num: 6, kind: 'add', code: '  expect(applyPromo(100, 90)).toBe(50);' },
            { num: 7, kind: 'ctx', code: '});' },
          ],
        },
      ],
    },
  },
  {
    id: 'checkout-tofixed-concat',
    tier: 2,
    title: 'feat(checkout): add sales tax to subtotal',
    author: 'cursor-agent',
    branch: 'feat/sales-tax',
    summary: 'Rounds 8% sales tax to two decimal places before returning checkout total.',
    checks: '19 / 19 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Number.toFixed(2) returns a string, turning subtotal + tax into string concatenation (100 + "8.00" -> "1008.00").',
      fallout: '#incidents: Checkout charged $1,008 on $100 orders before Stripe rejected decimals.',
      files: [
        {
          path: 'src/billing/checkout.ts',
          lines: [
            { num: 10, kind: 'ctx', code: 'export function withTax(subtotal: number, rate = 0.08) {' },
            {
              num: 11,
              kind: 'add',
              code: '  const tax = (subtotal * rate).toFixed(2);',
              isBugLine: true,
            },
            {
              num: 12,
              kind: 'add',
              code: '  return subtotal + tax;',
              isBugLine: true,
            },
            { num: 13, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Rounds numeric cents with Math.round instead of stringifying tax with toFixed().',
      fallout: '#release: Held up numeric sales tax rounding patch.',
      files: [
        {
          path: 'src/billing/checkout.ts',
          lines: [
            { num: 10, kind: 'ctx', code: 'export function withTax(subtotal: number, rate = 0.08) {' },
            { num: 11, kind: 'add', code: '  const tax = Math.round(subtotal * rate * 100) / 100;' },
            { num: 12, kind: 'add', code: '  return Math.round((subtotal + tax) * 100) / 100;' },
            { num: 13, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Wrapping `subtotal + tax` in Number(...) runs AFTER string concatenation (`Number(100 + "8.00") === 1008`).',
      fallout: '#incidents: Orders still charged $1,008 because Number() ran after + concatenation.',
      files: [
        {
          path: 'src/billing/checkout.ts',
          lines: [
            { num: 10, kind: 'ctx', code: 'export function withTax(subtotal: number, rate = 0.08) {' },
            { num: 11, kind: 'ctx', code: '  const tax = (subtotal * rate).toFixed(2);' },
            { num: 12, kind: 'del', code: '  return subtotal + tax;' },
            {
              num: 12,
              kind: 'add',
              code: '  return Number(subtotal + tax);',
              isBugLine: true,
            },
            { num: 13, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'webhook-secret-log',
    tier: 2,
    title: 'chore(webhooks): log details on signature failure',
    author: 'claude-bot',
    branch: 'chore/webhook-debug-log',
    summary: 'Emits structured diagnostics when incoming Stripe signatures fail validation.',
    checks: '18 / 18 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Logs env.WEBHOOK_SECRET directly into centralized logs whenever an invalid signature hits the endpoint.',
      fallout: '#incidents: Production HMAC signing secret shipped into Datadog logs in plain text.',
      files: [
        {
          path: 'src/webhooks/verify.ts',
          lines: [
            { num: 14, kind: 'ctx', code: '  if (!isValidSig(rawBody, sig, env.WEBHOOK_SECRET)) {' },
            {
              num: 15,
              kind: 'add',
              code: "    logger.error('webhook sig mismatch', { sig, secret: env.WEBHOOK_SECRET });",
              isBugLine: true,
            },
            { num: 16, kind: 'ctx', code: "    return res.status(401).end('invalid signature');" },
            { num: 17, kind: 'ctx', code: '  }' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Logs only safe redacted diagnostics (sig length / request id) with zero secrets.',
      fallout: '#release: Held up webhook signature failure diagnostics.',
      files: [
        {
          path: 'src/webhooks/verify.ts',
          lines: [
            { num: 14, kind: 'ctx', code: '  if (!isValidSig(rawBody, sig, env.WEBHOOK_SECRET)) {' },
            { num: 15, kind: 'add', code: "    logger.warn('webhook sig mismatch', { sigLen: sig.length });" },
            { num: 16, kind: 'ctx', code: "    return res.status(401).end('invalid signature');" },
            { num: 17, kind: 'ctx', code: '  }' },
          ],
        },
      ],
    },
  },
  {
    id: 'cors-origin-reflect',
    tier: 2,
    title: 'fix(api): allow credentials for dashboard origins',
    author: 'copilot-swe',
    branch: 'fix/cors-creds',
    summary: 'Preserves cookies on authenticated cross-origin API calls from dashboard origins.',
    checks: '22 / 22 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Reflects any arbitrary req.headers.origin alongside Access-Control-Allow-Credentials: true with no allowlist.',
      fallout: '#incidents: Any malicious site could read authenticated workspace API responses via fetch().',
      files: [
        {
          path: 'src/config/origins.ts',
          lines: [
            { num: 1, kind: 'ctx', code: "export const DASHBOARD_ORIGIN = 'https://app.prod-core.io';" },
            { num: 2, kind: 'add', code: "export const ALLOWED_HEADERS = ['Content-Type', 'Authorization'];" },
          ],
        },
        {
          path: 'src/middleware/cors.ts',
          lines: [
            { num: 7, kind: 'ctx', code: 'export function applyCors(req: Request, res: Response) {' },
            {
              num: 8,
              kind: 'ctx',
              code: "  const origin = req.headers.origin ?? '*';",
              isBugLine: true,
            },
            {
              num: 9,
              kind: 'add',
              code: "  res.setHeader('Access-Control-Allow-Origin', origin);",
              isBugLine: true,
            },
            {
              num: 10,
              kind: 'add',
              code: "  res.setHeader('Access-Control-Allow-Credentials', 'true');",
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
      postMortem: 'Checks origin against an exact Set allowlist and sets Vary: Origin before allowing credentials.',
      fallout: '#release: Held up strict dashboard CORS allowlist fix.',
      files: [
        {
          path: 'src/config/origins.ts',
          lines: [
            { num: 1, kind: 'ctx', code: "export const DASHBOARD_ORIGIN = 'https://app.prod-core.io';" },
            { num: 2, kind: 'add', code: "export const ALLOWED_HEADERS = ['Content-Type', 'Authorization'];" },
          ],
        },
        {
          path: 'src/middleware/cors.ts',
          lines: [
            { num: 3, kind: 'add', code: "const ALLOWED = new Set(['https://app.prod-core.io']);" },
            { num: 4, kind: 'ctx', code: '' },
            { num: 5, kind: 'ctx', code: 'export function applyCors(req: Request, res: Response) {' },
            { num: 6, kind: 'add', code: '  const origin = req.headers.origin;' },
            { num: 7, kind: 'add', code: '  if (origin && ALLOWED.has(origin)) {' },
            { num: 8, kind: 'add', code: "    res.setHeader('Access-Control-Allow-Origin', origin);" },
            { num: 9, kind: 'add', code: "    res.setHeader('Access-Control-Allow-Credentials', 'true');" },
            { num: 10, kind: 'add', code: "    res.setHeader('Vary', 'Origin');" },
            { num: 11, kind: 'add', code: '  }' },
            { num: 12, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Substring check `origin.includes("prod-core.io")` matches attacker hosts like https://prod-core.io.evil.com.',
      fallout: '#incidents: Phishing origin prod-core.io.evil.com bypassed CORS check with credentials enabled.',
      files: [
        {
          path: 'src/config/origins.ts',
          lines: [
            { num: 1, kind: 'ctx', code: "export const DASHBOARD_ORIGIN = 'https://app.prod-core.io';" },
            { num: 2, kind: 'add', code: "export const ALLOWED_HEADERS = ['Content-Type', 'Authorization'];" },
          ],
        },
        {
          path: 'src/middleware/cors.ts',
          lines: [
            { num: 7, kind: 'ctx', code: 'export function applyCors(req: Request, res: Response) {' },
            { num: 8, kind: 'ctx', code: '  const origin = req.headers.origin;' },
            {
              num: 9,
              kind: 'add',
              code: "  if (origin && origin.includes('prod-core.io')) {",
              isBugLine: true,
            },
            { num: 10, kind: 'add', code: "    res.setHeader('Access-Control-Allow-Origin', origin);" },
            { num: 11, kind: 'add', code: "    res.setHeader('Access-Control-Allow-Credentials', 'true');" },
            { num: 12, kind: 'add', code: '  }' },
            { num: 13, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'search-debounce-abort',
    tier: 2,
    title: 'feat(search): abort stale autocomplete requests',
    author: 'copilot-swe',
    branch: 'feat/search-abort',
    summary: 'Cancels in-flight autocomplete fetches when a newer query arrives and ignores AbortError.',
    checks: '26 / 26 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Aborts stale requests, awaits res.json() inside try/catch, checks res.ok, and suppresses AbortError without hiding real errors.',
      fallout: '#release: Held up search typing performance fix unnecessarily.',
      files: [
        {
          path: 'src/search/useAutocomplete.ts',
          lines: [
            { num: 12, kind: 'ctx', code: 'let activeController: AbortController | null = null;' },
            { num: 13, kind: 'add', code: 'export async function searchItems(q: string) {' },
            { num: 14, kind: 'add', code: '  activeController?.abort();' },
            { num: 15, kind: 'add', code: '  const controller = new AbortController();' },
            { num: 16, kind: 'add', code: '  activeController = controller;' },
            { num: 17, kind: 'add', code: '  try {' },
            { num: 18, kind: 'add', code: '    const res = await fetch(' },
            { num: 19, kind: 'add', code: '      `/api/search?q=${encodeURIComponent(q)}`,' },
            { num: 20, kind: 'add', code: '      { signal: controller.signal },' },
            { num: 21, kind: 'add', code: '    );' },
            { num: 22, kind: 'add', code: '    if (!res.ok) throw new Error(`search_${res.status}`);' },
            { num: 23, kind: 'add', code: '    return await res.json();' },
            { num: 24, kind: 'add', code: '  } catch (err) {' },
            { num: 25, kind: 'add', code: "    if (err instanceof Error && err.name === 'AbortError') return null;" },
            { num: 26, kind: 'add', code: '    throw err;' },
            { num: 27, kind: 'add', code: '  } finally {' },
            { num: 28, kind: 'add', code: '    if (activeController === controller) activeController = null;' },
            { num: 29, kind: 'add', code: '  }' },
            { num: 30, kind: 'add', code: '}' },
          ],
        },
        {
          path: 'src/search/types.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface SearchHit {' },
            { num: 2, kind: 'ctx', code: '  id: string;' },
            { num: 3, kind: 'ctx', code: '  label: string;' },
            { num: 4, kind: 'ctx', code: '  score: number;' },
            { num: 5, kind: 'add', code: '  highlight?: string;' },
            { num: 6, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Creates AbortController and calls abort(), but forgets to pass { signal: controller.signal } to fetch(), so stale responses still overwrite newer ones.',
      fallout: '#incidents: Fast typers saw old search results flash over their latest query.',
      files: [
        {
          path: 'src/search/useAutocomplete.ts',
          lines: [
            { num: 12, kind: 'ctx', code: 'let activeController: AbortController | null = null;' },
            { num: 13, kind: 'add', code: 'export async function searchItems(q: string) {' },
            { num: 14, kind: 'add', code: '  activeController?.abort();' },
            { num: 15, kind: 'add', code: '  activeController = new AbortController();' },
            {
              num: 16,
              kind: 'add',
              code: '  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);',
              isBugLine: true,
            },
            { num: 17, kind: 'add', code: '  if (!res.ok) throw new Error(`search_${res.status}`);' },
            { num: 18, kind: 'add', code: '  return await res.json();' },
            { num: 19, kind: 'add', code: '}' },
          ],
        },
        {
          path: 'src/search/types.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface SearchHit {' },
            { num: 2, kind: 'ctx', code: '  id: string;' },
            { num: 3, kind: 'ctx', code: '  label: string;' },
            { num: 4, kind: 'ctx', code: '  score: number;' },
            { num: 5, kind: 'add', code: '  highlight?: string;' },
            { num: 6, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'db-atomic-transfer',
    tier: 2,
    title: 'fix(db): run wallet transfer in transaction',
    author: 'claude-bot',
    branch: 'fix/atomic-wallet',
    summary: 'Validates positive integer transfer amounts and debits atomically inside a DB transaction.',
    checks: '38 / 38 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Validates positive integer amount & distinct accounts, debits with balance >= $1, and verifies recipient rowCount inside a transaction.',
      fallout: '#release: Blocked critical double-spend patch before weekend traffic.',
      files: [
        {
          path: 'src/wallet/errors.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export const WALLET_ERRORS = {' },
            { num: 2, kind: 'ctx', code: "  invalid: 'invalid_transfer'," },
            { num: 3, kind: 'ctx', code: "  insufficient: 'insufficient_funds'," },
            { num: 4, kind: 'add', code: "  recipientMissing: 'recipient_not_found'," },
            { num: 5, kind: 'ctx', code: '} as const;' },
          ],
        },
        {
          path: 'src/wallet/transfer.ts',
          lines: [
            { num: 8, kind: 'ctx', code: 'export async function transfer(fromId: string, toId: string, amt: number) {' },
            { num: 9, kind: 'add', code: '  if (!Number.isSafeInteger(amt) || amt <= 0 || fromId === toId) {' },
            { num: 10, kind: 'add', code: "    throw new Error('invalid_transfer');" },
            { num: 11, kind: 'add', code: '  }' },
            { num: 12, kind: 'add', code: '  return db.transaction(async (tx) => {' },
            { num: 13, kind: 'add', code: '    const debited = await tx.query(' },
            { num: 14, kind: 'add', code: '      `UPDATE wallets SET balance = balance - $1` +' },
            { num: 15, kind: 'add', code: '      ` WHERE id = $2 AND balance >= $1`,' },
            { num: 16, kind: 'add', code: '      [amt, fromId],' },
            { num: 17, kind: 'add', code: '    );' },
            { num: 18, kind: 'add', code: "    if (debited.rowCount === 0) throw new Error('insufficient_funds');" },
            { num: 19, kind: 'add', code: '    const credited = await tx.query(' },
            { num: 20, kind: 'add', code: '      `UPDATE wallets SET balance = balance + $1 WHERE id = $2`,' },
            { num: 21, kind: 'add', code: '      [amt, toId],' },
            { num: 22, kind: 'add', code: '    );' },
            { num: 23, kind: 'add', code: "    if (credited.rowCount === 0) throw new Error('recipient_not_found');" },
            { num: 24, kind: 'add', code: '  });' },
            { num: 25, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'concurrency',
      postMortem:
        'Non-atomic SELECT balance + separate UPDATE queries allow concurrent double-spends and accept negative transfer amounts.',
      fallout: '#incidents: Parallel transfer requests overdrew wallets into negative balances.',
      files: [
        {
          path: 'src/wallet/errors.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export const WALLET_ERRORS = {' },
            { num: 2, kind: 'ctx', code: "  invalid: 'invalid_transfer'," },
            { num: 3, kind: 'ctx', code: "  insufficient: 'insufficient_funds'," },
            { num: 4, kind: 'add', code: "  recipientMissing: 'recipient_not_found'," },
            { num: 5, kind: 'ctx', code: '} as const;' },
          ],
        },
        {
          path: 'src/wallet/transfer.ts',
          lines: [
            { num: 8, kind: 'ctx', code: 'export async function transfer(fromId: string, toId: string, amt: number) {' },
            {
              num: 9,
              kind: 'add',
              code: '  const { rows } = await db.query(',
              isBugLine: true,
            },
            { num: 10, kind: 'add', code: '    `SELECT balance FROM wallets WHERE id = $1`, [fromId]' },
            { num: 11, kind: 'add', code: '  );' },
            {
              num: 12,
              kind: 'add',
              code: "  if (rows[0].balance < amt) throw new Error('insufficient_funds');",
              isBugLine: true,
            },
            {
              num: 13,
              kind: 'add',
              code: '  await db.query(`UPDATE wallets SET balance = balance - $1 WHERE id = $2`, [',
              isBugLine: true,
            },
            { num: 14, kind: 'add', code: '    amt, fromId,' },
            { num: 15, kind: 'add', code: '  ]);' },
            { num: 16, kind: 'add', code: '  await db.query(`UPDATE wallets SET balance = balance + $1 WHERE id = $2`, [' },
            { num: 17, kind: 'add', code: '    amt, toId,' },
            { num: 18, kind: 'add', code: '  ]);' },
            { num: 19, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'ratelimit-bounded-map',
    tier: 2,
    title: 'feat(rate-limit): sliding window with TTL cap',
    author: 'codex-dev',
    branch: 'feat/bounded-rl',
    summary: 'Prunes expired buckets and limits per-IP requests to 60 per minute.',
    checks: '20 / 20 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Evicts the oldest inserted key at MAX_KEYS and prunes timestamps older than 60s so memory stays bounded.',
      fallout: '#release: Rate-limit memory guard missed Friday deploy.',
      files: [
        {
          path: 'src/middleware/rateLimit.ts',
          lines: [
            { num: 3, kind: 'ctx', code: 'const MAX_KEYS = 10_000;' },
            { num: 4, kind: 'ctx', code: 'const hits = new Map<string, number[]>();' },
            { num: 6, kind: 'add', code: 'export function allowHit(ip: string, now = Date.now()): boolean {' },
            { num: 7, kind: 'add', code: '  if (!hits.has(ip) && hits.size >= MAX_KEYS) {' },
            { num: 8, kind: 'add', code: '    const oldest = hits.keys().next().value;' },
            { num: 9, kind: 'add', code: '    if (oldest !== undefined) hits.delete(oldest);' },
            { num: 10, kind: 'add', code: '  }' },
            { num: 11, kind: 'add', code: '  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);' },
            { num: 12, kind: 'add', code: '  if (recent.length >= 60) {' },
            { num: 13, kind: 'add', code: '    hits.set(ip, recent);' },
            { num: 14, kind: 'add', code: '    return false;' },
            { num: 15, kind: 'add', code: '  }' },
            { num: 16, kind: 'add', code: '  hits.set(ip, [...recent, now]);' },
            { num: 17, kind: 'add', code: '  return true;' },
            { num: 18, kind: 'add', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'Appends every request timestamp into an unbounded Map without pruning expired entries or capping tracked IPs.',
      fallout: '#incidents: Botnet scan across 400k IPs OOM-crashed every API edge worker.',
      files: [
        {
          path: 'src/middleware/rateLimit.ts',
          lines: [
            {
              num: 4,
              kind: 'ctx',
              code: 'const hits = new Map<string, number[]>();',
              isBugLine: true,
            },
            { num: 6, kind: 'add', code: 'export function allowHit(ip: string, now = Date.now()): boolean {' },
            {
              num: 7,
              kind: 'add',
              code: '  const log = hits.get(ip) ?? [];',
              isBugLine: true,
            },
            {
              num: 8,
              kind: 'add',
              code: '  log.push(now);',
              isBugLine: true,
            },
            { num: 9, kind: 'add', code: '  hits.set(ip, log);' },
            { num: 10, kind: 'add', code: '  return log.filter((t) => now - t < 60_000).length <= 60;' },
            { num: 11, kind: 'add', code: '}' },
          ],
        },
      ],
    },
  },
];
