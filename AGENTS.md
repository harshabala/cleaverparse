# AGENTS.md

Obsidian plugin (TypeScript, esbuild). Source is in `cleverparse/`; repo root has `PRODUCT.md` (brief), `SOUL.md` (design philosophy), `docs/` and project documents (README, ARCHITECTURE, CONTRIBUTING, SECURITY, PRIVACY, CHANGELOG).

- Work from `cleverparse/`: `npm ci`, then `npm run verify` (tsc, eslint with obsidianmd rules, vitest, production build). `npm run release:artifacts` collects `main.js`, `manifest.json`, `styles.css` into `release/` (gitignored). Do not tag or release without the owner.
- Put Obsidian-independent logic in `src/core.ts` and test it in `test/`. Keep `core.ts` free of `obsidian` and Node imports.
- LiteParse is run with `execFile` (no shell) in `src/parser.ts`; never build a command string. Keep the plugin local-only: no network calls, no telemetry, no default hotkeys, no `innerHTML`/inline styles.
- Version lives in `package.json`, `manifest.json`, `versions.json` and `PLUGIN_VERSION` in `core.ts`; a test checks they agree.
- `cleverparse/main.js` is a committed build output; rebuild it (`npm run build`) when source changes.
- Default branch is `master`; use a branch and PR.
