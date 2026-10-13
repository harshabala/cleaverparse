# Security policy

## Reporting a vulnerability

Please report security issues privately through GitHub: open the repository's **Security** tab and choose "Report a vulnerability" (private vulnerability reporting). Do not open a public issue for security problems. Include the plugin version, Obsidian version, operating system and steps to reproduce.

You can expect an acknowledgement within a few days. This is a single-maintainer project, so there is no formal SLA.

## Supported versions

Only the latest release receives fixes.

## Security design

- **No shell.** LiteParse is started with `child_process.execFile` and an argument array. File names, the OCR language and the CLI path are never interpreted by a shell. A unit test (`cleverparse/test/parser.test.ts`) runs a hostile file name through the real process-spawning path.
- **Validated input.** The OCR language must match a strict Tesseract pattern; output and input folders must be vault-relative with no `..`; frontmatter values are escaped and cannot break out of the YAML block.
- **Bounded work.** Maximum file size, per-file timeout, and a 100 MB output cap. Cancelling (or disabling the plugin) aborts running child processes.
- **No network, no telemetry.** See [PRIVACY.md](PRIVACY.md).
- **No `innerHTML`**; DOM is built with Obsidian helpers. Styles come from `styles.css`, not injected `<style>` elements.
- **Dependencies.** The shipped bundle contains only the plugin's own code (Obsidian provides its API at runtime). Dev dependencies are audited in CI (`npm audit --audit-level=high`).

## Trust boundaries

CleverParse trusts the `lit` executable you configure (it runs it with your user's privileges) and the documents you ask it to parse are handed to LiteParse, which has its own security surface. Only set **LiteParse path** to a program you trust, and be careful with documents from untrusted sources, as with any document converter.
