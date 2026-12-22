# Security Policy

## Reporting a vulnerability

Please report security issues privately through GitHub's
[private vulnerability reporting](https://github.com/harshabala/cleaverparse/security/advisories/new)
for this repository. Do not open a public issue for a vulnerability.

Include the plugin version (`cleverparse/manifest.json`), your LiteParse (`lit --version`)
and Obsidian versions, your OS, and steps or a sample file that reproduce the problem.
This is a personal project maintained on a best-effort basis; there is no bounty and no
guaranteed response time.

## Supported versions

Only the latest commit on `master` is supported.

## Threat model

- **Local only, single user.** CleverParse is a desktop-only Obsidian plugin. It runs inside
  your Obsidian process with your user's permissions, makes no network calls of its own and
  has no telemetry or accounts.
- **Documents are untrusted input.** Files you ingest are handed to the LiteParse CLI (`lit`)
  with `execFile` and an argument list, never through a shell, so file names cannot inject
  commands. Parsing itself (PDF, Office, image and OCR handling) is done by LiteParse and its
  dependencies, outside this plugin's control.
- **The `lit` binary is trusted.** Whatever executable is on your `PATH` as `lit`, or the path
  you set in settings, is run with your user's permissions. Point it only at a LiteParse
  install you trust.
- **Output is written into your vault.** Extracted text is written verbatim into Markdown notes
  (and, if enabled, a raw JSON sidecar). Frontmatter values are JSON-encoded, but note bodies
  are not sanitised: a hostile document can place arbitrary Markdown (links, embeds) in a note.
- **Writes are limited to the vault** through Obsidian's vault API, in the output folder you
  configure.

## Known limitations

- **OCR language download.** The first time OCR runs for a language, LiteParse's Tesseract
  engine downloads that language's data file (about 5 MB for English) and caches it in the
  plugin folder. This is the only network access involved and it is made by LiteParse, not by
  CleverParse. Turn OCR off to avoid it.
- **Development dependency advisories.** `npm audit` reports advisories in dev-only tooling
  (Vitest and its `tinypool`, esbuild's dev server, ESLint transitive packages and the
  `obsidian` type package's `moment`). `npm audit --omit=dev` reports 0, and none of these
  packages are bundled into `main.js`. They have not been upgraded yet.
- **Not reviewed in the portfolio security audit.** CleverParse has no section in the
  maintainer's security audit report; the shell-injection issue found in an earlier review
  (a shell string built with `exec`) was fixed by moving to `execFile`.
- **No in-app testing in CI.** Automated tests cover the parser, note building and a full batch
  ingest against a stubbed Obsidian API, not the running app.
