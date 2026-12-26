import type { PrScenario } from '../types';

export const GO_TIER_3_PRS: PrScenario[] = [
  {
    id: 'go-map-concurrent-write',
    tier: 3,
    title: 'perf(ratelimit): switch per-IP counter lock to RWMutex',
    author: 'cursor-agent',
    branch: 'perf/rwmutex-counter',
    summary:
      'Replaces full mutex locking in the per-IP rate limit store to reduce lock contention.',
    checks: '16 / 16 passed',
    buggy: {
      verdict: 'reject',
      category: 'concurrency',
      postMortem:
        'Record acquires a shared RLock while writing s.counts[ip]++ — concurrent readers/writers trigger fatal map write crash.',
      fallout:
        '#incidents: API gateway pods crashed under traffic with fatal error: concurrent map writes.',
      files: [
        {
          path: 'internal/ratelimit/store.go',
          lines: [
            { num: 14, kind: 'ctx', code: 'func (s *Store) Record(ip string) int {' },
            { num: 15, kind: 'del', code: '  s.mu.Lock()' },
            { num: 16, kind: 'del', code: '  defer s.mu.Unlock()' },
            {
              num: 15,
              kind: 'add',
              code: '  s.mu.RLock()',
              isBugLine: true,
            },
            { num: 16, kind: 'add', code: '  defer s.mu.RUnlock()' },
            {
              num: 17,
              kind: 'ctx',
              code: '  s.counts[ip]++',
              isBugLine: true,
            },
            { num: 18, kind: 'ctx', code: '  return s.counts[ip]' },
            { num: 19, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/ratelimit/config.go',
          lines: [
            { num: 5, kind: 'ctx', code: 'type Store struct {' },
            { num: 6, kind: 'add', code: '  mu     sync.RWMutex' },
            { num: 7, kind: 'ctx', code: '  counts map[string]int' },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Uses exclusive mu.Lock()/Unlock() on writes in Record while read-only lookups can safely share RLock.',
      fallout: '#release: Held up RWMutex optimization for rate limiter.',
      files: [
        {
          path: 'internal/ratelimit/store.go',
          lines: [
            { num: 14, kind: 'ctx', code: 'func (s *Store) Record(ip string) int {' },
            { num: 15, kind: 'add', code: '  s.mu.Lock()' },
            { num: 16, kind: 'add', code: '  defer s.mu.Unlock()' },
            { num: 17, kind: 'add', code: '  s.counts[ip]++' },
            { num: 18, kind: 'ctx', code: '  return s.counts[ip]' },
            { num: 19, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/ratelimit/config.go',
          lines: [
            { num: 5, kind: 'ctx', code: 'type Store struct {' },
            { num: 6, kind: 'add', code: '  mu     sync.RWMutex' },
            { num: 7, kind: 'ctx', code: '  counts map[string]int' },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-waitgroup-add-inside-goroutine',
    tier: 3,
    title: 'perf(worker): dispatch invoice PDFs concurrently',
    author: 'claude-bot',
    branch: 'perf/invoice-wg',
    summary:
      'Fans out invoice rendering across goroutines and waits for all jobs before committing.',
    checks: '21 / 21 passed',
    buggy: {
      verdict: 'reject',
      category: 'concurrency',
      postMortem:
        'Calling wg.Add(1) inside the spawned goroutine races with wg.Wait(), letting RenderBatch return before workers start.',
      fallout:
        '#incidents: Customer batch emails shipped with missing PDF attachments under worker load.',
      files: [
        {
          path: 'internal/worker/batch.go',
          lines: [
            { num: 11, kind: 'ctx', code: 'func RenderBatch(items []Invoice, fn RenderFn) {' },
            { num: 12, kind: 'add', code: '  var wg sync.WaitGroup' },
            { num: 13, kind: 'ctx', code: '  for _, inv := range items {' },
            { num: 14, kind: 'add', code: '    go func(item Invoice) {' },
            {
              num: 15,
              kind: 'add',
              code: '      wg.Add(1)',
              isBugLine: true,
            },
            { num: 16, kind: 'add', code: '      defer wg.Done()' },
            { num: 17, kind: 'add', code: '      fn(item)' },
            { num: 18, kind: 'add', code: '    }(inv)' },
            { num: 19, kind: 'ctx', code: '  }' },
            { num: 20, kind: 'ctx', code: '  wg.Wait()' },
            { num: 21, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/worker/types.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'type Invoice struct {' },
            { num: 4, kind: 'ctx', code: '  ID string' },
            { num: 5, kind: 'ctx', code: '}' },
            { num: 6, kind: 'add', code: 'type RenderFn func(Invoice)' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Increments wg.Add(1) synchronously in the loop before spawning each worker goroutine.',
      fallout: '#release: Held up concurrent invoice batch renderer.',
      files: [
        {
          path: 'internal/worker/batch.go',
          lines: [
            { num: 11, kind: 'ctx', code: 'func RenderBatch(items []Invoice, fn RenderFn) {' },
            { num: 12, kind: 'add', code: '  var wg sync.WaitGroup' },
            { num: 13, kind: 'ctx', code: '  for _, inv := range items {' },
            { num: 14, kind: 'add', code: '    wg.Add(1)' },
            { num: 15, kind: 'add', code: '    go func(item Invoice) {' },
            { num: 16, kind: 'add', code: '      defer wg.Done()' },
            { num: 17, kind: 'add', code: '      fn(item)' },
            { num: 18, kind: 'add', code: '    }(inv)' },
            { num: 19, kind: 'ctx', code: '  }' },
            { num: 20, kind: 'ctx', code: '  wg.Wait()' },
            { num: 21, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/worker/types.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'type Invoice struct {' },
            { num: 4, kind: 'ctx', code: '  ID string' },
            { num: 5, kind: 'ctx', code: '}' },
            { num: 6, kind: 'add', code: 'type RenderFn func(Invoice)' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'concurrency',
      postMortem:
        'runtime.Gosched() provides zero ordering guarantee; wg.Add(1) inside the goroutine still races with wg.Wait().',
      fallout:
        '#incidents: -race CI and production bursts still caught RenderBatch returning early.',
      files: [
        {
          path: 'internal/worker/batch.go',
          lines: [
            { num: 11, kind: 'ctx', code: 'func RenderBatch(items []Invoice, fn RenderFn) {' },
            { num: 12, kind: 'ctx', code: '  var wg sync.WaitGroup' },
            { num: 13, kind: 'ctx', code: '  for _, inv := range items {' },
            { num: 14, kind: 'ctx', code: '    go func(item Invoice) {' },
            {
              num: 15,
              kind: 'ctx',
              code: '      wg.Add(1)',
              isBugLine: true,
            },
            { num: 16, kind: 'ctx', code: '      defer wg.Done()' },
            { num: 17, kind: 'ctx', code: '      fn(item)' },
            { num: 18, kind: 'ctx', code: '    }(inv)' },
            { num: 19, kind: 'ctx', code: '  }' },
            {
              num: 20,
              kind: 'add',
              code: '  runtime.Gosched()',
              isBugLine: true,
            },
            { num: 21, kind: 'ctx', code: '  wg.Wait()' },
            { num: 22, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/worker/types.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'type Invoice struct {' },
            { num: 4, kind: 'ctx', code: '  ID string' },
            { num: 5, kind: 'ctx', code: '}' },
            { num: 6, kind: 'add', code: 'type RenderFn func(Invoice)' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-context-cancel-before-return',
    tier: 3,
    title: 'feat(db): bound export query with context timeout',
    author: 'codex-dev',
    branch: 'feat/export-ctx-timeout',
    summary:
      'Attaches a 10s deadline to export streaming queries inside OpenExport.',
    checks: '14 / 14 passed',
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'defer cancel() fires as soon as OpenExport returns, canceling ctx before the caller iterates rows.Next().',
      fallout:
        '#incidents: Every CSV export failed on the first row with context.Canceled.',
      files: [
        {
          path: 'internal/db/query.go',
          lines: [
            { num: 12, kind: 'ctx', code: 'func OpenExport(parent context.Context, db Querier) (Rows, error) {' },
            { num: 13, kind: 'add', code: '  ctx, cancel := context.WithTimeout(parent, exportTimeout)' },
            {
              num: 14,
              kind: 'add',
              code: '  defer cancel()',
              isBugLine: true,
            },
            { num: 15, kind: 'ctx', code: '  return db.QueryContext(ctx, "SELECT id FROM events")' },
            { num: 16, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/db/config.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'package db' },
            { num: 4, kind: 'add', code: 'const exportTimeout = 10 * time.Second' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Returns cancel to the caller so ctx stays alive while streaming rows, while still canceling immediately on query error.',
      fallout: '#release: Held up export query deadline wrapper.',
      files: [
        {
          path: 'internal/db/query.go',
          lines: [
            { num: 12, kind: 'ctx', code: 'func OpenExport(p context.Context, db Querier) (Rows, func(), error) {' },
            { num: 13, kind: 'add', code: '  ctx, cancel := context.WithTimeout(p, exportTimeout)' },
            { num: 14, kind: 'add', code: '  rows, err := db.QueryContext(ctx, "SELECT id FROM events")' },
            { num: 15, kind: 'add', code: '  if err != nil {' },
            { num: 16, kind: 'add', code: '    cancel()' },
            { num: 17, kind: 'add', code: '    return nil, nil, err' },
            { num: 18, kind: 'add', code: '  }' },
            { num: 19, kind: 'add', code: '  return rows, cancel, nil' },
            { num: 20, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/db/config.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'package db' },
            { num: 4, kind: 'add', code: 'const exportTimeout = 10 * time.Second' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-url-open-redirect',
    tier: 3,
    title: 'fix(auth): validate post-login redirect target',
    author: 'copilot-swe',
    branch: 'fix/redirect-sanitize',
    summary:
      'Rejects absolute external URLs in ?next= so OAuth login stays on our domain.',
    checks: '25 / 25 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Checking only strings.HasPrefix(next, "/") allows protocol-relative URLs like //evil.com that redirect off-site.',
      fallout:
        '#incidents: Phishing links with ?next=//evil.example bypassed login redirect guard.',
      files: [
        {
          path: 'internal/auth/redirect.go',
          lines: [
            { num: 8, kind: 'ctx', code: 'func SafeRedirectTarget(next string) string {' },
            {
              num: 9,
              kind: 'add',
              code: '  if strings.HasPrefix(next, "/") {',
              isBugLine: true,
            },
            { num: 10, kind: 'add', code: '    return next' },
            { num: 11, kind: 'add', code: '  }' },
            { num: 12, kind: 'ctx', code: '  return "/dashboard"' },
            { num: 13, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/auth/redirect_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestSafeRedirect(t *testing.T) {' },
            {
              num: 5,
              kind: 'add',
              code: '  if SafeRedirectTarget("https://evil.com") != "/dashboard" {',
              isBugLine: true,
            },
            { num: 6, kind: 'add', code: '    t.Fail()' },
            { num: 7, kind: 'add', code: '  }' },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Rejects protocol-relative // and backslash prefixes and confirms net/url.Parse leaves Scheme and Host empty.',
      fallout: '#release: Held up OAuth open-redirect hardening.',
      files: [
        {
          path: 'internal/auth/redirect.go',
          lines: [
            { num: 8, kind: 'ctx', code: 'func SafeRedirectTarget(next string) string {' },
            { num: 9, kind: 'add', code: '  if !strings.HasPrefix(next, "/") {' },
            { num: 10, kind: 'add', code: '    return "/dashboard"' },
            { num: 11, kind: 'add', code: '  }' },
            { num: 12, kind: 'add', code: '  if strings.HasPrefix(next, "//") || strings.Contains(next, "\\\\") {' },
            { num: 13, kind: 'add', code: '    return "/dashboard"' },
            { num: 14, kind: 'add', code: '  }' },
            { num: 15, kind: 'add', code: '  u, err := url.Parse(next)' },
            { num: 16, kind: 'add', code: '  if err != nil || u.Host != "" || u.Scheme != "" {' },
            { num: 17, kind: 'add', code: '    return "/dashboard"' },
            { num: 18, kind: 'add', code: '  }' },
            { num: 19, kind: 'ctx', code: '  return next' },
            { num: 20, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/auth/redirect_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestSafeRedirect(t *testing.T) {' },
            { num: 5, kind: 'add', code: '  if SafeRedirectTarget("//evil.com") != "/dashboard" {' },
            { num: 6, kind: 'add', code: '    t.Fail()' },
            { num: 7, kind: 'add', code: '  }' },
            { num: 8, kind: 'add', code: '  if SafeRedirectTarget("/\\\\evil.com") != "/dashboard" {' },
            { num: 9, kind: 'add', code: '    t.Fail()' },
            { num: 10, kind: 'add', code: '  }' },
            { num: 11, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'Blocking // still lets /\\evil.com through, which modern browsers normalize to //evil.com on redirect.',
      fallout:
        '#incidents: Backslash redirect ?next=/\\evil.example landed users on an external domain.',
      files: [
        {
          path: 'internal/auth/redirect.go',
          lines: [
            { num: 8, kind: 'ctx', code: 'func SafeRedirectTarget(next string) string {' },
            { num: 9, kind: 'del', code: '  if strings.HasPrefix(next, "/") {' },
            {
              num: 9,
              kind: 'add',
              code: '  if strings.HasPrefix(next, "/") && !strings.HasPrefix(next, "//") {',
              isBugLine: true,
            },
            { num: 10, kind: 'ctx', code: '    return next' },
            { num: 11, kind: 'ctx', code: '  }' },
            { num: 12, kind: 'ctx', code: '  return "/dashboard"' },
            { num: 13, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/auth/redirect_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestSafeRedirect(t *testing.T) {' },
            { num: 5, kind: 'add', code: '  if SafeRedirectTarget("//evil.com") != "/dashboard" {' },
            { num: 6, kind: 'add', code: '    t.Fail()' },
            { num: 7, kind: 'add', code: '  }' },
            { num: 8, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-retry-body-exhausted',
    tier: 3,
    title: 'feat(webhook): retry failed POST deliveries 3 times',
    author: 'claude-bot',
    branch: 'feat/webhook-retry-post',
    summary:
      'Retries failed webhook POST deliveries up to three attempts.',
    checks: '19 / 19 passed',
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'bytes.NewReader(payload) is constructed once outside the loop; retries 2 and 3 POST an empty 0-byte body at EOF.',
      fallout:
        '#incidents: Retried webhooks arrived at customer endpoints as empty bodies and failed signature validation.',
      files: [
        {
          path: 'internal/webhook/deliver.go',
          lines: [
            { num: 15, kind: 'ctx', code: 'func DeliverWithRetry(c *http.Client, url string, payload []byte) error {' },
            {
              num: 16,
              kind: 'add',
              code: '  body := bytes.NewReader(payload)',
              isBugLine: true,
            },
            { num: 17, kind: 'add', code: '  for attempt := 0; attempt < maxAttempts; attempt++ {' },
            {
              num: 18,
              kind: 'add',
              code: '    resp, err := c.Post(url, "application/json", body)',
              isBugLine: true,
            },
            { num: 19, kind: 'add', code: '    if err == nil {' },
            { num: 20, kind: 'add', code: '      resp.Body.Close()' },
            { num: 21, kind: 'add', code: '      if resp.StatusCode >= 200 && resp.StatusCode < 300 {' },
            { num: 22, kind: 'add', code: '        return nil' },
            { num: 23, kind: 'add', code: '      }' },
            { num: 24, kind: 'add', code: '    }' },
            { num: 25, kind: 'add', code: '  }' },
            { num: 26, kind: 'ctx', code: '  return errors.New("delivery failed")' },
            { num: 27, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/webhook/policy.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'package webhook' },
            { num: 4, kind: 'add', code: 'const maxAttempts = 3' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Creates a fresh bytes.NewReader(payload) inside each loop attempt so every retry transmits the full JSON payload.',
      fallout: '#release: Held up webhook retry delivery fix.',
      files: [
        {
          path: 'internal/webhook/deliver.go',
          lines: [
            { num: 15, kind: 'ctx', code: 'func DeliverWithRetry(c *http.Client, url string, payload []byte) error {' },
            { num: 16, kind: 'add', code: '  for attempt := 0; attempt < maxAttempts; attempt++ {' },
            { num: 17, kind: 'add', code: '    body := bytes.NewReader(payload)' },
            { num: 18, kind: 'add', code: '    resp, err := c.Post(url, "application/json", body)' },
            { num: 19, kind: 'add', code: '    if err == nil {' },
            { num: 20, kind: 'add', code: '      resp.Body.Close()' },
            { num: 21, kind: 'add', code: '      if resp.StatusCode >= 200 && resp.StatusCode < 300 {' },
            { num: 22, kind: 'add', code: '        return nil' },
            { num: 23, kind: 'add', code: '      }' },
            { num: 24, kind: 'add', code: '    }' },
            { num: 25, kind: 'add', code: '  }' },
            { num: 26, kind: 'ctx', code: '  return errors.New("delivery failed")' },
            { num: 27, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/webhook/policy.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'package webhook' },
            { num: 4, kind: 'add', code: 'const maxAttempts = 3' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-int-prorate-truncation',
    tier: 3,
    title: 'fix(billing): compute partial-month seat proration',
    author: 'codex-dev',
    branch: 'fix/prorate-cents',
    summary:
      'Calculates prorated cents when a customer adds seats mid-billing-cycle.',
    checks: '20 / 20 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'Integer division usedDays / totalDays truncates to 0 whenever usedDays < totalDays, making every mid-month upgrade $0.',
      fallout:
        '#incidents: Mid-cycle seat upgrades across Annual and Monthly plans were all invoiced at $0.',
      files: [
        {
          path: 'internal/billing/prorate.go',
          lines: [
            { num: 9, kind: 'ctx', code: 'func ProrateCents(monthlyCents int64, usedDays, totalDays int) int64 {' },
            { num: 10, kind: 'add', code: '  if totalDays <= 0 || usedDays <= 0 {' },
            { num: 11, kind: 'add', code: '    return 0' },
            { num: 12, kind: 'add', code: '  }' },
            {
              num: 13,
              kind: 'add',
              code: '  return int64(usedDays/totalDays) * monthlyCents',
              isBugLine: true,
            },
            { num: 14, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Multiplies int64(usedDays) * monthlyCents before dividing by int64(totalDays) to avoid integer truncation to zero.',
      fallout: '#release: Held up seat proration calculation fix.',
      files: [
        {
          path: 'internal/billing/prorate.go',
          lines: [
            { num: 9, kind: 'ctx', code: 'func ProrateCents(monthlyCents int64, usedDays, totalDays int) int64 {' },
            { num: 10, kind: 'add', code: '  if totalDays <= 0 || usedDays <= 0 {' },
            { num: 11, kind: 'add', code: '    return 0' },
            { num: 12, kind: 'add', code: '  }' },
            { num: 13, kind: 'add', code: '  return (int64(usedDays) * monthlyCents) / int64(totalDays)' },
            { num: 14, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
];
