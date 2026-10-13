# CleverParse

An Obsidian plugin that turns PDFs, Office documents and images into Markdown notes with database-ready properties for the core **Bases** plugin (and Dataview). Parsing is done locally by [LiteParse](https://github.com/run-llama/liteparse) (`@llamaindex/liteparse`); the plugin runs the LiteParse CLI as a local process and makes no network calls of its own. **Desktop only** (it starts a local process, so `isDesktopOnly` is `true`; the plugin does not load on mobile).

The plugin source lives in [`cleverparse/`](cleverparse/); the repository root holds product notes, design docs and project documentation.

## Features

- Commands (command palette, ribbon icon, file context menu): ingest current file, ingest default input folder, test LiteParse installation, copy diagnostics
- Optional OCR with configurable language, page markers, JSON sidecar output, and an option to open the note after ingest
- Overwrite mode, optional Templater template
- Smart properties written through Obsidian's frontmatter API so notes appear as rows in Bases: `title`, `source_file`, `source_path`, `parsed_at`, `cleverparse_version`, plus optional detected title, author, created/modified dates, language, table flag and confidence
- Safety limits: maximum file size, per-file timeout, cancellable batches, clear errors for empty, corrupt or encrypted files
- Spring-physics progress animation and a status-bar pulse; respects the system "reduce motion" setting and has a **Disable animations** setting
- No telemetry, no network calls ([PRIVACY.md](PRIVACY.md))

No command ships with a default hotkey; assign your own in Settings, Hotkeys.

## Requirements

- Obsidian 1.7.2 or newer, desktop (macOS, Linux; Windows is untested)
- LiteParse installed locally: `npm i -g @llamaindex/liteparse` (the plugin looks for `lit` on your PATH, then in `/usr/local/bin`, `/opt/homebrew/bin` and `/usr/bin`, or use the **LiteParse path** setting). Developed against `lit` 1.5.x.

## Install

### With BRAT (beta testing)

1. Install and enable the **BRAT** community plugin.
2. Run "BRAT: Add a beta plugin for testing" and enter `harshabala/cleaverparse`.
3. Enable CleverParse in Settings, Community plugins.

BRAT installs from GitHub release assets, so a release containing `main.js`, `manifest.json` and `styles.css` must exist (see [CONTRIBUTING.md](CONTRIBUTING.md#releasing)).

### Manually

1. Get `main.js`, `manifest.json` and `styles.css` from a release, or build them (below) and copy them from `cleverparse/release/`.
2. Put the three files in `<vault>/.obsidian/plugins/cleverparse/`.
3. In Obsidian, go to Settings, Community plugins, reload, and enable CleverParse.

## Usage

- **Command palette:** "CleverParse: Ingest current file" while a PDF, Office file or image is open; "CleverParse: Ingest default input folder" for batches.
- **Context menu:** right-click a supported file in the file explorer, "CleverParse: ingest this file".
- Supported types: pdf, doc, docx, ppt, pptx, xls, xlsx, jpg, jpeg, png, tiff.
- Notes are written to the output folder (default `_parsed/docs`), created if missing.

## Troubleshooting

Run "CleverParse: Test LiteParse installation". If it fails, set the **LiteParse path** setting to the output of `which lit`. "CleverParse: Copy diagnostics to clipboard" produces a report with versions and settings but no paths or document content, suitable for pasting into an issue. Turn on **Debug logging** to see extra lines in the developer console (View, Toggle Developer Tools).

## Develop

```bash
cd cleverparse
npm ci
npm run dev                # esbuild development build
npm run verify             # typecheck, lint, tests, production build
npm run release:artifacts  # collects main.js, manifest.json, styles.css into cleverparse/release/
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [ARCHITECTURE.md](ARCHITECTURE.md).

## Project documents

[PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), [CHANGELOG.md](CHANGELOG.md), [PRODUCT.md](PRODUCT.md), [SOUL.md](SOUL.md), [docs/PRODUCTION_READINESS.md](docs/PRODUCTION_READINESS.md)

## License

The plugin folder includes an Apache License 2.0 `LICENSE` and a `NOTICE.md` crediting LiteParse (The LlamaIndex Project, Apache-2.0).
