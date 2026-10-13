# Production readiness

Audit of CleverParse (Obsidian plugin, source in `cleverparse/`) against a 10-dimension rubric.
Scores are 0-10; 10 is awarded only when verifiably complete.

## Baseline (master at ba28913, 2026-10-12)

| # | Dimension | Score | Evidence |
|---|-----------|-------|----------|
| 1 | Build and run reproducible | 4 | `npm ci && npm run build` works and `tsc --noEmit` is clean, but `obsidian` is pinned to `latest`, no Node engine, built `main.js` is committed, no `styles.css` artifact, `versions.json` missing. |
| 2 | Tests | 0 | No test runner, no tests. |
| 3 | Static quality | 2 | `.eslintrc` references a non-existent config (`@typescript-eslint/recommended`), no lint script, no eslint dependency; many `any` casts. |
| 4 | Security and privacy | 3 | Local-only processing (good), but the LiteParse CLI is run through a shell with the file path interpolated inside double quotes (command injection via `$(...)` in a file name or via the CLI-path/OCR-language settings); inline `style` attributes; global `<style>` injection; `npm audit` reports 5 vulnerabilities (dev tooling). |
| 5 | Reliability | 3 | Timeout and one retry exist, but: a module-level cancel flag, cancel does not kill running child processes, no input size limit, empty-output and corrupt-JSON cases not handled, JSON sidecar written before the note, `Test LiteParse` passes a vault-relative path, settings are not validated, no `onunload` cleanup of animations/timers. |
| 6 | Config and packaging | 3 | manifest `authorUrl` is a placeholder, no `versions.json`, no release script, no CHANGELOG, version string `1.0.0` hard-coded in three places. |
| 7 | CI | 0 | No workflow. |
| 8 | Docs | 4 | README exists (says "no automated tests"), no PRIVACY, SECURITY, CONTRIBUTING, ARCHITECTURE, CHANGELOG; README install lacks BRAT. |
| 9 | UX, accessibility, performance | 4 | Spring animations respect `prefers-reduced-motion`, but via a global `*` rule that would affect all of Obsidian, and there is no setting to disable animations. Default hotkeys set (community guidelines discourage). Modal Cancel/close semantics are mixed. Emojis in notices. |
| 10 | Operability | 1 | Only ad-hoc `console.error`; no diagnostics or debug toggle. |

Overall baseline: 24/100.

## After (branch `prod/10-of-10-20261012`)

| # | Dimension | Before | After | Evidence |
|---|-----------|--------|-------|----------|
| 1 | Build and run reproducible | 4 | 9 | Verified from a fresh clone: `npm ci`, `npm run verify` (typecheck, lint, 50 tests, build) and `release:artifacts` all pass. Deps pinned via lockfile, `obsidian` no longer `latest`, `engines` set, `styles.css` and `versions.json` added, built `main.js` matches source. Not 10: Node 20/22 matrix and Windows are not exercised locally. |
| 2 | Tests | 0 | 8 | 50 vitest tests (about 3 s): pure logic in `core.ts`, spring physics, manifest/version consistency, and the real child-process path against fake `lit` scripts (hostile file name, empty/corrupt output, retry, timeout, abort). Verified manually against the real `lit` 1.5.1. UI code (modal, settings tab, commands, markdown writer) has no automated tests. |
| 3 | Static quality | 2 | 9 | `tsc --noEmit` clean; ESLint with `eslint-plugin-obsidianmd` recommended config: 0 errors, 0 warnings; `any` casts removed. Two documented rule exceptions (settings API needs Obsidian 1.13+; tests run under Node). No formatter configured. |
| 4 | Security and privacy | 3 | 9 | No shell (`execFile`), validated OCR language and folders, frontmatter escaping tested, size and timeout limits, no `innerHTML`/inline styles/global styles, no network, `npm audit` 0 vulnerabilities (override pins `moment`). PRIVACY and SECURITY documents. Not 10: trusts the user's `lit` binary by design; GitHub private vulnerability reporting must be enabled by the owner. |
| 5 | Reliability | 3 | 8 | Per-batch abort kills child processes, unload cleanup, empty/corrupt/oversized/encrypted-file errors, settings sanitized on load (old `data.json` migrates), output folders created, sidecar written after the note, Templater failures non-fatal. Not tested in a live Obsidian vault. |
| 6 | Config and packaging | 3 | 8 | `authorUrl` set, `versions.json`, version-sync test, `release:artifacts` script (no tag/release created), CHANGELOG. Not 10: repo keeps the plugin in `cleverparse/` while Obsidian/BRAT expect `manifest.json` at the repo root (owner decision), and no release exists yet. |
| 7 | CI | 0 | 7 | `.github/workflows/ci.yml` (Node 20 and 22: typecheck, lint, test, build, release files, audit). Cannot be shown green because GitHub Actions is failing account-wide (billing); the same commands were run locally and from a fresh clone. actionlint not installed. |
| 8 | Docs | 4 | 9 | README (BRAT and manual install, troubleshooting), AGENTS, ARCHITECTURE, CONTRIBUTING (with release steps), SECURITY, PRIVACY, CHANGELOG. Screenshots are still absent. |
| 9 | UX, accessibility, performance | 4 | 8 | Disable-animations setting plus scoped `prefers-reduced-motion`; progress bar and log have ARIA roles; default hotkeys and emoji removed; sentence-case UI text; inline validation of settings. Not checked visually in Obsidian, no screenshots, no contrast review. |
| 10 | Operability | 1 | 7 | "Test LiteParse installation" and "Copy diagnostics" commands (no paths or content), debug-logging toggle, errors with stderr tail. No runbook beyond README troubleshooting; no persistent log file by design (privacy). |

Overall: 24/100 baseline, 82/100 after.

## Verified
- Fresh clone of the branch: `npm ci`, `npm run verify`, `npm audit --audit-level=high`, `npm run release:artifacts` all pass.
- Real `lit` 1.5.1 parsed a generated test PDF through the compiled `parser.ts` (text and page count extracted).
- Not verified: loading the plugin in Obsidian (no vault session), Windows, mobile (not supported by design), CI on GitHub.

## Blocked on owner
- Enable GitHub private vulnerability reporting (SECURITY.md refers to it) and fix GitHub Actions billing so CI can run.
- Decide repository layout for Obsidian: `manifest.json` at the root (community list and BRAT) versus `cleverparse/`.
- Create the first GitHub release (tag equal to the version, attach `main.js`, `manifest.json`, `styles.css`); not done here by instruction. Submitting to the community-plugin list is also the owner's step.
- Manual smoke test in a real vault (ingest a PDF, an image with OCR, cancel a batch, toggle Disable animations), then add screenshots to the README.
- Choose a license for the repository root (not done; the plugin folder keeps its existing Apache-2.0 `LICENSE`).
- Review the behavior changes listed under "Changed" in CHANGELOG (default hotkeys removed, minimum Obsidian 1.7.2).
