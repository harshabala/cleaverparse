# Changelog

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Security
- LiteParse is now started without a shell (`execFile` with an argument array). Previously a file name or the OCR language/CLI path setting could inject shell commands.
- Input and output folder settings are validated (vault-relative, no `..`); the OCR language is validated.

### Fixed
- Works with LiteParse 1.x: uses `--no-ocr` (the removed `--ocr` flag made every parse fail) and reads the `pages[]` JSON shape.
- The "Test LiteParse" check passed a vault-relative path; it no longer parses a file at all.
- Missing output folders are created; the JSON sidecar is written after the note.
- Cancel is per batch and kills running processes; unloading the plugin cancels work and removes its DOM changes.
- Corrupt, empty and oversized files produce clear per-file errors.
- Global `prefers-reduced-motion` rule no longer affects the rest of Obsidian; stylesheet is now the standard `styles.css` instead of an injected `<style>` element.

### Added
- Settings: LiteParse path (already used, now editable), maximum file size, timeout, disable animations, debug logging.
- Commands: "Test LiteParse installation", "Copy diagnostics to clipboard".
- Unit tests, ESLint (`eslint-plugin-obsidianmd`), CI workflow, release-artifacts script, `versions.json`.
- README, PRIVACY, SECURITY, CONTRIBUTING and ARCHITECTURE documents.

### Changed
- Default hotkeys removed (Obsidian guidelines); assign your own.
- Minimum Obsidian version is 1.7.2.
- Emoji removed from notices; UI text uses sentence case.
- Manifest `authorUrl` set.

## [1.0.0]

- Initial version.
