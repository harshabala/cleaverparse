# AGENTS.md

Obsidian plugin (TypeScript, esbuild). Source is in `cleverparse/`; repo root has `PRODUCT.md` (brief), `SOUL.md` (design philosophy) and `docs/`.

- Build: `cd cleverparse && npm install && npm run build` (outputs `main.js`). No tests or lint script.
- Parsing shells out to the LiteParse CLI (`src/parser.ts`); keep the plugin local-only: no network calls, no telemetry.
- `manifest.json` `authorUrl` is still a placeholder.
- Default branch is `master`; use a branch and PR.
