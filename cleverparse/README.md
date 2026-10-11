# CleverParse

Turns any PDF, Office document, or image into a **Bases-ready** Markdown note using local LiteParse. 

**100% local, no telemetry, no network calls.**

## Features
- Single file & batch folder ingestion
- Full text preservation and optional JSON sidecar extraction
- Integrated automatically with the Obsidian **Bases** plugin
- Configurable OCR, page markers, and smart property extraction
- Zero-freeze UI with async queueing

## Screenshots
*(Add screenshot 1 here)*
*(Add screenshot 2 here)*
*(Add screenshot 3 here)*
*(Add screenshot 4 here)*

## Installation
1. Install LiteParse globally: `npm i -g @llamaindex/liteparse` (or use the pre-compiled binary).
2. Download the latest release from GitHub and place it in your vault's `.obsidian/plugins/cleverparse/` folder.
3. In Obsidian → Settings → Community plugins → Reload plugins.
4. Enable CleverParse.

## Usage
- **Command Palette:** Run "CleverParse: Ingest current file" while viewing a PDF.
- **Context Menu:** Right-click any supported file in the file explorer and select "CleverParse: Ingest this file".
- **Batch Processing:** Run "CleverParse: Ingest folder" to scan the default input folder.

## Bases Integration
Every note automatically gets rich properties formatted for **Obsidian Bases**, Dataview, and standard queries. Extracted metadata like `parsed_at`, `word_count`, `has_ocr`, `source_file`, and NLP-detected properties are injected natively.

## Privacy
- **100% Local Processing:** Your documents never leave your machine.
- **Zero Telemetry:** CleverParse does not track or report any usage data.

## License & Attribution
Made with ❤️ and respect for LiteParse.  
This product operates atop the `@llamaindex/liteparse` library, licensed under the Apache License 2.0.
