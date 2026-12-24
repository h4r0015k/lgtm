# LGTM?

**A *Papers, Please*-inspired AI PR review game built with Three.js, SolidJS, and procedural Web Audio.**

AI agents opened 6 plausible pull requests right before the Friday 5 PM deploy freeze. Catch the silent production bugs before they ship—and don't block clean PRs.

![LGTM? 3D workstation](./public/og-image.png)

**Play live:** [nikhilsahani.com/lgtm](https://nikhilsahani.com/lgtm)

> **Spoiler note:** `src/data/prs/` contains the pull requests and bug lines. Play a run first before reading the pool.

## Modes
- **Release Week:** 6 TypeScript diffs scheduled across Monday–Friday with 3 production strikes.
- **Endless:** Shuffled endless queue from the full 30-PR pool.

## Controls
| Key | Action |
| --- | --- |
| `J` / `K` or `↑` / `↓` | Move focus across diff lines |
| `Space` / `X` | Flag or unflag suspect line |
| `Tab` | Switch file tab in multi-file diffs |
| `A` | Approve (LGTM) |
| `R` | Request Changes on flagged line |
| `1` – `3` | Switch desk setup (`Loft`, `Studio`, `Night Shift`) |
| `M` | Mute / unmute audio |
| `Esc` | Step back to desk |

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
PR scenarios live in `src/data/prs/`. TypeScript (`tier1*`–`tier3*`) is active in `v0.1.0`; `Go` and `Python` slots are reserved in `src/types/setup.ts` for future community packs.

## License
[MIT](./LICENSE) — made by [nikhilsahani.com](https://nikhilsahani.com)
