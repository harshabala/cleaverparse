# CleaverParse Design System & Full Capture

Complete OpenPencil design capture for **CleaverParse** (Obsidian plugin), built from `cleverparse/styles.css` and `cleverparse/src/`.

## Coverage Table

| Category | Inventory Count | `.fig` Count | Coverage | Notes |
|---|---|---|---|---|
| **Tokens** | 42 | 42 | 100% | 16 colors (Obsidian Light & Dark modes), 15 dimensions, 2 shadows, 6 durations, 3 cubic-beziers (`design/tokens.json`) |
| **Motion** | 9 tokens, 8 keyframes, 4 springs, 2 reduced-motion | 9 tokens, 8 keyframes | 100% | `cleverparse/styles.css` `@keyframes` + `prefers-reduced-motion`; `cleverparse/src/animation.ts` spring presets (`design/motion.json`) |
| **Components** | 14 | 14 | 100% | All 14 `COMPONENT_SET` nodes on `Components` page, variable-bound with `source: file:line` |
| **Variants / States** | 34 | 34 | 100% | All 34 `COMPONENT` variants in `Components` and instantiated on `States` page |
| **Screens** | 10 | 20 (10 Dark + 10 Light) | 100% | All 10 screens in both Obsidian Dark and Obsidian Light modes on `Screens` page |
| **Flows** | 5 | 5 | 100% | All 5 user journeys with labelled `createConnector()` edges on `Flows` page |

## Strict Lint

```sh
openpencil lint design/cleaverparse.fig --preset strict
```

- **Errors:** `0`
- **Warnings:** `1041` (non-blocking OpenPencil strict preset warnings on generated token/motion/scaffolding layers)
- **Info:** `0`

## Screenshots

- [Tokens](screenshots/tokens.png)
- [Motion](screenshots/motion.png)
- [Components](screenshots/components.png)
- [States](screenshots/states.png)
- [Screens](screenshots/screens.png)
- [Flows](screenshots/flows.png)

## Regenerate

```sh
# 1. Extract tokens and motion from cleverparse/styles.css and cleverparse/src/animation.ts
python3 -I design/tools/extract_cleaverparse_tokens.py .

# 2. Build initial Tokens & Motion pages
python3 -I design/tools/build_fig.py .

# 3. Build Components, States, Screens, Flows & component-map.json
node design/tools/build_full_fig.mjs

# 4. Verify strict lint (errorCount === 0)
openpencil lint design/cleaverparse.fig --preset strict

# 5. Export all 6 pages as PNG
for p in Tokens Motion Components States Screens Flows; do
  openpencil export design/cleaverparse.fig -f png --page "$p" -s 0.5 -o "design/screenshots/$(echo $p | tr '[:upper:]' '[:lower:]').png"
done
```
