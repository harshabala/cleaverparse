# CleverParse

Turns PDFs, Office documents and images in your Obsidian vault into Markdown notes with Bases-ready properties, using [LiteParse](https://github.com/run-llama/liteparse) on your own machine. Desktop only.

1. Install LiteParse 1.5 or newer: `npm i -g @llamaindex/liteparse`.
2. Put `main.js`, `manifest.json` and `styles.css` in `<vault>/.obsidian/plugins/cleverparse/`, reload plugins and enable CleverParse.
3. Open a PDF and run **CleverParse: Ingest current file**, right-click a file and choose **Ingest this file**, or run **Ingest default folder (batch)** on `_inbox/docs`.

No telemetry and no network calls from the plugin. The first OCR run for a language lets LiteParse download that language's Tesseract data (about 5 MB), cached in the plugin folder; turn OCR off to avoid it.

Full documentation: see the [repository README](../README.md).
