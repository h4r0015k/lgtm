import type { PrScenario } from './types';

export const TIER_3_PRS: PrScenario[] = [
  {
    id: 'tokens-secret-fallback',
    tier: 3,
    title: 'feat(tokens): add edge-safe signing helper',
    author: 'claude-bot',
    branch: 'feat/edge-sign',
    summary: 'Adds unified JWT signing helper compatible with both local dev and Edge runtimes.',
    checks: '44 / 44 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Hardcoded fallback secret lets anyone forge valid session tokens if JWT_SECRET is missing in an environment.',
      fallout: '#incidents: Missing env var in staging-prod mirror silently used "dev-local-secret".',
      files: [
        {
          path: 'src/auth/signToken.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export async function signUserJwt(payload: TokenClaims): Promise<string> {' },
            {
              num: 5,
              kind: 'add',
              code: "  const secret = process.env.JWT_SECRET ?? 'dev-local-secret';",
              isBugLine: true,
            },
            { num: 6, kind: 'ctx', code: '  const key = new TextEncoder().encode(secret);' },
            { num: 7, kind: 'ctx', code: "  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).sign(key);" },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/auth/claims.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface TokenClaims {' },
            { num: 2, kind: 'ctx', code: '  sub: string;' },
            { num: 3, kind: 'ctx', code: '  orgId: string;' },
            { num: 4, kind: 'ctx', code: '  role: string;' },
            { num: 5, kind: 'add', code: '  exp?: number;' },
            { num: 6, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Fails fast with an explicit error when JWT_SECRET is missing instead of using a default secret.',
      fallout: '#release: Held up edge-compatible JWT signing refactor.',
      files: [
        {
          path: 'src/auth/signToken.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export async function signUserJwt(payload: TokenClaims): Promise<string> {' },
            { num: 5, kind: 'add', code: '  const secret = process.env.JWT_SECRET;' },
            { num: 6, kind: 'add', code: "  if (!secret) throw new Error('missing_jwt_secret');" },
            { num: 7, kind: 'ctx', code: '  const key = new TextEncoder().encode(secret);' },
            { num: 8, kind: 'ctx', code: "  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).sign(key);" },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/auth/claims.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface TokenClaims {' },
            { num: 2, kind: 'ctx', code: '  sub: string;' },
            { num: 3, kind: 'ctx', code: '  orgId: string;' },
            { num: 4, kind: 'ctx', code: '  role: string;' },
            { num: 5, kind: 'add', code: '  exp?: number;' },
            { num: 6, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'regex-global-state',
    tier: 3,
    title: 'perf(validation): hoist email regex to module scope',
    author: 'codex-dev',
    branch: 'perf/regex-hoist',
    summary: 'Avoids re-compiling the email pattern on every signup validation call.',
    checks: '30 / 30 passed',
    buggy: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'Using /g on a RegExp with .test() mutates regex.lastIndex across calls, making every second valid email fail.',
      fallout: '#incidents: Signups dropped 50% — users passed only when retrying an even number of times.',
      files: [
        {
          path: 'src/utils/validateEmail.ts',
          lines: [
            {
              num: 1,
              kind: 'add',
              code: 'const EMAIL_RE = /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/g;',
              isBugLine: true,
            },
            { num: 2, kind: 'ctx', code: '' },
            { num: 3, kind: 'ctx', code: 'export function isValidEmail(value: string): boolean {' },
            { num: 4, kind: 'del', code: '  return /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(value);' },
            {
              num: 4,
              kind: 'add',
              code: '  return EMAIL_RE.test(value);',
              isBugLine: true,
            },
            { num: 5, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Hoists the pattern without the stateful /g flag so repeated .test() calls remain stateless.',
      fallout: '#release: Blocked zero-allocation email regex hoist.',
      files: [
        {
          path: 'src/utils/validateEmail.ts',
          lines: [
            { num: 1, kind: 'add', code: 'const EMAIL_RE = /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/;' },
            { num: 2, kind: 'ctx', code: '' },
            { num: 3, kind: 'ctx', code: 'export function isValidEmail(value: string): boolean {' },
            { num: 4, kind: 'del', code: '  return /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(value);' },
            { num: 4, kind: 'add', code: '  return EMAIL_RE.test(value);' },
            { num: 5, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'invoices-idor',
    tier: 3,
    title: 'feat(invoices): download team invoice PDF',
    author: 'cursor-agent',
    branch: 'feat/invoice-pdf',
    summary: 'Streams archived PDF invoices to authenticated dashboard users.',
    checks: '28 / 28 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Checks req.user exists, but loads invoices.findById(req.params.id) without verifying invoice.orgId === req.user.orgId (IDOR).',
      fallout: '#incidents: Logged-in users could enumerate sequential invoice IDs across any org.',
      files: [
        {
          path: 'src/types/invoice.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface InvoiceRecord {' },
            { num: 2, kind: 'ctx', code: '  id: string;' },
            { num: 3, kind: 'ctx', code: '  orgId: string;' },
            { num: 4, kind: 'add', code: '  pdfPath: string;' },
            { num: 5, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/routes/invoices.ts',
          lines: [
            { num: 15, kind: 'ctx', code: 'export async function getInvoicePdf(req: AuthedReq, res: Response) {' },
            { num: 16, kind: 'ctx', code: "  if (!req.user) return res.status(401).end('unauthorized');" },
            {
              num: 17,
              kind: 'add',
              code: '  const invoice = await invoices.findById(req.params.id);',
              isBugLine: true,
            },
            { num: 18, kind: 'ctx', code: "  if (!invoice) return res.status(404).end('not found');" },
            {
              num: 19,
              kind: 'ctx',
              code: '  return res.sendFile(invoice.pdfPath);',
              isBugLine: true,
            },
            { num: 20, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Verifies invoice.orgId === req.user.orgId before serving any PDF.',
      fallout: '#release: Held up tenant-scoped invoice PDF download endpoint.',
      files: [
        {
          path: 'src/types/invoice.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface InvoiceRecord {' },
            { num: 2, kind: 'ctx', code: '  id: string;' },
            { num: 3, kind: 'ctx', code: '  orgId: string;' },
            { num: 4, kind: 'add', code: '  pdfPath: string;' },
            { num: 5, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/routes/invoices.ts',
          lines: [
            { num: 15, kind: 'ctx', code: 'export async function getInvoicePdf(req: AuthedReq, res: Response) {' },
            { num: 16, kind: 'ctx', code: "  if (!req.user) return res.status(401).end('unauthorized');" },
            { num: 17, kind: 'add', code: '  const invoice = await invoices.findById(req.params.id);' },
            { num: 18, kind: 'add', code: '  if (!invoice || invoice.orgId !== req.user.orgId) {' },
            { num: 19, kind: 'add', code: "    return res.status(404).end('not found');" },
            { num: 20, kind: 'add', code: '  }' },
            { num: 21, kind: 'ctx', code: '  return res.sendFile(invoice.pdfPath);' },
            { num: 22, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Checks req.query.orgId against req.user.orgId instead of invoice.orgId — passing your own ?orgId still downloads any foreign invoice.',
      fallout: '#incidents: Adding ?orgId=myOrg leaked every other tenant PDF by sequential ID.',
      files: [
        {
          path: 'src/types/invoice.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface InvoiceRecord {' },
            { num: 2, kind: 'ctx', code: '  id: string;' },
            { num: 3, kind: 'ctx', code: '  orgId: string;' },
            { num: 4, kind: 'add', code: '  pdfPath: string;' },
            { num: 5, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/routes/invoices.ts',
          lines: [
            { num: 15, kind: 'ctx', code: 'export async function getInvoicePdf(req: AuthedReq, res: Response) {' },
            { num: 16, kind: 'ctx', code: "  if (!req.user) return res.status(401).end('unauthorized');" },
            {
              num: 17,
              kind: 'add',
              code: '  if (req.query.orgId !== req.user.orgId) {',
              isBugLine: true,
            },
            { num: 18, kind: 'add', code: "    return res.status(403).end('forbidden');" },
            { num: 19, kind: 'add', code: '  }' },
            {
              num: 20,
              kind: 'ctx',
              code: '  const invoice = await invoices.findById(req.params.id);',
              isBugLine: true,
            },
            { num: 21, kind: 'ctx', code: "  if (!invoice) return res.status(404).end('not found');" },
            { num: 22, kind: 'ctx', code: '  return res.sendFile(invoice.pdfPath);' },
            { num: 23, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'oauth-open-redirect',
    tier: 3,
    title: 'feat(auth): preserve returnUrl after OAuth',
    author: 'claude-bot',
    branch: 'feat/oauth-return',
    summary: 'Redirects users back to their intended relative app path after OAuth callback.',
    checks: '35 / 35 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'startsWith("/") passes protocol-relative URLs like //evil.com, creating an open redirect after OAuth login.',
      fallout: '#incidents: Phishing link ?next=//evil-login.example abused during Monday campaign.',
      files: [
        {
          path: 'src/routes/oauthCallback.ts',
          lines: [
            { num: 20, kind: 'ctx', code: 'export function redirectAfterLogin(req: Request, res: Response) {' },
            { num: 21, kind: 'ctx', code: "  const next = String(req.query.next ?? '/dashboard');" },
            {
              num: 22,
              kind: 'add',
              code: "  const target = next.startsWith('/') ? next : '/dashboard';",
              isBugLine: true,
            },
            {
              num: 23,
              kind: 'ctx',
              code: '  return res.redirect(target);',
              isBugLine: true,
            },
            { num: 24, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Rejects // and validates parsed URL origin and normalized pathname against APP_ORIGIN.',
      fallout: '#release: Held up OAuth returnUrl validation before login update.',
      files: [
        {
          path: 'src/routes/oauthCallback.ts',
          lines: [
            { num: 18, kind: 'add', code: "const APP_ORIGIN = 'https://app.prod-core.io';" },
            { num: 20, kind: 'ctx', code: 'export function redirectAfterLogin(req: Request, res: Response) {' },
            { num: 21, kind: 'ctx', code: "  const next = String(req.query.next ?? '/dashboard');" },
            { num: 22, kind: 'add', code: '  const url = new URL(next, APP_ORIGIN);' },
            { num: 23, kind: 'add', code: "  const safe = next.startsWith('/') && !next.startsWith('//') &&" },
            { num: 24, kind: 'add', code: "    url.origin === APP_ORIGIN && !url.pathname.startsWith('//');" },
            { num: 25, kind: 'add', code: "  return res.redirect(safe ? url.pathname + url.search : '/dashboard');" },
            { num: 26, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'avatars-unbounded-cache',
    tier: 3,
    title: 'perf(avatars): cache signed S3 avatar URLs',
    author: 'copilot-swe',
    branch: 'perf/avatar-cache',
    summary: 'Caches presigned S3 avatar URLs in memory to reduce AWS SDK signing calls.',
    checks: '23 / 23 passed',
    buggy: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'Unbounded module Map caches every unique URL forever with no TTL or max-size eviction — leaks memory and serves expired S3 URLs.',
      fallout:
        '#incidents: Node pods OOM-killed after 14 hours; expired S3 URLs returned 403 AccessDenied (Request has expired).',
      files: [
        {
          path: 'src/media/avatarCache.ts',
          lines: [
            {
              num: 2,
              kind: 'add',
              code: 'const urlCache = new Map<string, string>();',
              isBugLine: true,
            },
            { num: 4, kind: 'ctx', code: 'export async function getAvatarUrl(req: Request, key: string) {' },
            {
              num: 5,
              kind: 'add',
              code: '  const cached = urlCache.get(req.originalUrl);',
              isBugLine: true,
            },
            { num: 6, kind: 'add', code: '  if (cached) return cached;' },
            { num: 7, kind: 'ctx', code: '  const signed = await signS3GetUrl(key, { expiresIn: 900 });' },
            {
              num: 8,
              kind: 'add',
              code: '  urlCache.set(req.originalUrl, signed);',
              isBugLine: true,
            },
            { num: 9, kind: 'ctx', code: '  return signed;' },
            { num: 10, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Keys by S3 key, enforces a 600s TTL (shorter than 900s signature expiry), and bounds Map size at 2,000 entries.',
      fallout: '#release: Held up bounded S3 signing cache optimization.',
      files: [
        {
          path: 'src/media/avatarCache.ts',
          lines: [
            { num: 2, kind: 'add', code: 'const urlCache = new Map<string, { url: string; exp: number }>();' },
            { num: 4, kind: 'ctx', code: 'export async function getAvatarUrl(key: string, now = Date.now()) {' },
            { num: 5, kind: 'add', code: '  const hit = urlCache.get(key);' },
            { num: 6, kind: 'add', code: '  if (hit && hit.exp > now) return hit.url;' },
            { num: 7, kind: 'add', code: '  const url = await signS3GetUrl(key, { expiresIn: 900 });' },
            { num: 8, kind: 'add', code: '  if (!urlCache.has(key) && urlCache.size >= 2_000) {' },
            { num: 9, kind: 'add', code: '    const oldest = urlCache.keys().next().value;' },
            { num: 10, kind: 'add', code: '    if (oldest !== undefined) urlCache.delete(oldest);' },
            { num: 11, kind: 'add', code: '  }' },
            { num: 12, kind: 'add', code: '  urlCache.set(key, { url, exp: now + 600_000 });' },
            { num: 13, kind: 'ctx', code: '  return url;' },
            { num: 14, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'credits-toctou-race',
    tier: 3,
    title: 'feat(credits): deduct AI credits before run',
    author: 'codex-dev',
    branch: 'feat/credit-deduct',
    summary: 'Checks workspace balance before launching an AI job and persists the new balance.',
    checks: '25 / 25 passed',
    buggy: {
      verdict: 'reject',
      category: 'concurrency',
      postMortem:
        'Non-atomic read-check-write (TOCTOU): concurrent requests read the same starting balance and bypass deduction.',
      fallout: '#incidents: One free-tier user fired 40 parallel runs and drained $600 of GPU quota.',
      files: [
        {
          path: 'src/billing/creditPlans.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export const JOB_CREDIT_COST = {' },
            { num: 2, kind: 'ctx', code: '  standard: 1,' },
            { num: 3, kind: 'add', code: '  priority: 3,' },
            { num: 4, kind: 'ctx', code: '} as const;' },
          ],
        },
        {
          path: 'src/billing/credits.ts',
          lines: [
            { num: 9, kind: 'ctx', code: 'export async function consumeCredits(orgId: string, cost: number) {' },
            {
              num: 10,
              kind: 'add',
              code: '  const bal = await kv.getCredits(orgId);',
              isBugLine: true,
            },
            {
              num: 11,
              kind: 'add',
              code: "  if (bal < cost) throw new Error('no_credits');",
              isBugLine: true,
            },
            {
              num: 12,
              kind: 'add',
              code: '  await kv.setCredits(orgId, bal - cost);',
              isBugLine: true,
            },
            { num: 13, kind: 'ctx', code: '  return bal - cost;' },
            { num: 14, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Uses an atomic conditional DB deduction so concurrent AI jobs cannot spend the same balance twice.',
      fallout: '#release: Held up atomic credit deduction fix while free-tier traffic climbed.',
      files: [
        {
          path: 'src/billing/creditPlans.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export const JOB_CREDIT_COST = {' },
            { num: 2, kind: 'ctx', code: '  standard: 1,' },
            { num: 3, kind: 'add', code: '  priority: 3,' },
            { num: 4, kind: 'ctx', code: '} as const;' },
          ],
        },
        {
          path: 'src/billing/credits.ts',
          lines: [
            { num: 9, kind: 'ctx', code: 'export async function consumeCredits(orgId: string, cost: number) {' },
            { num: 10, kind: 'add', code: "  if (!Number.isSafeInteger(cost) || cost <= 0) throw new Error('bad_cost');" },
            { num: 11, kind: 'add', code: '  const next = await db.deductCreditsIfSufficient(orgId, cost);' },
            { num: 12, kind: 'add', code: "  if (next === null) throw new Error('no_credits');" },
            { num: 13, kind: 'ctx', code: '  return next;' },
            { num: 14, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'cache-promise-poisoning',
    tier: 3,
    title: 'perf(flags): deduplicate concurrent flag lookups',
    author: 'claude-bot',
    branch: 'perf/flag-dedup',
    summary: 'Shares an in-flight Promise per workspace so burst traffic hits Redis only once.',
    checks: '26 / 26 passed',
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Never evicts inflight in .finally() — a transient Redis error permanently poisons lookups and resolved Promises serve stale flags forever.',
      fallout: '#incidents: A 2-second Redis hiccup permanently broke feature flags until pod restart.',
      files: [
        {
          path: 'src/flags/loadFlags.ts',
          lines: [
            { num: 3, kind: 'ctx', code: 'const inflight = new Map<string, Promise<Flags>>();' },
            { num: 5, kind: 'ctx', code: 'export function getWorkspaceFlags(orgId: string): Promise<Flags> {' },
            { num: 6, kind: 'add', code: '  let req = inflight.get(orgId);' },
            {
              num: 7,
              kind: 'add',
              code: '  if (!req) {',
              isBugLine: true,
            },
            {
              num: 8,
              kind: 'add',
              code: '    req = redis.fetchFlags(orgId);',
              isBugLine: true,
            },
            {
              num: 9,
              kind: 'add',
              code: '    inflight.set(orgId, req);',
              isBugLine: true,
            },
            { num: 10, kind: 'add', code: '  }' },
            { num: 11, kind: 'ctx', code: '  return req;' },
            { num: 12, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/flags/types.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface Flags {' },
            { num: 2, kind: 'ctx', code: '  billingV2: boolean;' },
            { num: 3, kind: 'add', code: '  auditExport: boolean;' },
            { num: 4, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem: 'Attaches .finally(() => inflight.delete(orgId)) so both fulfilled and rejected requests evict cleanly.',
      fallout: '#release: Held up thundering-herd flag deduplication fix.',
      files: [
        {
          path: 'src/flags/loadFlags.ts',
          lines: [
            { num: 3, kind: 'ctx', code: 'const inflight = new Map<string, Promise<Flags>>();' },
            { num: 5, kind: 'ctx', code: 'export function getWorkspaceFlags(orgId: string): Promise<Flags> {' },
            { num: 6, kind: 'add', code: '  let req = inflight.get(orgId);' },
            { num: 7, kind: 'add', code: '  if (!req) {' },
            { num: 8, kind: 'add', code: '    req = redis.fetchFlags(orgId).finally(() => inflight.delete(orgId));' },
            { num: 9, kind: 'add', code: '    inflight.set(orgId, req);' },
            { num: 10, kind: 'add', code: '  }' },
            { num: 11, kind: 'ctx', code: '  return req;' },
            { num: 12, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/flags/types.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface Flags {' },
            { num: 2, kind: 'ctx', code: '  billingV2: boolean;' },
            { num: 3, kind: 'add', code: '  auditExport: boolean;' },
            { num: 4, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Evicts inside .then(...) instead of .finally(...) — a rejected Redis call never reaches .then() and still poisons the Map forever.',
      fallout: '#incidents: Transient Redis timeout left rejected Promises stuck in inflight across all requests.',
      files: [
        {
          path: 'src/flags/loadFlags.ts',
          lines: [
            { num: 3, kind: 'ctx', code: 'const inflight = new Map<string, Promise<Flags>>();' },
            { num: 5, kind: 'ctx', code: 'export function getWorkspaceFlags(orgId: string): Promise<Flags> {' },
            { num: 6, kind: 'ctx', code: '  let req = inflight.get(orgId);' },
            { num: 7, kind: 'ctx', code: '  if (!req) {' },
            { num: 8, kind: 'del', code: '    req = redis.fetchFlags(orgId);' },
            {
              num: 8,
              kind: 'add',
              code: '    req = redis.fetchFlags(orgId).then((f) => {',
              isBugLine: true,
            },
            {
              num: 9,
              kind: 'add',
              code: '      inflight.delete(orgId);',
              isBugLine: true,
            },
            { num: 10, kind: 'add', code: '      return f;' },
            { num: 11, kind: 'add', code: '    });' },
            { num: 12, kind: 'ctx', code: '    inflight.set(orgId, req);' },
            { num: 13, kind: 'ctx', code: '  }' },
            { num: 14, kind: 'ctx', code: '  return req;' },
            { num: 15, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/flags/types.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export interface Flags {' },
            { num: 2, kind: 'ctx', code: '  billingV2: boolean;' },
            { num: 3, kind: 'add', code: '  auditExport: boolean;' },
            { num: 4, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'http-jitter-backoff',
    tier: 3,
    title: 'fix(http): add jittered backoff on 503',
    author: 'claude-bot',
    branch: 'fix/retry-backoff',
    summary: 'Retries idempotent GET calls up to 3 times on 503/429 with capped jittered delay.',
    checks: '31 / 31 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Initial fetch plus up to 3 jittered retries on 503/429, cancelling discarded response bodies to avoid socket leaks.',
      fallout: '#release: Blocked retry resilience patch right before Friday traffic peak.',
      files: [
        {
          path: 'src/net/fetchWithRetry.ts',
          lines: [
            { num: 5, kind: 'ctx', code: 'export async function getWithRetry(url: string): Promise<Response> {' },
            { num: 6, kind: 'add', code: '  for (let attempt = 0; attempt < 3; attempt++) {' },
            { num: 7, kind: 'add', code: '    const res = await fetch(url);' },
            { num: 8, kind: 'add', code: '    if (res.status !== 503 && res.status !== 429) return res;' },
            { num: 9, kind: 'add', code: '    await res.body?.cancel();' },
            { num: 10, kind: 'add', code: '    const jitter = Math.random() * 120;' },
            { num: 11, kind: 'add', code: '    await sleep(150 * 2 ** attempt + jitter);' },
            { num: 12, kind: 'add', code: '  }' },
            { num: 13, kind: 'add', code: '  return fetch(url);' },
            { num: 14, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Forgets await on sleep(), omits body cancellation, and retries deterministic 4xx statuses (400/401/404) without delay.',
      fallout: '#incidents: Bad auth tokens triggered rapid 4-call bursts and leaked undici sockets.',
      files: [
        {
          path: 'src/net/fetchWithRetry.ts',
          lines: [
            { num: 5, kind: 'ctx', code: 'export async function getWithRetry(url: string): Promise<Response> {' },
            { num: 6, kind: 'add', code: '  for (let attempt = 0; attempt < 3; attempt++) {' },
            { num: 7, kind: 'add', code: '    const res = await fetch(url);' },
            {
              num: 8,
              kind: 'add',
              code: '    if (res.ok) return res;',
              isBugLine: true,
            },
            {
              num: 9,
              kind: 'add',
              code: '    sleep(150 * 2 ** attempt);',
              isBugLine: true,
            },
            { num: 10, kind: 'add', code: '  }' },
            { num: 11, kind: 'add', code: '  return fetch(url);' },
            { num: 12, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'auth-safe-redirect',
    tier: 3,
    title: 'fix(auth): validate safe relative redirect',
    author: 'copilot-swe',
    branch: 'fix/safe-next-url',
    summary: 'Rejects protocol-relative URLs and verifies resolved URL matches the app origin.',
    checks: '27 / 27 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Rejects // prefixes, verifies parsed.origin matches APP_ORIGIN, and blocks normalized // pathnames like /a/..//evil.com.',
      fallout: '#release: Delayed OAuth security fix for Monday campaign.',
      files: [
        {
          path: 'src/routes/safeRedirect.ts',
          lines: [
            { num: 3, kind: 'ctx', code: "const APP_ORIGIN = 'https://app.prod-core.io';" },
            { num: 5, kind: 'ctx', code: 'export function safeNextPath(raw?: string): string {' },
            { num: 6, kind: 'add', code: "  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {" },
            { num: 7, kind: 'add', code: "    return '/dashboard';" },
            { num: 8, kind: 'add', code: '  }' },
            { num: 9, kind: 'add', code: '  try {' },
            { num: 10, kind: 'add', code: '    const parsed = new URL(raw, APP_ORIGIN);' },
            { num: 11, kind: 'add', code: "    if (parsed.origin !== APP_ORIGIN || parsed.pathname.startsWith('//')) {" },
            { num: 12, kind: 'add', code: "      return '/dashboard';" },
            { num: 13, kind: 'add', code: '    }' },
            { num: 14, kind: 'add', code: '    return `${parsed.pathname}${parsed.search}`;' },
            { num: 15, kind: 'add', code: '  } catch {' },
            { num: 16, kind: 'add', code: "    return '/dashboard';" },
            { num: 17, kind: 'add', code: '  }' },
            { num: 18, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Parses raw with new URL(raw, APP_ORIGIN) without enforcing parsed.origin === APP_ORIGIN, allowing https://evil.com.',
      fallout: '#incidents: Absolute external ?next=https://evil.com URLs bypassed redirect sanitizer.',
      files: [
        {
          path: 'src/routes/safeRedirect.ts',
          lines: [
            { num: 3, kind: 'ctx', code: "const APP_ORIGIN = 'https://app.prod-core.io';" },
            { num: 5, kind: 'ctx', code: 'export function safeNextPath(raw?: string): string {' },
            { num: 6, kind: 'add', code: '  try {' },
            {
              num: 7,
              kind: 'add',
              code: "    const parsed = new URL(raw ?? '/dashboard', APP_ORIGIN);",
              isBugLine: true,
            },
            {
              num: 8,
              kind: 'add',
              code: '    return parsed.href;',
              isBugLine: true,
            },
            { num: 9, kind: 'add', code: '  } catch {' },
            { num: 10, kind: 'add', code: "    return '/dashboard';" },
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
        'Checks raw string prefix only without URL normalization — `/\\evil.com` or `/a/..//evil.com` still bypasses startsWith("//").',
      fallout: '#incidents: Backslash payload ?next=/\\evil.com redirected Chrome users off-site.',
      files: [
        {
          path: 'src/routes/safeRedirect.ts',
          lines: [
            { num: 5, kind: 'ctx', code: 'export function safeNextPath(raw?: string): string {' },
            {
              num: 6,
              kind: 'add',
              code: "  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {",
              isBugLine: true,
            },
            { num: 7, kind: 'add', code: "    return '/dashboard';" },
            { num: 8, kind: 'add', code: '  }' },
            {
              num: 9,
              kind: 'add',
              code: '  return raw;',
              isBugLine: true,
            },
            { num: 10, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'webhook-timing-safe',
    tier: 3,
    title: 'fix(webhooks): constant-time HMAC signature check',
    author: 'codex-dev',
    branch: 'fix/webhook-hmac',
    summary: 'Verifies incoming Stripe webhook HMAC signatures against env signing secret.',
    checks: '34 / 34 passed',
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Validates exact 64-char hex format and buffer byte length before calling crypto.timingSafeEqual.',
      fallout: '#release: Blocked webhook signature hardening fix right before deploy.',
      files: [
        {
          path: 'src/webhooks/headers.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export function extractSigHeader(h: Headers): string {' },
            { num: 2, kind: 'del', code: "  return h.get('x-signature') ?? '';" },
            { num: 2, kind: 'add', code: "  return (h.get('x-signature') ?? '').trim();" },
            { num: 3, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/webhooks/verifyHmac.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export function verifyWebhookSig(' },
            { num: 5, kind: 'ctx', code: '  rawBody: Buffer,' },
            { num: 6, kind: 'ctx', code: '  sigHex: string,' },
            { num: 7, kind: 'ctx', code: '  secret: string,' },
            { num: 8, kind: 'ctx', code: '): boolean {' },
            { num: 9, kind: 'add', code: '  if (!/^[0-9a-f]{64}$/i.test(sigHex)) return false;' },
            { num: 10, kind: 'add', code: "  const expected = createHmac('sha256', secret).update(rawBody).digest();" },
            { num: 11, kind: 'add', code: "  const received = Buffer.from(sigHex, 'hex');" },
            { num: 12, kind: 'add', code: '  if (expected.length !== received.length) return false;' },
            { num: 13, kind: 'add', code: '  return timingSafeEqual(expected, received);' },
            { num: 14, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Compares HMAC hex digests with === (early-exit timing side-channel) instead of crypto.timingSafeEqual.',
      fallout: '#incidents: Security audit flagged non-constant-time webhook signature verification.',
      files: [
        {
          path: 'src/webhooks/headers.ts',
          lines: [
            { num: 1, kind: 'ctx', code: 'export function extractSigHeader(h: Headers): string {' },
            { num: 2, kind: 'del', code: "  return h.get('x-signature') ?? '';" },
            { num: 2, kind: 'add', code: "  return (h.get('x-signature') ?? '').trim();" },
            { num: 3, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'src/webhooks/verifyHmac.ts',
          lines: [
            { num: 4, kind: 'ctx', code: 'export function verifyWebhookSig(' },
            { num: 5, kind: 'ctx', code: '  rawBody: Buffer,' },
            { num: 6, kind: 'ctx', code: '  sigHex: string,' },
            { num: 7, kind: 'ctx', code: '  secret: string,' },
            { num: 8, kind: 'ctx', code: '): boolean {' },
            { num: 9, kind: 'add', code: "  const expected = createHmac('sha256', secret).update(rawBody);" },
            {
              num: 10,
              kind: 'add',
              code: "  return expected.digest('hex') === sigHex;",
              isBugLine: true,
            },
            { num: 11, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
];
