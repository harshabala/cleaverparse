# CleverParse

> An Obsidian plugin that turns the PDFs, Office documents and images in your vault into Bases-ready Markdown notes, parsed locally.

[![CI](https://github.com/harshabala/cleaverparse/actions/workflows/ci.yml/badge.svg)](https://github.com/harshabala/cleaverparse/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-gray)
![Obsidian](https://img.shields.io/badge/Obsidian-1.6%2B_desktop-7C3AED?logo=obsidian&logoColor=white)

<!-- TODO: hero screenshot or GIF of an ingest in Obsidian (e.g. docs/screenshots/ingest.gif). No in-app screenshot exists yet. -->

CleverParse turns PDFs, Office documents and images in your vault into Markdown notes, with properties that make each note a row in the core **Bases** plugin (and Dataview). Parsing is done on your machine by [LiteParse](https://github.com/run-llama/liteparse) (`@llamaindex/liteparse`), which the plugin runs as a local process. Desktop only.

The plugin source lives in [`cleverparse/`](cleverparse/); the repository root holds the product brief ([PRODUCT.md](PRODUCT.md)), design philosophy ([SOUL.md](SOUL.md)), [docs/](docs/) and a design-system capture in [design/](design/).

## What it does

- Parses one file or a whole inbox folder with the local LiteParse CLI (`lit`), with optional OCR.
- Writes one Markdown note per document, with the text optionally split into `## Page N` sections.
- Adds frontmatter properties (source, page count, word count, OCR flag, confidence) so notes work as Bases / Dataview rows and as clean input for LLM tools.

## Features

| Feature | Details |
|---|---|
| Single-file ingest | Command palette, ribbon icon, or right-click **Ingest this file** |
| Batch ingest | Every supported file in the input folder, four at a time, cancellable progress window |
| File types | pdf, doc, docx, ppt, pptx, xls, xlsx, jpg, jpeg, png, tiff |
| Bases-ready properties | `title`, `source_file`, `source_path`, `parsed_at`, `page_count`, `word_count`, `has_ocr`, `confidence_score` and more |
| Safe re-ingest | Merge mode updates only CleverParse properties; overwrite mode replaces the note |
| OCR | On/off and Tesseract language codes (`eng`, `fra`, `eng+fra`) |
| Extras | JSON sidecar with raw LiteParse output, optional Templater template, page markers |
| Local only | No network calls, no telemetry; `lit` runs via `execFile` with no shell |

## Quick start

```bash
# 1. Install LiteParse (1.5 or newer)
npm i -g @llamaindex/liteparse

# 2. Build the plugin
git clone https://github.com/harshabala/cleaverparse.git
cd cleaverparse/cleverparse
npm install
npm run build

# 3. Install into a vault
mkdir -p "<vault>/.obsidian/plugins/cleverparse"
cp main.js manifest.json styles.css "<vault>/.obsidian/plugins/cleverparse/"
```

Then in Obsidian: Settings, Community plugins, reload, enable **CleverParse**, open a PDF and run **CleverParse: Ingest current file**.

## Requirements

- Obsidian 1.6.0 or newer, desktop.
- LiteParse 1.5 or newer: `npm i -g @llamaindex/liteparse`. Tested with `lit` 1.5.1. If Obsidian cannot find `lit`, set its full path in settings (for example `/opt/homebrew/bin/lit`).

## Usage

- **Ingest current file** (command palette or ribbon icon): parses the open PDF, Office file or image.
- **Ingest this file** (right-click a file in the file explorer).
- **Ingest default folder (batch)**: parses every supported file directly inside the input folder (default `_inbox/docs`), four at a time, with a progress window you can cancel.

Supported types: pdf, doc, docx, ppt, pptx, xls, xlsx, jpg, jpeg, png, tiff. Notes go to the output folder (default `_parsed/docs`) as `<file name>.md`; the folder is created if needed. No default hotkeys are set; assign your own under Settings, Hotkeys.

## What a note looks like

```markdown
---
title: "Q1 report"
aliases: ["Q1 report"]
source_file: "Q1 report.pdf"
source_path: "_inbox/docs/Q1 report.pdf"
original_file_link: "[[_inbox/docs/Q1 report.pdf]]"
parsed_at: "2026-10-19T10:00:00.000Z"
cleverparse_version: "1.0.0"
tags: ["cleverparse","parsed"]
file_type: "pdf"
summary: "First 200 characters of the text..."
page_count: 2
word_count: 412
has_ocr: false
confidence_score: 0.998
---

# Q1 report

## Page 1

...

---

## Page 2

...
```

- `has_ocr` is true when LiteParse returned OCR text. `confidence_score` is the average confidence LiteParse reports for its text items.
- The settings for detected title, author, created/modified dates, language and tables are kept for future LiteParse versions; LiteParse 1.5 does not report them, so they are not written.
- **Re-ingesting** a file whose note exists: by default only the CleverParse properties are updated; your own properties, tags and the note body are kept (so the body is not refreshed). Turn on **Overwrite mode** to replace the whole note.

## Settings

LiteParse path and a **Check** button (shows the version, and test-parses the open file without writing anything), input and output folders, OCR on/off and language (Tesseract codes such as `eng`, `fra`, `eng+fra`), page markers, JSON sidecar (raw LiteParse output next to the note), open note after a single-file ingest, an optional Templater template to run on each note, overwrite mode, and the smart-property toggles.

## Privacy

The plugin makes no network calls and has no telemetry. Files are passed to `lit` as process arguments (no shell). One thing to know: the first time OCR runs for a language, LiteParse's Tesseract engine downloads that language's data file (about 5 MB for English). CleverParse runs `lit` inside the plugin folder (`.obsidian/plugins/cleverparse/`), so the file is cached there and reused. Turn OCR off to avoid this.

## Install from a build

1. Build (below).
2. Copy `main.js`, `manifest.json` and `styles.css` from `cleverparse/` into `<vault>/.obsidian/plugins/cleverparse/`.
3. In Obsidian: Settings, Community plugins, reload, enable CleverParse.

## Develop

```bash
cd cleverparse
npm install
npm run check      # typecheck, lint, tests, production build
npm run dev        # development build with inline source maps
```

- `npm test` runs Vitest. Unit tests cover the LiteParse arguments and output mapping, note and frontmatter building, and path helpers. If `lit` (and macOS `cupsfilter`, used to make a sample PDF) are installed, integration tests also parse a real PDF and run a full batch ingest through the plugin class against a temporary vault. Without them those tests are skipped.
- `test/obsidian-stub.ts` stands in for the `obsidian` runtime, which only exists inside the app.

```
cleverparse/src/main.ts          Plugin entry: commands, ribbon, context menu, status bar
cleverparse/src/commands.ts      Batch runner and progress notices
cleverparse/src/parser.ts        Runs lit and maps its JSON
cleverparse/src/markdown.ts      Properties, frontmatter, note body, merge
cleverparse/src/settings.ts      Settings type and defaults
cleverparse/src/settings-tab.ts  Settings UI
cleverparse/src/modal.ts         Progress window
cleverparse/src/animation.ts     Spring helpers (not used yet; see docs/superpowers/)
cleverparse/styles.css           Plugin styles (loaded by Obsidian)
```

## Architecture

```mermaid
flowchart LR
    U[User: command, ribbon,<br/>context menu, batch] --> M[main.ts<br/>plugin entry]
    M --> C[commands.ts<br/>batch runner + progress modal]
    C --> P[parser.ts]
    P -- "execFile(lit, args)<br/>no shell" --> L[(LiteParse CLI<br/>lit, local process)]
    L -- "JSON {pages:[{page,text,textItems}]}" --> P
    P --> MD[markdown.ts<br/>frontmatter + note body + merge]
    MD -- "vault API" --> V[(Obsidian vault<br/>_parsed/docs/*.md)]
    V --> B[Bases / Dataview / LLM tools]
    S[settings.ts + settings-tab.ts] -.-> P
    S -.-> MD
```

## Tech stack

| Layer | Tech |
|---|---|
| Plugin | TypeScript, Obsidian plugin API (desktop, `minAppVersion` 1.6.0) |
| Parsing | LiteParse CLI `lit` 1.5 (tested with 1.5.1), Tesseract OCR via LiteParse |
| Build | esbuild (bundles to `cleverparse/main.js`) |
| Quality | `tsc`, ESLint 9 (flat config), Vitest with an `obsidian` stub |
| CI | GitHub Actions: `npm run check` on Ubuntu, Node 22 |

## Status / roadmap

Working and tested outside the app: the parser, note building, merge logic and a full batch ingest run against a stubbed Obsidian API (Vitest; integration tests need `lit` and macOS `cupsfilter`). See [docs/plans/2026-10-19-path-to-10.md](docs/plans/2026-10-19-path-to-10.md) for the full review.

Not done yet:

- [ ] Manual QA inside Obsidian desktop, and README screenshots.
- [ ] Real `author` / `authorUrl` in `manifest.json` (still placeholders).
- [ ] Community-plugin release layout: `manifest.json` and `versions.json` at the repo root and a GitHub release with `main.js`, `manifest.json`, `styles.css`.
- [ ] Product decisions: drop or keep the title/author/date/language toggles that LiteParse 1.5 cannot fill; re-ingest policy for the note body; naming when `report.pdf` and `report.docx` share a folder.
- [ ] Decide on the unused spring animation module (`src/animation.ts`, see [docs/superpowers/](docs/superpowers/)).
- [ ] Verify the Templater integration against current Templater.

## Credits

- [LiteParse](https://github.com/run-llama/liteparse) by The LlamaIndex Project (Apache-2.0) does the parsing. It is installed separately and run as a process, not bundled. See [NOTICE.md](NOTICE.md).

## Security

See [SECURITY.md](SECURITY.md) for how to report issues and the threat model.

## License

[MIT](LICENSE) (c) 2026 Harsha Balakrishnan.
