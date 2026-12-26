import type { PrScenario } from '../types';

export const GO_TIER_2_PRS: PrScenario[] = [
  {
    id: 'go-slice-append-alias',
    tier: 2,
    title: 'fix(policy): append scoped role to workspace defaults',
    author: 'codex-dev',
    branch: 'fix/scoped-role-slice',
    summary:
      'Builds a role list from the default two-role prefix plus an explicit org capability.',
    checks: '15 / 15 passed',
    buggy: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'defaultRoles[:2] retains cap == 3, so append mutates defaultRoles[2] in-place across requests; test never inspects defaultRoles.',
      fallout:
        '#incidents: One tenant adding "auditor" overwrote the global "billing" role for all orgs.',
      files: [
        {
          path: 'internal/policy/roles.go',
          lines: [
            { num: 5, kind: 'ctx', code: 'var defaultRoles = []string{"viewer", "editor", "billing"}' },
            { num: 6, kind: 'ctx', code: 'func BuildRoles(extra string) []string {' },
            {
              num: 7,
              kind: 'add',
              code: '  base := defaultRoles[:2]',
              isBugLine: true,
            },
            {
              num: 8,
              kind: 'add',
              code: '  return append(base, extra)',
              isBugLine: true,
            },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/policy/roles_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestBuildRoles(t *testing.T) {' },
            {
              num: 5,
              kind: 'add',
              code: '  got := BuildRoles("billing")',
              isBugLine: true,
            },
            { num: 6, kind: 'add', code: '  if len(got) != 3 {' },
            { num: 7, kind: 'add', code: '    t.Fatalf("want 3")' },
            { num: 8, kind: 'add', code: '  }' },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Caps capacity with full-slice expression defaultRoles[:2:2] so append allocates a fresh backing array.',
      fallout: '#release: Held up workspace role builder fix.',
      files: [
        {
          path: 'internal/policy/roles.go',
          lines: [
            { num: 5, kind: 'ctx', code: 'var defaultRoles = []string{"viewer", "editor", "billing"}' },
            { num: 6, kind: 'ctx', code: 'func BuildRoles(extra string) []string {' },
            { num: 7, kind: 'add', code: '  base := defaultRoles[:2:2]' },
            { num: 8, kind: 'add', code: '  if extra == "" {' },
            { num: 9, kind: 'add', code: '    return base' },
            { num: 10, kind: 'add', code: '  }' },
            { num: 11, kind: 'add', code: '  return append(base, extra)' },
            { num: 12, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/policy/roles_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestBuildRoles(t *testing.T) {' },
            { num: 5, kind: 'add', code: '  _ = BuildRoles("auditor")' },
            { num: 6, kind: 'add', code: '  if defaultRoles[2] != "billing" {' },
            { num: 7, kind: 'add', code: '    t.Fatalf("mutated defaultRoles")' },
            { num: 8, kind: 'add', code: '  }' },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'state',
      postMortem:
        'Reslicing base[:len(base)] keeps the exact same backing array and capacity — append still overwrites defaultRoles[2].',
      fallout:
        '#incidents: Cross-tenant role leakage persisted immediately after the follow-up commit shipped.',
      files: [
        {
          path: 'internal/policy/roles.go',
          lines: [
            { num: 5, kind: 'ctx', code: 'var defaultRoles = []string{"viewer", "editor", "billing"}' },
            { num: 6, kind: 'ctx', code: 'func BuildRoles(extra string) []string {' },
            { num: 7, kind: 'ctx', code: '  base := defaultRoles[:2]' },
            { num: 8, kind: 'del', code: '  return append(base, extra)' },
            {
              num: 8,
              kind: 'add',
              code: '  out := base[:len(base)]',
              isBugLine: true,
            },
            {
              num: 9,
              kind: 'add',
              code: '  return append(out, extra)',
              isBugLine: true,
            },
            { num: 10, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/policy/roles_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestBuildRoles(t *testing.T) {' },
            { num: 5, kind: 'add', code: '  got := BuildRoles("billing")' },
            { num: 6, kind: 'add', code: '  if got[2] != "billing" {' },
            { num: 7, kind: 'add', code: '    t.Fatalf("bad role")' },
            { num: 8, kind: 'add', code: '  }' },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-mutex-copy-value',
    tier: 2,
    title: 'feat(cache): track per-node hit count safely',
    author: 'claude-bot',
    branch: 'feat/hit-counter-mutex',
    summary:
      'Adds a mutex-guarded HitCounter helper to record L1 cache hits across workers.',
    checks: '12 / 12 passed',
    buggy: {
      verdict: 'reject',
      category: 'concurrency',
      postMortem:
        'Inc() takes a value receiver, copying sync.Mutex by value and incrementing a discarded local copy instead of mutating c.',
      fallout:
        '#incidents: Cache hit telemetry flatlined at zero in prod and go vet flagged mutex copy.',
      files: [
        {
          path: 'internal/cache/metrics.go',
          lines: [
            { num: 5, kind: 'ctx', code: 'type HitCounter struct {' },
            { num: 6, kind: 'ctx', code: '  mu   sync.Mutex' },
            { num: 7, kind: 'ctx', code: '  hits int' },
            { num: 8, kind: 'ctx', code: '}' },
            {
              num: 10,
              kind: 'add',
              code: 'func (c HitCounter) Inc() {',
              isBugLine: true,
            },
            { num: 11, kind: 'add', code: '  c.mu.Lock()' },
            { num: 12, kind: 'add', code: '  c.hits++' },
            { num: 13, kind: 'add', code: '  c.mu.Unlock()' },
            { num: 14, kind: 'add', code: '}' },
          ],
        },
        {
          path: 'internal/cache/metrics_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestHitCounterSmoke(t *testing.T) {' },
            { num: 5, kind: 'add', code: '  var c HitCounter' },
            { num: 6, kind: 'add', code: '  c.Inc()' },
            {
              num: 7,
              kind: 'add',
              code: '  if c.hits < 0 {',
              isBugLine: true,
            },
            { num: 8, kind: 'add', code: '    t.Fatalf("negative hits")' },
            { num: 9, kind: 'add', code: '  }' },
            { num: 10, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Uses a pointer receiver (*HitCounter) on Inc so the embedded sync.Mutex is never copied and updates persist.',
      fallout: '#release: Held up L1 cache hit counter instrumentation.',
      files: [
        {
          path: 'internal/cache/metrics.go',
          lines: [
            { num: 5, kind: 'ctx', code: 'type HitCounter struct {' },
            { num: 6, kind: 'ctx', code: '  mu   sync.Mutex' },
            { num: 7, kind: 'ctx', code: '  hits int' },
            { num: 8, kind: 'ctx', code: '}' },
            { num: 10, kind: 'add', code: 'func (c *HitCounter) Inc() {' },
            { num: 11, kind: 'add', code: '  c.mu.Lock()' },
            { num: 12, kind: 'add', code: '  defer c.mu.Unlock()' },
            { num: 13, kind: 'add', code: '  c.hits++' },
            { num: 14, kind: 'add', code: '}' },
          ],
        },
        {
          path: 'internal/cache/metrics_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestHitCounter(t *testing.T) {' },
            { num: 5, kind: 'ctx', code: '  var c HitCounter' },
            { num: 6, kind: 'add', code: '  c.Inc()' },
            { num: 7, kind: 'add', code: '  if c.hits != 1 {' },
            { num: 8, kind: 'add', code: '    t.Fatalf("want 1")' },
            { num: 9, kind: 'add', code: '  }' },
            { num: 10, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-goroutine-unbuffered-leak',
    tier: 2,
    title: 'perf(search): race timeout on first backend result',
    author: 'copilot-swe',
    branch: 'perf/search-ctx-race',
    summary:
      'Returns ctx.Err() promptly when search deadlines expire before the worker finishes.',
    checks: '24 / 24 passed',
    buggy: {
      verdict: 'reject',
      category: 'concurrency',
      postMortem:
        'ch is unbuffered: when <-ctx.Done() returns first, the spawned goroutine blocks forever sending on ch.',
      fallout:
        '#incidents: Timed-out searches leaked goroutines until service pods OOMKilled.',
      files: [
        {
          path: 'internal/search/fanout.go',
          lines: [
            { num: 12, kind: 'ctx', code: 'func QueryWithCancel(ctx context.Context, fn SearchFn) (Result, error) {' },
            {
              num: 13,
              kind: 'add',
              code: '  ch := make(chan Result)',
              isBugLine: true,
            },
            {
              num: 14,
              kind: 'add',
              code: '  go func() { ch <- fn() }()',
              isBugLine: true,
            },
            { num: 15, kind: 'ctx', code: '  select {' },
            { num: 16, kind: 'ctx', code: '  case res := <-ch:' },
            { num: 17, kind: 'ctx', code: '    return res, nil' },
            { num: 18, kind: 'ctx', code: '  case <-ctx.Done():' },
            { num: 19, kind: 'ctx', code: '    return Result{}, ctx.Err()' },
            { num: 20, kind: 'ctx', code: '  }' },
            { num: 21, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/search/types.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'type Result struct {' },
            { num: 4, kind: 'ctx', code: '  Hits []string' },
            { num: 5, kind: 'ctx', code: '}' },
            { num: 6, kind: 'add', code: 'type SearchFn func() Result' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Allocates buffer size 1 on ch so the background goroutine completes its send and exits even after ctx cancels.',
      fallout: '#release: Held up search timeout cancellation fix.',
      files: [
        {
          path: 'internal/search/fanout.go',
          lines: [
            { num: 12, kind: 'ctx', code: 'func QueryWithCancel(ctx context.Context, fn SearchFn) (Result, error) {' },
            { num: 13, kind: 'add', code: '  ch := make(chan Result, 1)' },
            { num: 14, kind: 'add', code: '  go func() { ch <- fn() }()' },
            { num: 15, kind: 'add', code: '  select {' },
            { num: 16, kind: 'add', code: '  case res := <-ch:' },
            { num: 17, kind: 'add', code: '    return res, nil' },
            { num: 18, kind: 'ctx', code: '  case <-ctx.Done():' },
            { num: 19, kind: 'ctx', code: '    return Result{}, ctx.Err()' },
            { num: 20, kind: 'ctx', code: '  }' },
            { num: 21, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/search/types.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'type Result struct {' },
            { num: 4, kind: 'ctx', code: '  Hits []string' },
            { num: 5, kind: 'ctx', code: '}' },
            { num: 6, kind: 'add', code: 'type SearchFn func() Result' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'concurrency',
      postMortem:
        'Closing ch from the receiver on <-ctx.Done() makes the sender goroutine panic with send on closed channel.',
      fallout:
        '#incidents: Every request cancellation crashed the search service with panic: send on closed channel.',
      files: [
        {
          path: 'internal/search/fanout.go',
          lines: [
            { num: 12, kind: 'ctx', code: 'func QueryWithCancel(ctx context.Context, fn SearchFn) (Result, error) {' },
            { num: 13, kind: 'ctx', code: '  ch := make(chan Result)' },
            { num: 14, kind: 'ctx', code: '  go func() { ch <- fn() }()' },
            { num: 15, kind: 'ctx', code: '  select {' },
            { num: 16, kind: 'ctx', code: '  case res := <-ch:' },
            { num: 17, kind: 'ctx', code: '    return res, nil' },
            { num: 18, kind: 'ctx', code: '  case <-ctx.Done():' },
            {
              num: 19,
              kind: 'add',
              code: '    close(ch)',
              isBugLine: true,
            },
            { num: 20, kind: 'ctx', code: '    return Result{}, ctx.Err()' },
            { num: 21, kind: 'ctx', code: '  }' },
            { num: 22, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/search/types.go',
          lines: [
            { num: 3, kind: 'ctx', code: 'type Result struct {' },
            { num: 4, kind: 'ctx', code: '  Hits []string' },
            { num: 5, kind: 'ctx', code: '}' },
            { num: 6, kind: 'add', code: 'type SearchFn func() Result' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-http-default-client-timeout',
    tier: 2,
    title: 'feat(payments): relay card webhook to gateway',
    author: 'cursor-agent',
    branch: 'feat/gateway-relay',
    summary:
      'Forwards settlement notifications to the external card gateway endpoint.',
    checks: '18 / 18 passed',
    buggy: {
      verdict: 'reject',
      category: 'async',
      postMortem:
        'Uses http.NewRequest (dropping caller ctx) and http.DefaultClient (which has zero Timeout and can hang indefinitely).',
      fallout:
        '#incidents: Hung gateway sockets pinned worker goroutines during an upstream brownout.',
      files: [
        {
          path: 'internal/payments/gateway.go',
          lines: [
            { num: 16, kind: 'ctx', code: 'func PostGateway(ctx context.Context, url string, b []byte) (int, error) {' },
            {
              num: 17,
              kind: 'add',
              code: '  req, err := http.NewRequest("POST", url, bytes.NewReader(b))',
              isBugLine: true,
            },
            { num: 18, kind: 'add', code: '  if err != nil {' },
            { num: 19, kind: 'add', code: '    return 0, err' },
            { num: 20, kind: 'add', code: '  }' },
            {
              num: 21,
              kind: 'add',
              code: '  resp, err := http.DefaultClient.Do(req)',
              isBugLine: true,
            },
            { num: 22, kind: 'add', code: '  if err != nil {' },
            { num: 23, kind: 'add', code: '    return 0, err' },
            { num: 24, kind: 'add', code: '  }' },
            { num: 25, kind: 'add', code: '  defer resp.Body.Close()' },
            { num: 26, kind: 'add', code: '  return resp.StatusCode, nil' },
            { num: 27, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Propagates caller context via NewRequestWithContext and enforces an explicit 3s timeout on a dedicated http.Client.',
      fallout: '#release: Held up gateway client timeout fix.',
      files: [
        {
          path: 'internal/payments/gateway.go',
          lines: [
            { num: 15, kind: 'ctx', code: 'var gwClient = &http.Client{Timeout: 3 * time.Second}' },
            { num: 16, kind: 'ctx', code: 'func PostGateway(ctx context.Context, url string, b []byte) (int, error) {' },
            { num: 17, kind: 'add', code: '  req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewReader(b))' },
            { num: 18, kind: 'add', code: '  if err != nil {' },
            { num: 19, kind: 'add', code: '    return 0, err' },
            { num: 20, kind: 'add', code: '  }' },
            { num: 21, kind: 'add', code: '  resp, err := gwClient.Do(req)' },
            { num: 22, kind: 'add', code: '  if err != nil {' },
            { num: 23, kind: 'add', code: '    return 0, err' },
            { num: 24, kind: 'add', code: '  }' },
            { num: 25, kind: 'add', code: '  defer resp.Body.Close()' },
            { num: 26, kind: 'add', code: '  return resp.StatusCode, nil' },
            { num: 27, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-json-number-precision',
    tier: 2,
    title: 'feat(webhook): parse 64-bit event_id from payload',
    author: 'claude-bot',
    branch: 'feat/parse-event-id',
    summary:
      'Extracts the 64-bit snowflake event_id from incoming billing webhook JSON.',
    checks: '20 / 20 passed',
    buggy: {
      verdict: 'reject',
      category: 'logic',
      postMortem:
        'json.Unmarshal into map[string]any decodes numbers as float64, corrupting 64-bit IDs above 2^53 (9007199254740993 -> ...992).',
      fallout:
        '#incidents: Deduplication collided adjacent 64-bit webhook event IDs and dropped retries.',
      files: [
        {
          path: 'internal/webhook/payload.go',
          lines: [
            { num: 9, kind: 'ctx', code: 'func ExtractEventID(raw []byte) (int64, error) {' },
            {
              num: 10,
              kind: 'add',
              code: '  var m map[string]any',
              isBugLine: true,
            },
            { num: 11, kind: 'add', code: '  if err := json.Unmarshal(raw, &m); err != nil {' },
            { num: 12, kind: 'add', code: '    return 0, err' },
            { num: 13, kind: 'add', code: '  }' },
            {
              num: 14,
              kind: 'add',
              code: '  f, _ := m["event_id"].(float64)',
              isBugLine: true,
            },
            { num: 15, kind: 'add', code: '  return int64(f), nil' },
            { num: 16, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/webhook/payload_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestExtractEventID(t *testing.T) {' },
            {
              num: 5,
              kind: 'add',
              code: '  id, err := ExtractEventID([]byte(`{"event_id":1042}`))',
              isBugLine: true,
            },
            { num: 6, kind: 'add', code: '  if err != nil || id != 1042 {' },
            { num: 7, kind: 'add', code: '    t.FailNow()' },
            { num: 8, kind: 'add', code: '  }' },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Unmarshals directly into a typed int64 struct field, preserving full 64-bit precision verified against 2^53 + 1.',
      fallout: '#release: Held up snowflake event_id parser fix.',
      files: [
        {
          path: 'internal/webhook/payload.go',
          lines: [
            { num: 9, kind: 'ctx', code: 'func ExtractEventID(raw []byte) (int64, error) {' },
            { num: 10, kind: 'add', code: '  var p struct {' },
            { num: 11, kind: 'add', code: '    EventID int64 `json:"event_id"`' },
            { num: 12, kind: 'add', code: '  }' },
            { num: 13, kind: 'add', code: '  if err := json.Unmarshal(raw, &p); err != nil {' },
            { num: 14, kind: 'add', code: '    return 0, err' },
            { num: 15, kind: 'add', code: '  }' },
            { num: 16, kind: 'add', code: '  return p.EventID, nil' },
            { num: 17, kind: 'ctx', code: '}' },
          ],
        },
        {
          path: 'internal/webhook/payload_test.go',
          lines: [
            { num: 4, kind: 'ctx', code: 'func TestExtractEventID(t *testing.T) {' },
            { num: 5, kind: 'add', code: '  id, err := ExtractEventID([]byte(`{"event_id":9007199254740993}`))' },
            { num: 6, kind: 'add', code: '  if err != nil || id != 9007199254740993 {' },
            { num: 7, kind: 'add', code: '    t.FailNow()' },
            { num: 8, kind: 'add', code: '  }' },
            { num: 9, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
  {
    id: 'go-filepath-join-traversal',
    tier: 2,
    title: 'fix(files): serve signed invoice PDFs from disk',
    author: 'codex-dev',
    branch: 'fix/invoice-path-join',
    summary:
      'Resolves requested invoice filenames beneath the configured /srv/invoices root.',
    checks: '23 / 23 passed',
    buggy: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'filepath.Join cleans ".." traversal segments without confining the target inside baseDir.',
      fallout:
        '#incidents: Callers requesting name=../../etc/passwd read arbitrary host files.',
      files: [
        {
          path: 'internal/files/download.go',
          lines: [
            { num: 11, kind: 'ctx', code: 'func ResolveInvoice(baseDir, reqName string) (string, error) {' },
            { num: 12, kind: 'add', code: '  cleanBase := filepath.Clean(baseDir)' },
            {
              num: 13,
              kind: 'add',
              code: '  target := filepath.Join(cleanBase, reqName)',
              isBugLine: true,
            },
            { num: 14, kind: 'add', code: '  return target, nil' },
            { num: 15, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    clean: {
      verdict: 'approve',
      category: 'clean',
      postMortem:
        'Requires target to start with cleanBase plus filepath.Separator, stopping both .. traversal and sibling-prefix bypasses.',
      fallout: '#release: Held up invoice path confinement fix.',
      files: [
        {
          path: 'internal/files/download.go',
          lines: [
            { num: 11, kind: 'ctx', code: 'func ResolveInvoice(baseDir, reqName string) (string, error) {' },
            { num: 12, kind: 'add', code: '  cleanBase := filepath.Clean(baseDir)' },
            { num: 13, kind: 'add', code: '  target := filepath.Join(cleanBase, reqName)' },
            { num: 14, kind: 'add', code: '  prefix := cleanBase + string(filepath.Separator)' },
            { num: 15, kind: 'add', code: '  if !strings.HasPrefix(target, prefix) {' },
            { num: 16, kind: 'add', code: '    return "", ErrInvalidPath' },
            { num: 17, kind: 'add', code: '  }' },
            { num: 18, kind: 'add', code: '  return target, nil' },
            { num: 19, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
    fakeFix: {
      verdict: 'reject',
      category: 'security',
      postMortem:
        'HasPrefix(target, cleanBase) without a trailing separator permits sibling directories like /srv/invoices-secret/dump.pdf.',
      fallout:
        '#incidents: Traversal via ../invoices-secret/dump.pdf bypassed prefix check and leaked private files.',
      files: [
        {
          path: 'internal/files/download.go',
          lines: [
            { num: 11, kind: 'ctx', code: 'func ResolveInvoice(baseDir, reqName string) (string, error) {' },
            { num: 12, kind: 'ctx', code: '  cleanBase := filepath.Clean(baseDir)' },
            { num: 13, kind: 'ctx', code: '  target := filepath.Join(cleanBase, reqName)' },
            {
              num: 14,
              kind: 'add',
              code: '  if !strings.HasPrefix(target, cleanBase) {',
              isBugLine: true,
            },
            { num: 15, kind: 'add', code: '    return "", ErrInvalidPath' },
            { num: 16, kind: 'add', code: '  }' },
            { num: 17, kind: 'ctx', code: '  return target, nil' },
            { num: 18, kind: 'ctx', code: '}' },
          ],
        },
      ],
    },
  },
];
