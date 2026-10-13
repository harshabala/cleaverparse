# Contributing

Thanks for helping. This is a small TypeScript Obsidian plugin; the source is in `cleverparse/`.

## Setup

Requires Node 20.19+ (CI runs 20 and 22).

```bash
cd cleverparse
npm ci
npm run verify    # tsc --noEmit, eslint, vitest, production build
```

For a live-edit loop, run `npm run dev` and copy or symlink `main.js`, `manifest.json` and `styles.css` into a test vault's `.obsidian/plugins/cleverparse/`.

## Workflow

- Default branch is `master`; work on a branch and open a pull request. CI must pass (typecheck, lint, tests, build, audit).
- Keep logic that does not need Obsidian in `src/core.ts` and cover it with tests in `cleverparse/test/`. Modules that import `obsidian` are stubbed in tests (`test/obsidian-stub.ts`).
- Lint uses `eslint-plugin-obsidianmd`; warnings should be treated as errors for new code.
- Do not add network calls, telemetry or default hotkeys. Do not use `innerHTML` or inline styles; use `styles.css` classes or `setCssProps`.
- Update `CHANGELOG.md` for user-visible changes.

## Releasing

Releases are cut by the maintainer; contributors should not tag.

1. Bump `version` in `cleverparse/package.json` and `cleverparse/manifest.json`, `PLUGIN_VERSION` in `cleverparse/src/core.ts`, and add the version to `cleverparse/versions.json` (maps plugin version to minimum Obsidian version). The `manifest.test.ts` test fails if these disagree.
2. Update `CHANGELOG.md`.
3. `cd cleverparse && npm ci && npm run verify && npm run release:artifacts`. The three release files are written to `cleverparse/release/`.
4. Create a GitHub release whose tag is exactly the version (no `v` prefix) and attach `main.js`, `manifest.json` and `styles.css`.

Obsidian's community-plugin list and BRAT expect `manifest.json` at the repository root; this repository keeps it in `cleverparse/`. Before submitting to the community list, either restructure the repo so the plugin is at the root, or maintain a root-level copy. That decision is the owner's.
