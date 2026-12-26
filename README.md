# LGTM?

**A *Papers, Please*-inspired AI PR review game built with Three.js, SolidJS, and procedural Web Audio.**

AI agents opened 6 plausible pull requests right before the Friday 5 PM deploy freeze. Catch the silent production bugs before they ship—and don't block clean PRs.

![LGTM? 3D workstation](./public/og-image.png)

**Play live:** [nikhilsahani.com/lgtm](https://nikhilsahani.com/lgtm)

> **Spoiler note:** `src/data/prs/` contains the pull requests and bug lines. Play a run first before reading the pool.

## Modes
- **Release Week:** 6 PRs scheduled across Monday–Friday (plus follow-up re-reviews when you request changes) with 3 production strikes, selectable across TypeScript, Go, and Python.
- **Endless:** Shuffled endless queue from the selected language's pool (30 TypeScript, 18 Go, 18 Python — 66 scenarios / 161 variants total).

## Controls
| Key | Action |
| --- | --- |
| `J` / `K` or `↑` / `↓` | Move focus across diff lines |
| `Space` / `X` | Flag or unflag suspect line |
| `Tab` | Switch file tab in multi-file diffs |
| `S` | Scan diff for suspect lines |
| `C` | Toggle 2x confidence bet |
| `A` | Approve (LGTM) |
| `R` | Request Changes on flagged line |
| `1` – `3` | Switch desk setup (`Loft`, `Studio`, `Night Shift`) |
| `M` | Mute / unmute audio |
| `Esc` | Step back to desk / close audit diff |

## Local Development
```bash
npm install
cp .env.example .env # optional: sets public URL for shared scorecards
npm run dev
```

Build and typecheck:
```bash
npx tsc --noEmit && npm run build
```

## Contributing New PRs
PR scenarios live in `src/data/prs/` (`tier1.ts`–`tier3.ts` for TypeScript, `go/tier1.ts`–`tier3.ts` for Go, `py/tier1.ts`–`tier3.ts` for Python). All three queues are active in `v0.5.0`.

## License
[MIT](./LICENSE) — made by [nikhilsahani.com](https://nikhilsahani.com)
