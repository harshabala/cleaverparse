# CleverParse – Product Brief

## Overview
CleverParse turns any PDF, Office document, or image inside your Obsidian vault into a beautifully structured Markdown note using LiteParse under the hood. It makes documents searchable, linkable, and instantly usable in Bases, Dataview, and LLMs without ever leaving Obsidian.

## One-Line Description
CleverParse turns PDFs and Office docs into proper Obsidian notes — automatically.

## Target Users
Obsidian power users who keep source PDFs alongside notes and want instant conversion to Markdown with rich, database-ready metadata.

## Core Jobs-to-be-Done
1. Single file → note: ingest current PDF into a clean Markdown note.
2. Batch inbox: ingest entire _inbox/docs folder into _parsed/docs.
3. Make every document Bases/Dataview/LLM-friendly with smart frontmatter and properties.

## Functional Requirements
- Commands in Command Palette:
  - “CleverParse: Ingest current file”
  - “CleverParse: Ingest folder” (uses default inbox or prompts)
- Full Settings tab:
  - LiteParse config (library preferred, CLI fallback with test button)
  - Default input/output folders (relative to vault)
  - Output format (Markdown primary + optional JSON sidecar)
  - OCR toggle (default ON) + language(s)
  - Advanced: page markers, max pages, concurrency
- Markdown output exactly:
  ---
  title: "Document Title or Filename"
  source_file: "original.pdf"
  source_path: "/relative/path"
  parsed_at: "2026-03-30T12:56:00Z"
  cleverparse_version: "1.0.0"
  tags: [cleverparse, parsed]
  ---
  # Document Title

  ## Page 1
  [extracted text with preserved paragraphs]

  ---
  ## Page 2
  ...

- Never overwrite without confirmation/versioning.

### Obsidian Bases Integration (Database-Ready Properties)
CleverParse MUST make every ingested note a first-class database row for the official **Bases** core plugin.

Use `app.fileManager.processFrontMatter()` to write properties safely. This guarantees:
- Immediate appearance in Bases tables/views.
- Full support for filtering, sorting, grouping, formulas, and inline editing.
- Metadata cache is refreshed so Bases updates instantly.

**Always-created properties (Core database columns):**
- `title` (text)
- `source_file` (text)
- `source_path` (text)
- `parsed_at` (date + time)
- `cleverparse_version` (text)
- `tags` (list)
- `file_type` (text)           ← e.g. "pdf", "docx"
- `page_count` (number)
- `word_count` (number)
- `has_ocr` (checkbox)

**Smart / auto-detected properties (toggleable in Settings → “Bases & Smart Properties”):**
- `detected_title` (text)
- `document_author` (text)
- `document_created` (date)
- `document_modified` (date)
- `language` (text)
- `has_tables` (checkbox)
- `confidence_score` (number)   ← average OCR confidence

**Behavior & Error Handling**
- New note → create full frontmatter.
- Existing note → safe merge (only update CleverParse-owned keys; never delete user properties).
- Setting: “Overwrite mode” (for users who want a clean slate).
- After writing: `app.metadataCache.trigger("changed", file)` so Bases refreshes instantly.
- Fallback: if `processFrontMatter` fails, use `vault.modify` + clear Notice.

## Non-Functional Requirements
- Zero UI freeze (background processing + progress notices).
- Crystal-clear toasts and optional log panel.
- Full Obsidian API best practices.
- 100% local, no telemetry.
