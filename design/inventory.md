# CleaverParse UI Inventory

Complete UI inventory extracted from `cleverparse/src/` and `cleverparse/styles.css`. All example text uses synthetic fixture data.

## Screens & Surfaces

| # | Screen | Surface Type | Description | Source |
|---|---|---|---|---|
| 1 | Progress Modal — Parsing | Modal | Active parsing modal with heading, 0–99% progress bar, live log panel, and Cancel button | `cleverparse/src/modal.ts:15-36` |
| 2 | Progress Modal — Finished | Modal | Completed parsing modal with 100% progress bar, success rows (`Open note` CTA), and Close button | `cleverparse/src/modal.ts:84-87` |
| 3 | Progress Modal — Finished with Errors | Modal | Completed modal with mixed success/error log entries and "CleverParse finished with errors" title | `cleverparse/src/modal.ts:70-87` |
| 4 | Settings Tab — General & OCR | Settings Tab | Plugin settings: LiteParse path, Check button, input/output folders, OCR + language, toggles, Templater, collapsed Bases details | `cleverparse/src/settings-tab.ts:16-106` |
| 5 | Settings Tab — Bases & Smart Properties Expanded | Settings Tab | Expanded `<details>` section showing Overwrite mode, Smart properties toggle, and 7 metadata property toggles | `cleverparse/src/settings-tab.ts:107-202` |
| 6 | Folder Suggest Popover | Popover | `AbstractInputSuggest<TFolder>` autocomplete dropdown listing up to 50 matching vault folders | `cleverparse/src/suggester.ts:3-32` |
| 7 | File Context Menu | Context Menu | Obsidian `file-menu` item "CleverParse: Ingest this file" with `file-digit` icon for supported extensions | `cleverparse/src/main.ts:50-60` |
| 8 | Command Palette | Palette | Commands: "Ingest current file" (active supported file check) and "Ingest default folder (batch)" | `cleverparse/src/main.ts:31-48` |
| 9 | Ribbon & Status Bar | Chrome | Left ribbon `file-digit` icon and bottom status bar ("CleverParse: Ready" / "Last parsed ...") | `cleverparse/src/main.ts:23-28,81-88` |
| 10 | Obsidian Notices | Toast | Toast notifications for unsupported file, missing folder, LiteParse check, completion, cancel, and errors | `cleverparse/src/commands.ts:24,39,45,91-96` |

## Components

| # | Component | Variants & States | Count | Source |
|---|---|---|---|---|
| 1 | Progress Bar | `State=Initial (0%)`, `State=In Progress (50%)`, `State=Complete (100%)` | 3 | `cleverparse/src/modal.ts:22-27`, `cleverparse/styles.css:20-33` |
| 2 | Button | `Variant=Secondary, State=Default`, `Variant=Secondary, State=Pressed`, `Variant=Warning, State=Default`, `Variant=CTA, State=Default`, `Variant=Open Note, State=Default`, `Variant=Open Note, State=Hover` | 6 | `cleverparse/src/modal.ts:34,59,86`, `cleverparse/src/settings-tab.ts:34-37`, `cleverparse/styles.css:86-104,169-172` |
| 3 | Log Entry | `Variant=Info, State=Default`, `Variant=Error, State=Shake` | 2 | `cleverparse/src/modal.ts:45-51,70-75`, `cleverparse/styles.css:36-47,73-83,157-159` |
| 4 | Result Row | `State=Success` | 1 | `cleverparse/src/modal.ts:53-68`, `cleverparse/styles.css:50-58,161-167` |
| 5 | Log Panel | `State=Empty`, `State=Populated` | 2 | `cleverparse/src/modal.ts:29`, `cleverparse/styles.css:147-155` |
| 6 | Setting Row — Text Input | `State=Default`, `State=Filled`, `State=Focus` | 3 | `cleverparse/src/settings-tab.ts:20-29,54-64,97-105,226-240` |
| 7 | Setting Row — Toggle | `State=On`, `State=Off` | 2 | `cleverparse/src/settings-tab.ts:42-51,67-95,111-202` |
| 8 | Setting Row — Button | `State=Default` | 1 | `cleverparse/src/settings-tab.ts:31-37` |
| 9 | Collapsible Details | `State=Collapsed`, `State=Expanded` | 2 | `cleverparse/src/settings-tab.ts:107-109`, `cleverparse/styles.css:132-144` |
| 10 | Folder Suggest Item | `State=Default`, `State=Hover` | 2 | `cleverparse/src/suggester.ts:23-25` |
| 11 | Ribbon Icon | `State=Default`, `State=Hover` | 2 | `cleverparse/src/main.ts:26-28` |
| 12 | Status Bar Item | `State=Ready`, `State=Last Parsed`, `State=Pulse` | 3 | `cleverparse/src/main.ts:23-24,74-88`, `cleverparse/styles.css:121-129` |
| 13 | Context Menu Item | `State=Default`, `State=Hover` | 2 | `cleverparse/src/main.ts:53-57` |
| 14 | Notice Toast | `Variant=Info, State=Default`, `Variant=Success, State=Default`, `Variant=Error, State=Default` | 3 | `cleverparse/src/commands.ts:24,39,45,91-96`, `cleverparse/src/settings-tab.ts:209-222` |

## User Flows

| # | Flow | Screens in Order | Source |
|---|---|---|---|
| 1 | Ingest Current File (Ribbon) | `Ribbon & Status Bar` → `Progress Modal — Parsing` → `Progress Modal — Finished` → `Obsidian Notices` | `cleverparse/src/main.ts:26-28`, `cleverparse/src/commands.ts:21-28,51-97` |
| 2 | Ingest Specific File (Context Menu) | `File Context Menu` → `Progress Modal — Parsing` → `Progress Modal — Finished` | `cleverparse/src/main.ts:50-60`, `cleverparse/src/commands.ts:30-33,51-97` |
| 3 | Batch Folder Ingest & Error Recovery | `Command Palette` → `Progress Modal — Parsing` → `Progress Modal — Finished with Errors` → `Obsidian Notices` | `cleverparse/src/main.ts:42-48`, `cleverparse/src/commands.ts:35-49,51-97` |
| 4 | Configure Settings & Folder Autocomplete | `Settings Tab — General & OCR` → `Folder Suggest Popover` → `Settings Tab — Bases & Smart Properties Expanded` | `cleverparse/src/settings-tab.ts:16-240`, `cleverparse/src/suggester.ts:3-32` |
| 5 | Check LiteParse Installation | `Settings Tab — General & OCR` → `Obsidian Notices` | `cleverparse/src/settings-tab.ts:31-37,206-224` |

## Modes & Accessibility

| Mode / Feature | Details | Source |
|---|---|---|
| Obsidian Light | Light theme surfaces (`#ffffff`, `#f6f6f6`), dark text (`#222222`) | `cleverparse/styles.css:23,152-154` |
| Obsidian Dark | Dark theme surfaces (`#1e1e1e`, `#262626`), light text (`#dadada`) | `cleverparse/styles.css:23,152-154` |
| Reduced Motion | CSS `@media (prefers-reduced-motion: reduce)` sets `0.01ms` duration; `prefersReducedMotion()` uses near-instant spring `{stiffness: 1000, damping: 100, mass: 1}` | `cleverparse/styles.css:175-183`, `cleverparse/src/animation.ts:213-225` |

---
Total: 10 screens, 14 components, 34 variants/states, 5 flows
