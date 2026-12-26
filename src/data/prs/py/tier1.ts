import type { PrScenario } from '../types';

export const PY_TIER_1_PRS: PrScenario[] = [
  {
    id: 'py-mutable-default-arg',
    tier: 1,
    title: 'feat(cart): initialize order with starter kit',
    author: 'claude-bot',
    branch: 'feat/py-order-kit',
    summary:
      "Attaches the welcome-kit SKU to a caller's item list when creating a new cart order.",
    checks: '26 / 26 passed',
    buggy: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'Mutable default argument items: list[str] = [] is created once at def time and mutates across every caller.',
      fallout:
        "#incidents: Successive users inherited previous customers' SKUs in their welcome cart.",
      files: [
        {
          path: 'app/cart/service.py',
          lines: [
            {
              num: 8,
              kind: 'add',
              code: 'def build_order(uid: str, items: list[str] = []) -> dict:',
              isBugLine: true,
            },
            { num: 9, kind: 'add', code: '    items.append("welcome-kit")' },
            { num: 10, kind: 'add', code: '    return {"uid": uid, "items": items}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Defaults items to None and copies caller input into a fresh list per invocation.',
      fallout: '#release: Held up starter-kit order builder.',
      files: [
        {
          path: 'app/cart/service.py',
          lines: [
            { num: 8, kind: 'add', code: 'def build_order(uid: str, items: list[str] | None = None) -> dict:' },
            { num: 9, kind: 'add', code: '    order_items = list(items) if items is not None else []' },
            { num: 10, kind: 'add', code: '    order_items.append("welcome-kit")' },
            { num: 11, kind: 'add', code: '    return {"uid": uid, "items": order_items}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'Assigning order_items = items still binds an alias to the shared default list literal created on function definition.',
      fallout:
        '#incidents: Cart items still bled across callers immediately after follow-up landed.',
      files: [
        {
          path: 'app/cart/service.py',
          lines: [
            {
              num: 8,
              kind: 'ctx',
              code: 'def build_order(uid: str, items: list[str] = []) -> dict:',
              isBugLine: true,
            },
            {
              num: 9,
              kind: 'add',
              code: '    order_items = items',
              isBugLine: true,
            },
            { num: 10, kind: 'del', code: '    items.append("welcome-kit")' },
            { num: 10, kind: 'add', code: '    order_items.append("welcome-kit")' },
            { num: 11, kind: 'add', code: '    return {"uid": uid, "items": order_items}' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-falsy-zero-or',
    tier: 1,
    title: 'fix(billing): default legacy org seat quota to 25',
    author: 'codex-dev',
    branch: 'fix/py-seat-fallback',
    summary:
      'Applies DEFAULT_SEATS (25) when older org documents omit the seat_limit key.',
    checks: '19 / 19 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Using or DEFAULT_SEATS treats an explicit seat_limit=0 (suspended org) as falsy and grants 25 free seats.',
      fallout:
        '#incidents: Suspended accounts gained 25 seats right after the billing deploy.',
      files: [
        {
          path: 'app/billing/quota.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'DEFAULT_SEATS = 25' },
            { num: 6, kind: 'ctx', code: 'def resolve_seat_limit(org: dict) -> int:' },
            {
              num: 7,
              kind: 'add',
              code: '    return org.get("seat_limit") or DEFAULT_SEATS',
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
        'Checks limit is None explicitly so valid zero limits stay locked at 0 while missing or None fields default to 25.',
      fallout: '#release: Held up legacy org seat quota fallback.',
      files: [
        {
          path: 'app/billing/quota.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'DEFAULT_SEATS = 25' },
            { num: 6, kind: 'ctx', code: 'def resolve_seat_limit(org: dict) -> int:' },
            { num: 7, kind: 'add', code: '    limit = org.get("seat_limit")' },
            { num: 8, kind: 'add', code: '    return DEFAULT_SEATS if limit is None else limit' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Still ends with or DEFAULT_SEATS, so when org["seat_limit"] is 0 it returns 25 instead of 0.',
      fallout:
        '#incidents: Suspended tenants with seat_limit=0 continued bypassing the lock.',
      files: [
        {
          path: 'app/billing/quota.py',
          lines: [
            { num: 4, kind: 'ctx', code: 'DEFAULT_SEATS = 25' },
            { num: 6, kind: 'ctx', code: 'def resolve_seat_limit(org: dict) -> int:' },
            { num: 7, kind: 'del', code: '    return org.get("seat_limit") or DEFAULT_SEATS' },
            {
              num: 7,
              kind: 'add',
              code: '    return org.get("seat_limit", DEFAULT_SEATS) or DEFAULT_SEATS',
              isBugLine: true,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'py-sql-fstring-inject',
    tier: 1,
    title: 'feat(store): fetch user role by email lookup',
    author: 'cursor-agent',
    branch: 'feat/py-user-lookup',
    summary:
      'Normalizes the incoming email string and queries the users table for role checks.',
    checks: '22 / 22 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Builds SQL directly with an f-string around email instead of bound query parameters.',
      fallout:
        '#incidents: Raw SQL interpolation exposed the user role lookup query to SQL injection.',
      files: [
        {
          path: 'app/store/users.py',
          lines: [
            { num: 12, kind: 'ctx', code: 'def find_user_role(cursor, raw_email: str):' },
            { num: 13, kind: 'ctx', code: '    email = raw_email.strip().lower()' },
            { num: 14, kind: 'del', code: '    cursor.execute("SELECT role FROM users WHERE email = %s", (email,))' },
            {
              num: 14,
              kind: 'add',
              code: '    sql = f"SELECT role FROM users WHERE email = \'{email}\'"',
              isBugLine: true,
            },
            {
              num: 15,
              kind: 'add',
              code: '    cursor.execute(sql)',
              isBugLine: true,
            },
            { num: 16, kind: 'ctx', code: '    return cursor.fetchone()' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Passes normalized email as a parameterized tuple argument (email,) to cursor.execute.',
      fallout: '#release: Held up email role lookup query.',
      files: [
        {
          path: 'app/store/users.py',
          lines: [
            { num: 12, kind: 'ctx', code: 'def find_user_role(cursor, raw_email: str):' },
            { num: 13, kind: 'add', code: '    email = raw_email.strip().lower()' },
            { num: 14, kind: 'add', code: '    sql = "SELECT role FROM users WHERE email = %s"' },
            { num: 15, kind: 'add', code: '    cursor.execute(sql, (email,))' },
            { num: 16, kind: 'ctx', code: '    return cursor.fetchone()' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Using Python % string formatting ("... %s" % email) still interpolates raw untrusted SQL before execute runs.',
      fallout:
        '#incidents: Swapping f-string for % formatting left SQL injection still exploitable.',
      files: [
        {
          path: 'app/store/users.py',
          lines: [
            { num: 12, kind: 'ctx', code: 'def find_user_role(cursor, raw_email: str):' },
            { num: 13, kind: 'ctx', code: '    email = raw_email.strip().lower()' },
            { num: 14, kind: 'del', code: '    sql = f"SELECT role FROM users WHERE email = \'{email}\'"' },
            {
              num: 14,
              kind: 'add',
              code: '    sql = "SELECT role FROM users WHERE email = \'%s\'" % email',
              isBugLine: true,
            },
            {
              num: 15,
              kind: 'ctx',
              code: '    cursor.execute(sql)',
              isBugLine: true,
            },
            { num: 16, kind: 'ctx', code: '    return cursor.fetchone()' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-yaml-unsafe-load',
    tier: 1,
    title: 'feat(config): parse tenant workflow YAML manifests',
    author: 'copilot-swe',
    branch: 'feat/yaml-manifest-parse',
    summary:
      'Loads tenant pipeline definitions from uploaded YAML configuration payloads.',
    checks: '14 / 14 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'yaml.load with yaml.Loader deserializes arbitrary Python object tags (!!python/object/apply), enabling code execution on untrusted YAML.',
      fallout:
        '#incidents: Untrusted YAML manifest executed arbitrary code via yaml.Loader.',
      files: [
        {
          path: 'app/config/loader.py',
          lines: [
            { num: 1, kind: 'ctx', code: 'import yaml' },
            { num: 3, kind: 'ctx', code: 'def parse_manifest(raw_yaml: str) -> dict:' },
            {
              num: 4,
              kind: 'add',
              code: '    data = yaml.load(raw_yaml, Loader=yaml.Loader)',
              isBugLine: true,
            },
            { num: 5, kind: 'add', code: '    return data or {}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Uses yaml.safe_load so only standard YAML scalars, lists, and mappings are constructed.',
      fallout: '#release: Held up tenant YAML manifest loader.',
      files: [
        {
          path: 'app/config/loader.py',
          lines: [
            { num: 1, kind: 'ctx', code: 'import yaml' },
            { num: 3, kind: 'ctx', code: 'def parse_manifest(raw_yaml: str) -> dict:' },
            { num: 4, kind: 'add', code: '    data = yaml.safe_load(raw_yaml)' },
            { num: 5, kind: 'add', code: '    return data or {}' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-is-vs-equals',
    tier: 1,
    title: 'fix(auth): verify tenant ownership on invoice read',
    author: 'claude-bot',
    branch: 'fix/invoice-org-guard',
    summary:
      'Compares caller org_id against invoice org_id before returning billing PDFs.',
    checks: '18 / 18 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Uses identity operator "is not" instead of !=; ints outside -5..256 or parsed values with equal content are distinct objects.',
      fallout:
        '#incidents: Customers with org_id > 256 received spurious 403 Forbidden errors on their own invoices.',
      files: [
        {
          path: 'app/auth/ownership.py',
          lines: [
            { num: 9, kind: 'ctx', code: 'def assert_invoice_access(user_org: int, inv_org: int) -> None:' },
            {
              num: 10,
              kind: 'add',
              code: '    if user_org is not inv_org:',
              isBugLine: true,
            },
            { num: 11, kind: 'add', code: '        raise PermissionError("org mismatch")' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Compares org IDs by value (!=) rather than object identity (is not).',
      fallout: '#release: Held up tenant ownership check on invoice access.',
      files: [
        {
          path: 'app/auth/ownership.py',
          lines: [
            { num: 9, kind: 'ctx', code: 'def assert_invoice_access(user_org: int, inv_org: int) -> None:' },
            { num: 10, kind: 'add', code: '    if user_org != inv_org:' },
            { num: 11, kind: 'add', code: '        raise PermissionError("org mismatch")' },
          ],
        },
      ],
    },
  },
  {
    id: 'py-swallow-bare-except',
    tier: 1,
    title: 'fix(billing): handle card charge errors on plan upgrade',
    author: 'codex-dev',
    branch: 'fix/upgrade-charge-resilience',
    summary:
      'Catches payment gateway errors while upgrading workspaces to Pro.',
    checks: '15 / 15 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'except Exception: pass swallows declined card and gateway errors, falling right through to activate_plan(user_id).',
      fallout:
        '#incidents: Expired cards failed charging and still unlocked Pro subscriptions for free.',
      files: [
        {
          path: 'app/billing/charge.py',
          lines: [
            { num: 14, kind: 'ctx', code: 'def upgrade_to_pro(gateway, user_id: str, cents: int) -> bool:' },
            { num: 15, kind: 'add', code: '    try:' },
            { num: 16, kind: 'add', code: '        gateway.charge(user_id, cents)' },
            {
              num: 17,
              kind: 'add',
              code: '    except Exception:',
              isBugLine: true,
            },
            {
              num: 18,
              kind: 'add',
              code: '        pass',
              isBugLine: true,
            },
            { num: 19, kind: 'ctx', code: '    activate_plan(user_id, "pro")' },
            { num: 20, kind: 'ctx', code: '    return True' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Logs PaymentError and returns False immediately so activate_plan only runs after gateway.charge succeeds.',
      fallout: '#release: Held up plan upgrade card error handler.',
      files: [
        {
          path: 'app/billing/charge.py',
          lines: [
            { num: 14, kind: 'ctx', code: 'def upgrade_to_pro(gateway, user_id: str, cents: int) -> bool:' },
            { num: 15, kind: 'add', code: '    try:' },
            { num: 16, kind: 'add', code: '        gateway.charge(user_id, cents)' },
            { num: 17, kind: 'add', code: '    except PaymentError as exc:' },
            { num: 18, kind: 'add', code: '        log.warning("charge failed: %s", exc)' },
            { num: 19, kind: 'add', code: '        return False' },
            { num: 20, kind: 'ctx', code: '    activate_plan(user_id, "pro")' },
            { num: 21, kind: 'ctx', code: '    return True' },
          ],
        },
      ],
    },
  },
];
