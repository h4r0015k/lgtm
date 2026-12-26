import type { PrScenario } from '../types';

export const GO_TIER_1_PRS: PrScenario[] = [
  {
    id: 'go-http-missing-return',
    tier: 1,
    title: 'fix(api): enforce admin check before csv export',
    author: 'cursor-agent',
    branch: 'fix/admin-export-guard',
    summary:
      'Rejects non-admin callers with HTTP 403 before streaming the full user CSV payload.',
    checks: '28 / 28 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Missing return after http.Error lets execution fall straight through to streamUsersCSV(w, r).',
      fallout:
        '#incidents: Non-admin callers received 403 status headers followed by the full user CSV body.',
      files: [
        {
          path: 'internal/api/export.go',
          lines: [
            { num: 18, kind: 'ctx', code: 'func handleExport(w http.ResponseWriter, r *http.Request) {' },
            { num: 19, kind: 'ctx', code: '  u := auth.FromContext(r.Context())' },
            { num: 20, kind: 'add', code: '  if u == nil || !u.IsAdmin {' },
            {
              num: 21,
              kind: 'add',
              code: '    http.Error(w, "forbidden", http.StatusForbidden)',
              isBugLine: true,
            },
            { num: 22, kind: 'add', code: '  }', isBugLine: true },
            { num: 23, kind: 'ctx', code: '  streamUsersCSV(w, r)' },
            { num: 24, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Returns immediately after writing the 403 response so streamUsersCSV is never reached.',
      fallout: '#release: Held up admin export authorization fix before Friday cut.',
      files: [
        {
          path: 'internal/api/export.go',
          lines: [
            { num: 18, kind: 'ctx', code: 'func handleExport(w http.ResponseWriter, r *http.Request) {' },
            { num: 19, kind: 'ctx', code: '  u := auth.FromContext(r.Context())' },
            { num: 20, kind: 'add', code: '  if u == nil || !u.IsAdmin {' },
            { num: 21, kind: 'add', code: '    http.Error(w, "forbidden", http.StatusForbidden)' },
            { num: 22, kind: 'add', code: '    return' },
            { num: 23, kind: 'add', code: '  }' },
            { num: 24, kind: 'ctx', code: '  streamUsersCSV(w, r)' },
            { num: 25, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Swapped http.Error for w.WriteHeader(403) without adding return — streamUsersCSV still executes.',
      fallout:
        '#incidents: Non-admin requests sent a 403 status line followed directly by exported CSV rows.',
      files: [
        {
          path: 'internal/api/export.go',
          lines: [
            { num: 18, kind: 'ctx', code: 'func handleExport(w http.ResponseWriter, r *http.Request) {' },
            { num: 19, kind: 'ctx', code: '  u := auth.FromContext(r.Context())' },
            { num: 20, kind: 'ctx', code: '  if u == nil || !u.IsAdmin {' },
            { num: 21, kind: 'del', code: '    http.Error(w, "forbidden", http.StatusForbidden)' },
            {
              num: 21,
              kind: 'add',
              code: '    w.WriteHeader(http.StatusForbidden)',
              isBugLine: true,
            },
            { num: 22, kind: 'ctx', code: '  }', isBugLine: true },
            { num: 23, kind: 'ctx', code: '  streamUsersCSV(w, r)' },
            { num: 24, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-defer-in-loop',
    tier: 1,
    title: 'feat(sync): poll partner health endpoints in batch',
    author: 'claude-bot',
    branch: 'feat/batch-health-poll',
    summary:
      'Checks all configured partner URLs sequentially using a shared HTTP client.',
    checks: '19 / 19 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'defer runs when the enclosing function returns, not at the end of each loop iteration — holding every response body open.',
      fallout:
        '#incidents: Sync workers leaked sockets until hitting ulimit nofile and stalling keep-alive pools.',
      files: [
        {
          path: 'internal/sync/fetch.go',
          lines: [
            { num: 14, kind: 'ctx', code: 'func checkAll(client *http.Client, urls []string) int {' },
            { num: 15, kind: 'ctx', code: '  okCount := 0' },
            { num: 16, kind: 'add', code: '  for _, u := range urls {' },
            { num: 17, kind: 'add', code: '    resp, err := client.Get(u)' },
            { num: 18, kind: 'add', code: '    if err != nil {' },
            { num: 19, kind: 'add', code: '      continue' },
            { num: 20, kind: 'add', code: '    }' },
            {
              num: 21,
              kind: 'add',
              code: '    defer resp.Body.Close()',
              isBugLine: true,
            },
            { num: 22, kind: 'add', code: '    if resp.StatusCode == 200 {' },
            { num: 23, kind: 'add', code: '      okCount++' },
            { num: 24, kind: 'add', code: '    }' },
            { num: 25, kind: 'add', code: '  }' },
            { num: 26, kind: 'ctx', code: '  return okCount' },
            { num: 27, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Delegates each GET to fetchStatus where defer closes resp.Body at the end of every individual call.',
      fallout: '#release: Held up partner health poller rollout.',
      files: [
        {
          path: 'internal/sync/fetch.go',
          lines: [
            { num: 14, kind: 'ctx', code: 'func checkAll(client *http.Client, urls []string) int {' },
            { num: 15, kind: 'ctx', code: '  okCount := 0' },
            { num: 16, kind: 'add', code: '  for _, u := range urls {' },
            { num: 17, kind: 'add', code: '    if fetchStatus(client, u) == 200 {' },
            { num: 18, kind: 'add', code: '      okCount++' },
            { num: 19, kind: 'add', code: '    }' },
            { num: 20, kind: 'add', code: '  }' },
            { num: 21, kind: 'ctx', code: '  return okCount' },
            { num: 22, kind: 'ctx', code: '}' },
            { num: 24, kind: 'add', code: 'func fetchStatus(client *http.Client, u string) int {' },
            { num: 25, kind: 'add', code: '  resp, err := client.Get(u)' },
            { num: 26, kind: 'add', code: '  if err != nil {' },
            { num: 27, kind: 'add', code: '    return 0' },
            { num: 28, kind: 'add', code: '  }' },
            { num: 29, kind: 'add', code: '  defer resp.Body.Close()' },
            { num: 30, kind: 'add', code: '  _, _ = io.Copy(io.Discard, resp.Body)' },
            { num: 31, kind: 'add', code: '  return resp.StatusCode' },
            { num: 32, kind: 'add', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Wrapping defer in if resp != nil inside the loop still defers closing until checkAll returns.',
      fallout:
        '#incidents: Long partner lists exhausted file descriptors before the poller loop exited.',
      files: [
        {
          path: 'internal/sync/fetch.go',
          lines: [
            { num: 14, kind: 'ctx', code: 'func checkAll(client *http.Client, urls []string) int {' },
            { num: 15, kind: 'ctx', code: '  okCount := 0' },
            { num: 16, kind: 'ctx', code: '  for _, u := range urls {' },
            { num: 17, kind: 'ctx', code: '    resp, err := client.Get(u)' },
            { num: 18, kind: 'del', code: '    defer resp.Body.Close()' },
            { num: 18, kind: 'add', code: '    if resp != nil {' },
            {
              num: 19,
              kind: 'add',
              code: '      defer resp.Body.Close()',
              isBugLine: true,
            },
            { num: 20, kind: 'add', code: '    }' },
            { num: 21, kind: 'ctx', code: '    if err == nil && resp.StatusCode == 200 {' },
            { num: 22, kind: 'ctx', code: '      okCount++' },
            { num: 23, kind: 'ctx', code: '    }' },
            { num: 24, kind: 'ctx', code: '  }' },
            { num: 25, kind: 'ctx', code: '  return okCount' },
            { num: 26, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-nil-interface-error',
    tier: 1,
    title: 'refactor(billing): extract structured plan validator',
    author: 'codex-dev',
    branch: 'refactor/plan-validator',
    summary:
      'Returns structured ValidationError details when seat counts are non-positive.',
    checks: '22 / 22 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Returning a typed nil pointer (*ValidationError)(nil) as error yields a non-nil interface value, making err != nil always true.',
      fallout:
        '#incidents: Every checkout request failed validation with "err != nil" even on valid plans.',
      files: [
        {
          path: 'internal/billing/validate.go',
          lines: [
            { num: 10, kind: 'ctx', code: 'func ValidateSeats(seats int) error {' },
            {
              num: 11,
              kind: 'add',
              code: '  var verr *ValidationError',
              isBugLine: true,
            },
            { num: 12, kind: 'add', code: '  if seats <= 0 {' },
            { num: 13, kind: 'add', code: '    verr = &ValidationError{Field: "seats"}' },
            { num: 14, kind: 'add', code: '  }' },
            {
              num: 15,
              kind: 'add',
              code: '  return verr',
              isBugLine: true,
            },
            { num: 16, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Returns an untyped nil error directly when valid so err != nil only fires for real errors.',
      fallout: '#release: Held up structured billing validation cleanup.',
      files: [
        {
          path: 'internal/billing/validate.go',
          lines: [
            { num: 10, kind: 'ctx', code: 'func ValidateSeats(seats int) error {' },
            { num: 11, kind: 'add', code: '  if seats <= 0 {' },
            { num: 12, kind: 'add', code: '    return &ValidationError{Field: "seats"}' },
            { num: 13, kind: 'add', code: '  }' },
            { num: 14, kind: 'add', code: '  return nil' },
            { num: 15, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Explicitly assigning verr = nil still wraps concrete type *ValidationError inside the returned error interface.',
      fallout:
        '#incidents: Callers checking if err := ValidateSeats(5); err != nil still aborted valid checkouts.',
      files: [
        {
          path: 'internal/billing/validate.go',
          lines: [
            { num: 10, kind: 'ctx', code: 'func ValidateSeats(seats int) error {' },
            { num: 11, kind: 'ctx', code: '  var verr *ValidationError' },
            { num: 12, kind: 'ctx', code: '  if seats <= 0 {' },
            { num: 13, kind: 'ctx', code: '    verr = &ValidationError{Field: "seats"}' },
            { num: 14, kind: 'add', code: '  } else {' },
            {
              num: 15,
              kind: 'add',
              code: '    verr = nil',
              isBugLine: true,
            },
            { num: 16, kind: 'ctx', code: '  }' },
            {
              num: 17,
              kind: 'add',
              code: '  return verr',
              isBugLine: true,
            },
            { num: 18, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-sql-sprintf-inject',
    tier: 1,
    title: 'feat(store): lookup user role by normalized email',
    author: 'copilot-swe',
    branch: 'feat/user-role-query',
    summary:
      'Lowercases incoming email and fetches the user role for session hydration.',
    checks: '14 / 14 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Interpolates untrusted email into SQL with fmt.Sprintf instead of using a bound query parameter.',
      fallout:
        '#incidents: Login lookup query allowed SQL injection via raw email input.',
      files: [
        {
          path: 'internal/store/users.go',
          lines: [
            { num: 22, kind: 'ctx', code: 'func findRole(ctx context.Context, db *sql.DB, raw string) (string, error) {' },
            { num: 23, kind: 'ctx', code: '  email := strings.ToLower(strings.TrimSpace(raw))' },
            { num: 24, kind: 'del', code: '  row := db.QueryRowContext(ctx, qUserRole, email)' },
            {
              num: 24,
              kind: 'add',
              code: '  q := fmt.Sprintf("SELECT role FROM users WHERE email = \'%s\'", email)',
              isBugLine: true,
            },
            {
              num: 25,
              kind: 'add',
              code: '  row := db.QueryRowContext(ctx, q)',
              isBugLine: true,
            },
            { num: 26, kind: 'ctx', code: '  var role string' },
            { num: 27, kind: 'ctx', code: '  return role, row.Scan(&role)' },
            { num: 28, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Normalizes whitespace and casing, then passes email as bound SQL parameter $1.',
      fallout: '#release: Held up case-insensitive user login lookup.',
      files: [
        {
          path: 'internal/store/users.go',
          lines: [
            { num: 22, kind: 'ctx', code: 'func findRole(ctx context.Context, db *sql.DB, raw string) (string, error) {' },
            { num: 23, kind: 'add', code: '  email := strings.ToLower(strings.TrimSpace(raw))' },
            { num: 24, kind: 'add', code: '  q := "SELECT role FROM users WHERE email = $1"' },
            { num: 25, kind: 'add', code: '  row := db.QueryRowContext(ctx, q, email)' },
            { num: 26, kind: 'ctx', code: '  var role string' },
            { num: 27, kind: 'ctx', code: '  return role, row.Scan(&role)' },
            { num: 28, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-hmac-timing-compare',
    tier: 1,
    title: 'fix(webhook): validate X-Signature-256 hex digest',
    author: 'claude-bot',
    branch: 'fix/webhook-hmac-hex',
    summary:
      'Compares incoming X-Signature-256 hex signatures against the computed SHA-256 HMAC.',
    checks: '21 / 21 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Plain string == short-circuits on the first mismatched byte, leaking timing info vs hmac.Equal.',
      fallout:
        '#incidents: Webhook signature verifier failed security review for non-constant-time comparison.',
      files: [
        {
          path: 'internal/webhook/verify.go',
          lines: [
            { num: 15, kind: 'ctx', code: 'func VerifySignature(body []byte, sigHex string, secret []byte) bool {' },
            { num: 16, kind: 'ctx', code: '  mac := hmac.New(sha256.New, secret)' },
            { num: 17, kind: 'ctx', code: '  mac.Write(body)' },
            { num: 18, kind: 'add', code: '  expected := hex.EncodeToString(mac.Sum(nil))' },
            {
              num: 19,
              kind: 'add',
              code: '  return expected == sigHex',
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
      postMortem:
        'Hex-decodes the incoming signature and verifies both raw digests with constant-time hmac.Equal.',
      fallout: '#release: Held up webhook HMAC hex verification fix.',
      files: [
        {
          path: 'internal/webhook/verify.go',
          lines: [
            { num: 15, kind: 'ctx', code: 'func VerifySignature(body []byte, sigHex string, secret []byte) bool {' },
            { num: 16, kind: 'ctx', code: '  mac := hmac.New(sha256.New, secret)' },
            { num: 17, kind: 'ctx', code: '  mac.Write(body)' },
            { num: 18, kind: 'add', code: '  got, err := hex.DecodeString(sigHex)' },
            { num: 19, kind: 'add', code: '  if err != nil {' },
            { num: 20, kind: 'add', code: '    return false' },
            { num: 21, kind: 'add', code: '  }' },
            { num: 22, kind: 'add', code: '  return hmac.Equal(mac.Sum(nil), got)' },
            { num: 23, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'strings.EqualFold is still early-exit string comparison — attackers get the same byte-by-byte timing oracle.',
      fallout:
        '#incidents: Case-insensitive signature check still leaked byte-by-byte comparison timing.',
      files: [
        {
          path: 'internal/webhook/verify.go',
          lines: [
            { num: 15, kind: 'ctx', code: 'func VerifySignature(body []byte, sigHex string, secret []byte) bool {' },
            { num: 16, kind: 'ctx', code: '  mac := hmac.New(sha256.New, secret)' },
            { num: 17, kind: 'ctx', code: '  mac.Write(body)' },
            { num: 18, kind: 'ctx', code: '  expected := hex.EncodeToString(mac.Sum(nil))' },
            { num: 19, kind: 'del', code: '  return expected == sigHex' },
            {
              num: 19,
              kind: 'add',
              code: '  return strings.EqualFold(expected, sigHex)',
              isBugLine: true,
            },
            { num: 20, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-unchecked-rows-err',
    tier: 1,
    title: 'feat(reports): sum settled ledger totals by org',
    author: 'codex-dev',
    branch: 'feat/ledger-sum',
    summary:
      'Streams settled invoice rows from Postgres and sums net cents for billing reports.',
    checks: '17 / 17 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Loop ends early on mid-stream query or timeout errors when rows.Next() returns false unless rows.Err() is checked.',
      fallout:
        '#incidents: Truncated invoice totals were billed silently during transient DB read resets.',
      files: [
        {
          path: 'internal/reports/ledger.go',
          lines: [
            { num: 26, kind: 'ctx', code: 'func sumLedger(rows SQLRows) (int64, error) {' },
            { num: 27, kind: 'ctx', code: '  defer rows.Close()' },
            { num: 28, kind: 'ctx', code: '  var total int64' },
            { num: 29, kind: 'add', code: '  for rows.Next() {' },
            { num: 30, kind: 'add', code: '    var amt int64' },
            { num: 31, kind: 'add', code: '    if err := rows.Scan(&amt); err != nil {' },
            { num: 32, kind: 'add', code: '      return 0, err' },
            { num: 33, kind: 'add', code: '    }' },
            { num: 34, kind: 'add', code: '    total += amt' },
            { num: 35, kind: 'add', code: '  }' },
            {
              num: 36,
              kind: 'add',
              code: '  return total, nil',
              isBugLine: true,
            },
            { num: 37, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Defers rows.Close(), checks rows.Scan on each row, and verifies rows.Err() before returning totals.',
      fallout: '#release: Held up ledger aggregation endpoint.',
      files: [
        {
          path: 'internal/reports/ledger.go',
          lines: [
            { num: 26, kind: 'ctx', code: 'func sumLedger(rows SQLRows) (int64, error) {' },
            { num: 27, kind: 'ctx', code: '  defer rows.Close()' },
            { num: 28, kind: 'ctx', code: '  var total int64' },
            { num: 29, kind: 'ctx', code: '  for rows.Next() {' },
            { num: 30, kind: 'ctx', code: '    var amt int64' },
            { num: 31, kind: 'ctx', code: '    if err := rows.Scan(&amt); err != nil {' },
            { num: 32, kind: 'ctx', code: '      return 0, err' },
            { num: 33, kind: 'ctx', code: '    }' },
            { num: 34, kind: 'ctx', code: '    total += amt' },
            { num: 35, kind: 'ctx', code: '  }' },
            { num: 36, kind: 'add', code: '  if err := rows.Err(); err != nil {' },
            { num: 37, kind: 'add', code: '    return 0, err' },
            { num: 38, kind: 'add', code: '  }' },
            { num: 39, kind: 'add', code: '  return total, nil' },
            { num: 40, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
];
