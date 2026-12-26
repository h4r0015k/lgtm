import type { PrScenario } from '../types';

export const PY_TIER_2_PRS: PrScenario[] = [
  {
    id: 'py-late-binding-lambda',
    tier: 2,
    title: 'feat(pricing): build per-tier discount calculators',
    author: 'codex-dev',
    branch: 'feat/discount-lambdas',
    summary:
      'Returns one discount pricing callable for each configured rate in the billing matrix.',
    checks: '13 / 13 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Python closures bind loop variable rate by reference (late binding), so every lambda uses the last rate in rates.',
      fallout:
        '#incidents: Standard tier shoppers received the Enterprise 40% discount across all plans.',
      files: [
        {
          path: 'app/pricing/discounts.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def make_discounters(rates: list[float]):' },
            {
              num: 4,
              kind: 'add',
              code: '    return [lambda amt: round(amt * (1 - rate), 2) for rate in rates]',
              isBugLine: true,
            },
          ],
        },
        {
          path: 'tests/test_discounts.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_single_discount():' },
            {
              num: 4,
              kind: 'add',
              code: '    fn = make_discounters([0.1])[0]',
              isBugLine: true,
            },
            { num: 5, kind: 'add', code: '    assert fn(100) == 90.0' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Captures each rate at creation time via default argument r=rate, verified across multiple tiers in the test.',
      fallout: '#release: Held up multi-tier discount builder fix.',
      files: [
        {
          path: 'app/pricing/discounts.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def make_discounters(rates: list[float]):' },
            { num: 4, kind: 'add', code: '    fns = []' },
            { num: 5, kind: 'add', code: '    for rate in rates:' },
            { num: 6, kind: 'add', code: '        fns.append(lambda amt, r=rate: round(amt * (1 - r), 2))' },
            { num: 7, kind: 'add', code: '    return fns' },
          ],
        },
        {
          path: 'tests/test_discounts.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_multi_discounts():' },
            { num: 4, kind: 'add', code: '    fns = make_discounters([0.1, 0.25])' },
            { num: 5, kind: 'add', code: '    assert [f(100) for f in fns] == [90.0, 75.0]' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Expanding into a for loop with r = rate still binds r by reference in the loop scope — all lambdas read the last r.',
      fallout:
        '#incidents: Multi-tier discount pricing still applied the maximum discount rate to lower tiers.',
      files: [
        {
          path: 'app/pricing/discounts.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def make_discounters(rates: list[float]):' },
            { num: 4, kind: 'del', code: '    return [lambda amt: round(amt * (1 - rate), 2) for rate in rates]' },
            { num: 4, kind: 'add', code: '    fns = []' },
            { num: 5, kind: 'add', code: '    for rate in rates:' },
            { num: 6, kind: 'add', code: '        r = rate' },
            {
              num: 7,
              kind: 'add',
              code: '        fns.append(lambda amt: round(amt * (1 - r), 2))',
              isBugLine: true,
            },
            { num: 8, kind: 'add', code: '    return fns' },
          ],
        },
        {
          path: 'tests/test_discounts.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_single_discount():' },
            { num: 4, kind: 'add', code: '    assert make_discounters([0.2])[0](100) == 80.0' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-os-path-join-absolute',
    tier: 2,
    title: 'fix(files): serve signed invoice PDFs from disk',
    author: 'cursor-agent',
    branch: 'fix/py-invoice-path',
    summary:
      'Builds the on-disk path for invoice downloads beneath /var/app/invoices.',
    checks: '21 / 21 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'os.path.join(BASE_DIR, "/etc/passwd") silently discards BASE_DIR on a leading slash, and ".." traverses outside BASE_DIR.',
      fallout:
        '#incidents: Requesting filename=/etc/passwd or ../app.env bypassed invoice root confinement.',
      files: [
        {
          path: 'app/files/invoices.py',
          lines: [
            { num: 5, kind: 'ctx', code: 'BASE_DIR = "/var/app/invoices"' },
            { num: 7, kind: 'ctx', code: 'def resolve_invoice(filename: str) -> str:' },
            {
              num: 8,
              kind: 'add',
              code: '    return os.path.join(BASE_DIR, filename)',
              isBugLine: true,
            },
          ],
        },
        {
          path: 'tests/test_invoices.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'def test_resolve_invoice():' },
            {
              num: 5,
              kind: 'add',
              code: '    assert resolve_invoice("2026-01.pdf").endswith("2026-01.pdf")',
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
        'Resolves root and target via pathlib and enforces target.is_relative_to(root), stopping both leading / and .. escapes.',
      fallout: '#release: Held up invoice path confinement fix.',
      files: [
        {
          path: 'app/files/invoices.py',
          lines: [
            { num: 5, kind: 'ctx', code: 'BASE_DIR = "/var/app/invoices"' },
            { num: 7, kind: 'ctx', code: 'def resolve_invoice(filename: str) -> Path:' },
            { num: 8, kind: 'add', code: '    root = Path(BASE_DIR).resolve()' },
            { num: 9, kind: 'add', code: '    target = (root / filename).resolve()' },
            { num: 10, kind: 'add', code: '    if not target.is_relative_to(root):' },
            { num: 11, kind: 'add', code: '        raise ValueError("invalid invoice path")' },
            { num: 12, kind: 'add', code: '    return target' },
          ],
        },
        {
          path: 'tests/test_invoices.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'def test_resolve_invoice_rejects_escape():' },
            { num: 5, kind: 'add', code: '    with pytest.raises(ValueError):' },
            { num: 6, kind: 'add', code: '        resolve_invoice("/etc/passwd")' },
            { num: 7, kind: 'add', code: '    with pytest.raises(ValueError):' },
            { num: 8, kind: 'add', code: '        resolve_invoice("../secret.pdf")' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Checking ".." in filename before os.path.join is still bypassed by a leading slash ("/etc/passwd" drops BASE_DIR).',
      fallout:
        '#incidents: Arbitrary absolute paths still returned host config files via os.path.join.',
      files: [
        {
          path: 'app/files/invoices.py',
          lines: [
            { num: 5, kind: 'ctx', code: 'BASE_DIR = "/var/app/invoices"' },
            { num: 7, kind: 'ctx', code: 'def resolve_invoice(filename: str) -> str:' },
            {
              num: 8,
              kind: 'add',
              code: '    if ".." in filename:',
              isBugLine: true,
            },
            { num: 9, kind: 'add', code: '        raise ValueError("invalid path")' },
            {
              num: 10,
              kind: 'ctx',
              code: '    return os.path.join(BASE_DIR, filename)',
              isBugLine: true,
            },
          ],
        },
        {
          path: 'tests/test_invoices.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'def test_blocks_dotdot():' },
            { num: 5, kind: 'add', code: '    with pytest.raises(ValueError):' },
            { num: 6, kind: 'add', code: '        resolve_invoice("../x.pdf")' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-async-blocking-call',
    tier: 2,
    title: 'feat(api): fetch CRM lead profile asynchronously',
    author: 'claude-bot',
    branch: 'feat/async-lead-enrich',
    summary:
      'Enriches signup webhooks concurrently in the FastAPI event loop.',
    checks: '16 / 16 passed',
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Calls synchronous requests.get inside async def, blocking the entire asyncio event loop on network I/O.',
      fallout:
        '#incidents: Slow CRM responses froze FastAPI worker health checks and caused 504 timeouts.',
      files: [
        {
          path: 'app/api/enrich.py',
          lines: [
            { num: 8, kind: 'ctx', code: 'async def enrich_lead(lead_id: str) -> LeadProfile:' },
            { num: 9, kind: 'add', code: '    url = f"{CRM_BASE}/leads/{lead_id}"' },
            {
              num: 10,
              kind: 'add',
              code: '    resp = requests.get(url, timeout=5)',
              isBugLine: true,
            },
            { num: 11, kind: 'add', code: '    resp.raise_for_status()' },
            { num: 12, kind: 'add', code: '    return LeadProfile(**resp.json())' },
          ],
        },
        {
          path: 'app/api/models.py',
          lines: [
            { num: 4, kind: 'ctx', code: '@dataclass' },
            { num: 5, kind: 'ctx', code: 'class LeadProfile:' },
            { num: 6, kind: 'add', code: '    email: str' },
            { num: 7, kind: 'add', code: '    company: str' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Awaits non-blocking httpx.AsyncClient with explicit timeout inside the async coroutine.',
      fallout: '#release: Held up async CRM enrichment endpoint.',
      files: [
        {
          path: 'app/api/enrich.py',
          lines: [
            { num: 8, kind: 'ctx', code: 'async def enrich_lead(lead_id: str) -> LeadProfile:' },
            { num: 9, kind: 'add', code: '    url = f"{CRM_BASE}/leads/{lead_id}"' },
            { num: 10, kind: 'add', code: '    async with httpx.AsyncClient(timeout=5.0) as client:' },
            { num: 11, kind: 'add', code: '        resp = await client.get(url)' },
            { num: 12, kind: 'add', code: '    resp.raise_for_status()' },
            { num: 13, kind: 'add', code: '    return LeadProfile(**resp.json())' },
          ],
        },
        {
          path: 'app/api/models.py',
          lines: [
            { num: 4, kind: 'ctx', code: '@dataclass' },
            { num: 5, kind: 'ctx', code: 'class LeadProfile:' },
            { num: 6, kind: 'add', code: '    email: str' },
            { num: 7, kind: 'add', code: '    company: str' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-shallow-copy-nested',
    tier: 2,
    title: 'fix(flags): isolate per-tenant feature limits',
    author: 'copilot-swe',
    branch: 'fix/tenant-config-copy',
    summary:
      "Clones DEFAULT_CONFIG before applying a tenant's custom seat allowance.",
    checks: '14 / 14 passed',
    buggy: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'dict.copy() is shallow — mutating cfg["limits"]["seats"] writes into shared DEFAULT_CONFIG["limits"].',
      fallout:
        '#incidents: One enterprise customer upgrading to 500 seats raised free-tier quotas globally.',
      files: [
        {
          path: 'app/flags/config.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'DEFAULT_CONFIG = {"tier": "free", "limits": {"seats": 5}}' },
            { num: 6, kind: 'ctx', code: 'def build_tenant_config(seats: int) -> dict:' },
            {
              num: 7,
              kind: 'add',
              code: '    cfg = DEFAULT_CONFIG.copy()',
              isBugLine: true,
            },
            {
              num: 8,
              kind: 'add',
              code: '    cfg["limits"]["seats"] = seats',
              isBugLine: true,
            },
            { num: 9, kind: 'ctx', code: '    return cfg' },
          ],
        },
        {
          path: 'tests/test_flags.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_tenant_config():' },
            { num: 4, kind: 'add', code: '    cfg = build_tenant_config(50)' },
            {
              num: 5,
              kind: 'add',
              code: '    assert cfg is not DEFAULT_CONFIG',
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
        'Uses copy.deepcopy(DEFAULT_CONFIG) so nested limit dicts are isolated per tenant and verified in the test.',
      fallout: '#release: Held up tenant feature limit isolation fix.',
      files: [
        {
          path: 'app/flags/config.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'DEFAULT_CONFIG = {"tier": "free", "limits": {"seats": 5}}' },
            { num: 6, kind: 'ctx', code: 'def build_tenant_config(seats: int) -> dict:' },
            { num: 7, kind: 'add', code: '    cfg = copy.deepcopy(DEFAULT_CONFIG)' },
            { num: 8, kind: 'add', code: '    cfg["limits"]["seats"] = seats' },
            { num: 9, kind: 'add', code: '    cfg["tier"] = "custom"' },
            { num: 10, kind: 'ctx', code: '    return cfg' },
          ],
        },
        {
          path: 'tests/test_flags.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_tenant_config_isolation():' },
            { num: 4, kind: 'add', code: '    build_tenant_config(50)' },
            { num: 5, kind: 'add', code: '    assert DEFAULT_CONFIG["limits"]["seats"] == 5' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'Dictionary unpacking {**DEFAULT_CONFIG} is still a shallow copy sharing the nested limits dictionary reference.',
      fallout:
        '#incidents: Default workspace limits continued drifting across tenants.',
      files: [
        {
          path: 'app/flags/config.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'DEFAULT_CONFIG = {"tier": "free", "limits": {"seats": 5}}' },
            { num: 6, kind: 'ctx', code: 'def build_tenant_config(seats: int) -> dict:' },
            { num: 7, kind: 'del', code: '    cfg = DEFAULT_CONFIG.copy()' },
            {
              num: 7,
              kind: 'add',
              code: '    cfg = {**DEFAULT_CONFIG}',
              isBugLine: true,
            },
            { num: 8, kind: 'ctx', code: '    cfg["limits"]["seats"] = seats' },
            { num: 9, kind: 'ctx', code: '    return cfg' },
          ],
        },
        {
          path: 'tests/test_flags.py',
          lines: [
            { num: 3, kind: 'ctx', code: 'def test_tenant_config():' },
            { num: 4, kind: 'add', code: '    assert build_tenant_config(50)["limits"]["seats"] == 50' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-re-match-anchor',
    tier: 2,
    title: 'fix(auth): allow SSO auto-join for @acme.com emails',
    author: 'claude-bot',
    branch: 'fix/acme-domain-regex',
    summary:
      'Matches corporate email addresses before provisioning default SSO workspace seats.',
    checks: '20 / 20 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        're.match matches only at the start without a full-string end check, allowing "attacker@acme.com.evil.org".',
      fallout:
        '#incidents: External domain lookalike addresses auto-joined the internal Acme workspace.',
      files: [
        {
          path: 'app/auth/domains.py',
          lines: [
            { num: 5, kind: 'ctx', code: 'def is_acme_email(email: str) -> bool:' },
            { num: 6, kind: 'add', code: '    normalized = email.strip().lower()' },
            {
              num: 7,
              kind: 'add',
              code: '    return bool(re.match(r"^[a-z0-9._-]+@acme\\.com", normalized))',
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
        'Uses re.fullmatch so the entire normalized email must match the pattern from start to end.',
      fallout: '#release: Held up SSO domain verification fix.',
      files: [
        {
          path: 'app/auth/domains.py',
          lines: [
            { num: 5, kind: 'ctx', code: 'def is_acme_email(email: str) -> bool:' },
            { num: 6, kind: 'add', code: '    normalized = email.strip().lower()' },
            { num: 7, kind: 'add', code: '    return bool(re.fullmatch(r"[a-z0-9._-]+@acme\\.com", normalized))' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        're.search with only a trailing $ anchor allows arbitrary prefixes like "evil@attacker.io a@acme.com".',
      fallout:
        '#incidents: Prefixed bogus emails passed the $-only regex check.',
      files: [
        {
          path: 'app/auth/domains.py',
          lines: [
            { num: 5, kind: 'ctx', code: 'def is_acme_email(email: str) -> bool:' },
            { num: 6, kind: 'ctx', code: '    normalized = email.strip().lower()' },
            { num: 7, kind: 'del', code: '    return bool(re.match(r"^[a-z0-9._-]+@acme\\.com", normalized))' },
            {
              num: 7,
              kind: 'add',
              code: '    return bool(re.search(r"[a-z0-9._-]+@acme\\.com$", normalized))',
              isBugLine: true,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'py-hmac-compare-digest',
    tier: 2,
    title: 'fix(webhooks): verify webhook SHA-256 signature',
    author: 'codex-dev',
    branch: 'fix/py-hmac-verify',
    summary:
      'Checks webhook request authenticity against the shared endpoint signing secret.',
    checks: '17 / 17 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Plain string == short-circuits on the first mismatched byte instead of using constant-time hmac.compare_digest.',
      fallout:
        '#incidents: Webhook signature verifier failed security review for non-constant-time comparison.',
      files: [
        {
          path: 'app/webhooks/signature.py',
          lines: [
            { num: 7, kind: 'ctx', code: 'def verify_sig(body: bytes, sig_hex: str, secret: bytes) -> bool:' },
            { num: 8, kind: 'add', code: '    mac = hmac.new(secret, body, hashlib.sha256)' },
            { num: 9, kind: 'add', code: '    expected = mac.hexdigest()' },
            {
              num: 10,
              kind: 'add',
              code: '    return expected == sig_hex.lower()',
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
        'Uses hmac.compare_digest to compare the computed hex digest and header signature in constant time.',
      fallout: '#release: Held up webhook HMAC constant-time comparison fix.',
      files: [
        {
          path: 'app/webhooks/signature.py',
          lines: [
            { num: 7, kind: 'ctx', code: 'def verify_sig(body: bytes, sig_hex: str, secret: bytes) -> bool:' },
            { num: 8, kind: 'add', code: '    mac = hmac.new(secret, body, hashlib.sha256)' },
            { num: 9, kind: 'add', code: '    expected = mac.hexdigest()' },
            { num: 10, kind: 'add', code: '    return hmac.compare_digest(expected, sig_hex.lower())' },
          ],
        },
      ],
    },
  },
];
