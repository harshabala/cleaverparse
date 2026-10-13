# Privacy

CleverParse processes your documents **entirely on your own machine**.

- **No network calls.** The plugin contains no code that contacts any server. It does not check for updates, send analytics, or phone home.
- **No telemetry.** Nothing about your usage is collected.
- **Local processing only.** To read a document, the plugin starts the LiteParse `lit` command-line program installed on your computer, passing it the absolute path of the file. OCR runs locally through LiteParse's bundled Tesseract unless *you* configure LiteParse yourself with a remote OCR server (`--ocr-server-url`); CleverParse never passes that option.
- **What is written.** Parsed Markdown notes (and, if enabled, JSON sidecars) are created inside your vault, in the output folder you choose. Notes contain the extracted text and properties such as `source_path` and `source_file`.
- **What is logged.** Errors go to the developer console without document content. With **Debug logging** enabled, extra lines describe actions (for example, "batch done: 3/3") but not file names, paths or text.
- **Diagnostics report.** "Copy diagnostics" copies a report to your clipboard only when you run it. It excludes folder paths, the LiteParse path and template names.
- **Stored settings.** Plugin settings are saved by Obsidian in your vault at `.obsidian/plugins/cleverparse/data.json`.

If you sync your vault, parsed notes sync like any other note.
