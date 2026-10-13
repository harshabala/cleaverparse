# Architecture

CleverParse converts documents to Markdown by running the local LiteParse CLI and writing notes through Obsidian's vault API.

```
 command / ribbon / context menu
              |
          commands.ts  ---- ProgressModal (modal.ts, animation.ts)
   (batch, 4 workers, AbortController)
        |            \
   parser.ts        markdown.ts
 (execFile `lit`)   (vault + frontmatter writes)
        |                |
     core.ts  <----------+     pure logic: validation, JSON mapping,
 (no obsidian imports)          frontmatter text, settings sanitizing
```

## Modules (`cleverparse/src/`)

| File | Role |
|------|------|
| `main.ts` | Plugin lifecycle: settings load, commands, ribbon, context menu, status bar, `onunload` cleanup (aborts running parses, removes the body class). |
| `core.ts` | Pure functions and types, no `obsidian` or Node imports, fully unit-tested: supported extensions, `yamlEscape`, folder/OCR validation, `parseLiteParseOutput`, `buildLiteParseArgs`, `buildNoteContent`, `sanitizeSettings`, size check. |
| `parser.ts` | Spawns `lit parse <file> --format json --quiet [--ocr-language X \| --no-ocr]` via `execFile` with timeout, abort signal and one retry for transient failures. |
| `utils.ts` | Resolving the absolute path of a vault file, locating the `lit` binary (cached). |
| `markdown.ts` | Creates or updates the note (new file, overwrite, or merge via `processFrontMatter`), creates parent folders, writes the optional JSON sidecar after the note, runs Templater if present. |
| `commands.ts` | Batch orchestration, per-batch cancellation, size checks, user notices. |
| `modal.ts` | Progress window with ARIA roles; spring-animated progress via a CSS variable. |
| `animation.ts` | Spring physics helpers; honours `prefers-reduced-motion`. |
| `settings.ts`, `suggester.ts` | Settings tab and folder autocompletion. |
| `log.ts` | Debug and error logging that never includes document content. |
| `../styles.css` | All styling; animations scoped to `cleverparse-*` classes and disabled by reduced motion or the `cleverparse-no-motion` body class. |

## Data flow

1. A command collects vault files and opens the progress modal.
2. Up to four workers pull files from a queue. Each checks the file size, resolves the absolute path, runs `lit`, and maps the JSON to a `ParseResult` (tolerating missing or mistyped fields; lit 1.x emits `pages[]` with per-item confidence and no top-level text).
3. `markdown.ts` writes the note, then the sidecar, then runs the optional template.
4. Errors are shown per file in the modal; one failing file never stops the batch. Cancel aborts the shared `AbortController`, which kills running `lit` processes.

## Design decisions

- **No shell**: security, see [SECURITY.md](SECURITY.md).
- **Desktop only**: needs `child_process` and a local `lit`.
- **Settings are sanitized on load** so a hand-edited or old `data.json` cannot break the plugin; new keys fall back to defaults (backward compatible).
- **Existing notes** are merged by default (properties updated, body kept); **Overwrite mode** replaces them.
- Output file name is `<source basename>.md`; two sources with the same basename in different folders share a note.

## Testing

`vitest` under `cleverparse/test/`. `parser.test.ts` runs the real child-process path against small fake `lit` scripts (POSIX only). `obsidian` is aliased to `test/obsidian-stub.ts`. Obsidian UI code (modal, settings tab, commands) is not unit-tested and needs a manual pass in a vault.
