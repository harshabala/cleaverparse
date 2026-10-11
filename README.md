# CleverParse

An Obsidian plugin that turns PDFs, Office documents and images into Markdown notes with database-ready properties for the core **Bases** plugin (and Dataview). Parsing is done locally by [LiteParse](https://github.com/run-llama/liteparse) (`@llamaindex/liteparse`); the plugin runs the LiteParse CLI as a local process and makes no network calls of its own. Desktop only.

The plugin source lives in [`cleverparse/`](cleverparse/); the repository root holds product notes and design docs.

## Features

- Commands: "Ingest current file" and "Ingest default folder (Batch)"
- Optional OCR with configurable language, page markers, JSON sidecar output, and an option to open the note after ingest
- Overwrite mode setting, optional Templater template name
- Smart properties written through Obsidian's frontmatter API, so notes show up as rows in Bases: `title`, `source_file`, `source_path`, `parsed_at`, `cleverparse_version`, plus optional detected title, author, created/modified dates, language, table flag and confidence
- Settings tab with a "Test LiteParse" button and a CLI path setting
- Spring-based animation helpers for UI polish (see `docs/superpowers/`)
- No telemetry

## Requirements

- Obsidian 1.6.0 or newer, desktop
- LiteParse installed locally: `npm i -g @llamaindex/liteparse`

## Install (from a build)

1. Build the plugin (below) or take a release.
2. Copy `main.js` and `manifest.json` from `cleverparse/` into `<vault>/.obsidian/plugins/cleverparse/`.
3. In Obsidian, go to Settings, then Community plugins, reload, and enable CleverParse.

## Develop

```bash
cd cleverparse
npm install
npm run dev     # esbuild build (node esbuild.config.mjs)
npm run build   # production build (node esbuild.config.mjs production), outputs main.js
```

There is no automated test suite. An `.eslintrc` is present but there is no lint script.

## Structure

```
cleverparse/src/main.ts       Plugin entry, commands
cleverparse/src/parser.ts     Runs the LiteParse CLI
cleverparse/src/markdown.ts   Note and frontmatter generation
cleverparse/src/settings.ts   Settings tab
cleverparse/src/modal.ts, suggester.ts, commands.ts, animation.ts, utils.ts
cleverparse/manifest.json     Obsidian plugin manifest
PRODUCT.md, SOUL.md           Product brief and design philosophy
docs/superpowers/             Animation design spec and plan
```

## License

The plugin folder includes an Apache License 2.0 `LICENSE` and a `NOTICE.md` crediting LiteParse (The LlamaIndex Project, Apache-2.0).
