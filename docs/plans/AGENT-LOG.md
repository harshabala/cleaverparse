
## 2026-12-04 — Full Design Capture (`design/full`)

- **Branch:** `design/full` (from `origin/master`)
- **Inventory:** `design/inventory.md` — 10 screens, 14 components, 34 variants/states, 5 flows, 2 themes (`Obsidian Dark`, `Obsidian Light`) + `prefers-reduced-motion`.
- **Tokens & Motion:** `design/tokens.json` (42 tokens: 16 colors, 15 dimensions, 2 shadows, 6 durations, 3 cubic-beziers) and `design/motion.json` (9 motion tokens, 8 `@keyframes`, 4 spring presets, 2 reduced-motion sources) extracted via `design/tools/extract_cleaverparse_tokens.py`.
- **OpenPencil File:** `design/cleaverparse.fig` (6 pages: `Tokens`, `Motion`, `Components`, `States`, `Screens`, `Flows`), built with `design/tools/build_fig.py` + `design/tools/build_full_fig.mjs`.
- **Component Map:** `design/component-map.json` (14 component sets, 10 screens in Dark/Light, 5 flows).
- **Strict Lint:** `openpencil lint design/cleaverparse.fig --preset strict` — `0` errors, `1041` warnings, `0` info.
- **Screenshots:** Exported all 6 pages at `0.5x` to `design/screenshots/{tokens,motion,components,states,screens,flows}.png`.
- **Narada:** Not registered in Narada (noted).
