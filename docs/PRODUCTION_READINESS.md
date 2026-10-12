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
