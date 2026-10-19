# AGENTS.md

Obsidian plugin (TypeScript, esbuild). Source is in `cleverparse/`; repo root has `PRODUCT.md` (brief), `SOUL.md` (design philosophy) and `docs/`.

- Build and verify: `cd cleverparse && npm install && npm run check` (typecheck, ESLint, Vitest, production build to `main.js`). Commit the rebuilt `main.js` with source changes.
- Tests live in `cleverparse/test/`; `obsidian-stub.ts` replaces the app-only `obsidian` runtime. Integration tests run only when `lit` and `cupsfilter` are installed.
- Parsing runs the LiteParse CLI with `execFile` and an argument list (`src/parser.ts`); never build a shell string. Keep the plugin local-only: no network calls, no telemetry.
- Tested against `lit` 1.5.1, whose JSON is `{pages:[{page,text,textItems}]}` with no document metadata.
- `manifest.json` `authorUrl` is still a placeholder.
- Default branch is `master`; use a branch and PR.
