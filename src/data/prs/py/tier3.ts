import type { PrScenario } from '../types';

export const PY_TIER_3_PRS: PrScenario[] = [
  {
    id: 'py-naive-utc-datetime',
    tier: 3,
    title: 'fix(tokens): expire stale magic-link tokens',
    author: 'cursor-agent',
    branch: 'fix/token-expiry-utc',
    summary:
      'Rejects magic-link login tokens once their UTC expires_at timestamp has passed.',
    checks: '20 / 20 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'datetime.now() returns a naive datetime while token.expires_at is UTC-aware, raising TypeError on comparison.',
      fallout:
        '#incidents: Passwordless logins threw 500 TypeError comparing offset-naive and offset-aware datetimes.',
      files: [
        {
          path: 'app/tokens/expiry.py',
          lines: [
            { num: 6, kind: 'ctx', code: 'def is_expired(token: MagicToken) -> bool:' },
            { num: 7, kind: 'del', code: '    return token.revoked or _legacy_expired(token.expires_at)' },
            {
              num: 7,
              kind: 'add',
              code: '    return token.revoked or datetime.now() > token.expires_at',
              isBugLine: true,
            },
          ],
        },
        {
          path: 'app/tokens/models.py',
          lines: [
            { num: 4, kind: 'ctx', code: '@dataclass' },
            { num: 5, kind: 'ctx', code: 'class MagicToken:' },
            { num: 6, kind: 'add', code: '    expires_at: datetime' },
            { num: 7, kind: 'add', code: '    revoked: bool' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Calls datetime.now(timezone.utc) so both operands are timezone-aware UTC datetimes.',
      fallout: '#release: Held up magic-link UTC expiration check.',
      files: [
        {
          path: 'app/tokens/expiry.py',
          lines: [
            { num: 6, kind: 'ctx', code: 'def is_expired(token: MagicToken) -> bool:' },
            { num: 7, kind: 'add', code: '    if token.revoked:' },
            { num: 8, kind: 'add', code: '        return True' },
            { num: 9, kind: 'add', code: '    now = datetime.now(timezone.utc)' },
            { num: 10, kind: 'add', code: '    return now > token.expires_at' },
          ],
        },
        {
          path: 'app/tokens/models.py',
          lines: [
            { num: 4, kind: 'ctx', code: '@dataclass' },
            { num: 5, kind: 'ctx', code: 'class MagicToken:' },
            { num: 6, kind: 'add', code: '    expires_at: datetime' },
            { num: 7, kind: 'add', code: '    revoked: bool' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-lru-cache-self-leak',
    tier: 3,
    title: 'perf(billing): memoize plan rate lookups per request',
    author: 'claude-bot',
    branch: 'perf/lru-plan-rate',
    summary:
      'Caches plan rate lookups inside TenantPricing to eliminate repeat table scans.',
    checks: '16 / 16 passed',
    buggy: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        '@lru_cache on an instance method includes self in the module-level cache key, retaining every TenantPricing instance forever.',
      fallout:
        '#incidents: API pods leaked memory linearly until OOMKilled after the memoization deploy.',
      files: [
        {
          path: 'app/billing/pricing.py',
          lines: [
            { num: 6, kind: 'ctx', code: 'class TenantPricing:' },
            { num: 7, kind: 'ctx', code: '    def __init__(self, rates: dict[str, int]):' },
            { num: 8, kind: 'ctx', code: '        self.rates = rates' },
            {
              num: 10,
              kind: 'add',
              code: '    @lru_cache(maxsize=None)',
              isBugLine: true,
            },
            { num: 11, kind: 'add', code: '    def get_rate(self, plan_id: str) -> int:' },
            { num: 12, kind: 'ctx', code: '        return self.rates.get(plan_id, DEFAULT_RATES.get(plan_id, 0))' },
          ],
        },
        {
          path: 'app/billing/models.py',
          lines: [
            { num: 3, kind: 'ctx', code: '# Shared default billing rates' },
            { num: 4, kind: 'add', code: 'DEFAULT_RATES = {"starter": 29, "pro": 99}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Moves @lru_cache(maxsize=256) onto a module-level pure function keyed only by string inputs, not transient self objects.',
      fallout: '#release: Held up bounded plan rate cache optimization.',
      files: [
        {
          path: 'app/billing/pricing.py',
          lines: [
            { num: 4, kind: 'add', code: '@lru_cache(maxsize=256)' },
            { num: 5, kind: 'add', code: 'def get_default_rate(plan_id: str) -> int:' },
            { num: 6, kind: 'add', code: '    return DEFAULT_RATES.get(plan_id, 0)' },
            { num: 8, kind: 'ctx', code: 'class TenantPricing:' },
            { num: 9, kind: 'ctx', code: '    def __init__(self, rates: dict[str, int]):' },
            { num: 10, kind: 'ctx', code: '        self.rates = rates' },
            { num: 12, kind: 'add', code: '    def get_rate(self, plan_id: str) -> int:' },
            { num: 13, kind: 'ctx', code: '        return self.rates.get(plan_id, get_default_rate(plan_id))' },
          ],
        },
        {
          path: 'app/billing/models.py',
          lines: [
            { num: 3, kind: 'ctx', code: '# Shared default billing rates' },
            { num: 4, kind: 'add', code: 'DEFAULT_RATES = {"starter": 29, "pro": 99}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'functools.cache is an alias for @lru_cache(maxsize=None) — on an instance method it still retains every self permanently.',
      fallout:
        '#incidents: Worker RSS still climbed until OOM after switching from @lru_cache to @cache.',
      files: [
        {
          path: 'app/billing/pricing.py',
          lines: [
            { num: 6, kind: 'ctx', code: 'class TenantPricing:' },
            { num: 7, kind: 'ctx', code: '    def __init__(self, rates: dict[str, int]):' },
            { num: 8, kind: 'ctx', code: '        self.rates = rates' },
            { num: 10, kind: 'del', code: '    @lru_cache(maxsize=None)' },
            {
              num: 10,
              kind: 'add',
              code: '    @cache',
              isBugLine: true,
            },
            { num: 11, kind: 'ctx', code: '    def get_rate(self, plan_id: str) -> int:' },
            { num: 12, kind: 'ctx', code: '        return self.rates.get(plan_id, DEFAULT_RATES.get(plan_id, 0))' },
          ],
        },
        {
          path: 'app/billing/models.py',
          lines: [
            { num: 3, kind: 'ctx', code: '# Shared default billing rates' },
            { num: 4, kind: 'add', code: 'DEFAULT_RATES = {"starter": 29, "pro": 99}' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-float-currency-drift',
    tier: 3,
    title: 'fix(ledger): verify split invoice line totals balance',
    author: 'codex-dev',
    branch: 'fix/split-invoice-balance',
    summary:
      'Validates that split invoice line amounts sum exactly to the invoice header total.',
    checks: '23 / 23 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Binary float arithmetic turns 0.10 + 0.20 into 0.30000000000000004 != 0.3, rejecting valid balanced invoices.',
      fallout:
        '#incidents: Customers splitting $0.30/$0.10+$0.20 invoices were blocked by rounding drift.',
      files: [
        {
          path: 'app/ledger/split.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'def split_balances(amounts: list[str], total: str) -> bool:' },
            {
              num: 5,
              kind: 'add',
              code: '    return sum(float(a) for a in amounts) == float(total)',
              isBugLine: true,
            },
          ],
        },
        {
          path: 'tests/test_split.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_split_balances():' },
            {
              num: 4,
              kind: 'add',
              code: '    assert split_balances(["0.50", "0.25"], "0.75")',
              isBugLine: true,
            },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Sums exact decimal.Decimal values from string amounts and verifies against ["0.10", "0.20"] == "0.30".',
      fallout: '#release: Held up Decimal currency split validation.',
      files: [
        {
          path: 'app/ledger/split.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'def split_balances(amounts: list[str], total: str) -> bool:' },
            { num: 5, kind: 'add', code: '    parsed = (Decimal(a) for a in amounts)' },
            { num: 6, kind: 'add', code: '    line_sum = sum(parsed, Decimal("0"))' },
            { num: 7, kind: 'add', code: '    return line_sum == Decimal(total)' },
          ],
        },
        {
          path: 'tests/test_split.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_split_balances_decimal():' },
            { num: 4, kind: 'add', code: '    assert split_balances(["0.10", "0.20"], "0.30")' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-asyncio-task-gc',
    tier: 3,
    title: 'perf(events): flush audit log events in background',
    author: 'copilot-swe',
    branch: 'perf/async-audit-fire-forget',
    summary:
      'Schedules audit event writes asynchronously so HTTP responses return immediately.',
    checks: '15 / 15 passed',
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        "The event loop holds only weak references to Tasks: discarding create_task()'s return value lets GC cancel tasks mid-flight.",
      fallout:
        '#incidents: Audit compliance events silently vanished under load with Task destroyed pending warnings.',
      files: [
        {
          path: 'app/events/dispatcher.py',
          lines: [
            { num: 6, kind: 'ctx', code: 'async def dispatch_audit(event: AuditEvent) -> None:' },
            {
              num: 7,
              kind: 'add',
              code: '    asyncio.create_task(write_audit_log(event))',
              isBugLine: true,
            },
          ],
        },
        {
          path: 'app/events/schemas.py',
          lines: [
            { num: 3, kind: 'ctx', code: '@dataclass' },
            { num: 4, kind: 'ctx', code: 'class AuditEvent:' },
            { num: 5, kind: 'add', code: '    actor: str' },
            { num: 6, kind: 'add', code: '    action: str' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Stores a strong reference in _bg_tasks set and removes it on completion via task.add_done_callback(_bg_tasks.discard).',
      fallout: '#release: Held up background audit dispatcher fix.',
      files: [
        {
          path: 'app/events/dispatcher.py',
          lines: [
            { num: 4, kind: 'add', code: '_bg_tasks: set[asyncio.Task] = set()' },
            { num: 6, kind: 'ctx', code: 'async def dispatch_audit(event: AuditEvent) -> None:' },
            { num: 7, kind: 'add', code: '    task = asyncio.create_task(write_audit_log(event))' },
            { num: 8, kind: 'add', code: '    _bg_tasks.add(task)' },
            { num: 9, kind: 'add', code: '    task.add_done_callback(_bg_tasks.discard)' },
          ],
        },
        {
          path: 'app/events/schemas.py',
          lines: [
            { num: 3, kind: 'ctx', code: '@dataclass' },
            { num: 4, kind: 'ctx', code: 'class AuditEvent:' },
            { num: 5, kind: 'add', code: '    actor: str' },
            { num: 6, kind: 'add', code: '    action: str' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Assigning task = asyncio.create_task(...) only binds a local variable that disappears as soon as dispatch_audit returns.',
      fallout:
        '#incidents: Background audit coroutines still got garbage collected during awaits.',
      files: [
        {
          path: 'app/events/dispatcher.py',
          lines: [
            { num: 6, kind: 'ctx', code: 'async def dispatch_audit(event: AuditEvent) -> None:' },
            { num: 7, kind: 'del', code: '    asyncio.create_task(write_audit_log(event))' },
            {
              num: 7,
              kind: 'add',
              code: '    task = asyncio.create_task(write_audit_log(event))',
              isBugLine: true,
            },
          ],
        },
        {
          path: 'app/events/schemas.py',
          lines: [
            { num: 3, kind: 'ctx', code: '@dataclass' },
            { num: 4, kind: 'ctx', code: 'class AuditEvent:' },
            { num: 5, kind: 'add', code: '    actor: str' },
            { num: 6, kind: 'add', code: '    action: str' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-bool-int-isinstance',
    tier: 3,
    title: 'fix(api): reject non-integer page_limit values',
    author: 'claude-bot',
    branch: 'fix/page-limit-type',
    summary:
      'Validates API quota payloads to ensure page_limit is a non-negative integer.',
    checks: '19 / 19 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'In Python bool is a subclass of int: isinstance(True, int) returns True (and True == 1), slipping past validation.',
      fallout:
        '#incidents: JSON payloads sending "page_limit": true silently persisted limit=1 instead of 400.',
      files: [
        {
          path: 'app/api/quota.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'def validate_limit(limit: object) -> int:' },
            {
              num: 5,
              kind: 'add',
              code: '    if not isinstance(limit, int) or limit < 0:',
              isBugLine: true,
            },
            { num: 6, kind: 'add', code: '        raise ValueError("limit must be int >= 0")' },
            { num: 7, kind: 'ctx', code: '    return limit' },
          ],
        },
        {
          path: 'tests/test_quota.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_validate_limit():' },
            {
              num: 4,
              kind: 'add',
              code: '    with pytest.raises(ValueError):',
              isBugLine: true,
            },
            { num: 5, kind: 'add', code: '        validate_limit("100")' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Explicitly rejects isinstance(limit, bool) before validating isinstance(limit, int), verified with True in tests.',
      fallout: '#release: Held up strict integer validation on page_limit.',
      files: [
        {
          path: 'app/api/quota.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'def validate_limit(limit: object) -> int:' },
            { num: 5, kind: 'add', code: '    if isinstance(limit, bool):' },
            { num: 6, kind: 'add', code: '        raise ValueError("bool is not a valid limit")' },
            { num: 7, kind: 'add', code: '    if not isinstance(limit, int) or limit < 0:' },
            { num: 8, kind: 'add', code: '        raise ValueError("limit must be int >= 0")' },
            { num: 9, kind: 'ctx', code: '    return limit' },
          ],
        },
        {
          path: 'tests/test_quota.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_validate_limit_rejects_bool():' },
            { num: 4, kind: 'add', code: '    with pytest.raises(ValueError):' },
            { num: 5, kind: 'add', code: '        validate_limit(True)' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-tar-slip-extractall',
    tier: 3,
    title: 'feat(imports): unpack customer tar.gz bundle upload',
    author: 'codex-dev',
    branch: 'feat/tar-bundle-import',
    summary:
      'Extracts uploaded tenant export bundles into an isolated scratch directory.',
    checks: '12 / 12 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Calling tarfile.extractall(dest_dir) without filter="data" allows ../ members and symlinks to overwrite files outside dest_dir.',
      fallout:
        '#incidents: Uploaded tar.gz archive with ../ entries overwrote files outside dest_dir.',
      files: [
        {
          path: 'app/imports/archive.py',
          lines: [
            { num: 7, kind: 'ctx', code: 'def unpack_bundle(archive_path: str, dest_dir: str) -> None:' },
            { num: 8, kind: 'add', code: '    with tarfile.open(archive_path, "r:gz") as tf:' },
            {
              num: 9,
              kind: 'add',
              code: '        tf.extractall(dest_dir)',
              isBugLine: true,
            },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Applies Python 3.12 PEP 706 filter="data" on extractall, blocking path traversal, absolute paths, and unsafe symlinks.',
      fallout: '#release: Held up tar.gz import archive extraction.',
      files: [
        {
          path: 'app/imports/archive.py',
          lines: [
            { num: 7, kind: 'ctx', code: 'def unpack_bundle(archive_path: str, dest_dir: str) -> None:' },
            { num: 8, kind: 'add', code: '    with tarfile.open(archive_path, "r:gz") as tf:' },
            { num: 9, kind: 'add', code: '        tf.extractall(dest_dir, filter="data")' },
          ],
        },
      ],
    },
  },
];
