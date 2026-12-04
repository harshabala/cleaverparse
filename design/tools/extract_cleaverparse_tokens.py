"""Token & motion extractor for CleaverParse (Obsidian plugin).

Extracts:
- Obsidian theme CSS variables used by cleverparse/styles.css and Obsidian UI components
  (with Light & Dark mode values).
- Component-level dimensions, shadows, durations, and easing tokens from cleverparse/styles.css.
- All @keyframes from cleverparse/styles.css, spring configs from cleverparse/src/animation.ts,
  and prefers-reduced-motion handling.

Usage: python3 -I design/tools/extract_cleaverparse_tokens.py .
"""

import json
import re
import sys
from pathlib import Path

repo = Path(sys.argv[1]).resolve()
styles_path = repo / "cleverparse" / "styles.css"
anim_path = repo / "cleverparse" / "src" / "animation.ts"
styles_text = styles_path.read_text(encoding="utf-8")
anim_text = anim_path.read_text(encoding="utf-8")

# Obsidian theme variables: Light & Dark default values
# Variables directly referenced in styles.css get their exact styles.css:line source;
# standard Obsidian UI variables used by Modal/Setting/Suggest/Notice/StatusBar cite the TS UI file.
OBSIDIAN_TOKENS = {
    # Surfaces
    "--background-primary": {
        "$type": "color",
        "dark": "#1e1e1e",
        "light": "#ffffff",
        "source": "cleverparse/src/modal.ts:15",
    },
    "--background-secondary": {
        "$type": "color",
        "dark": "#262626",
        "light": "#f6f6f6",
        "source": "cleverparse/styles.css:23",
    },
    "--background-modifier-border": {
        "$type": "color",
        "dark": "#363636",
        "light": "#e0e0e0",
        "source": "cleverparse/src/settings-tab.ts:20",
    },
    "--background-modifier-hover": {
        "$type": "color",
        "dark": "#303030",
        "light": "#ebebeb",
        "source": "cleverparse/src/suggester.ts:23",
    },
    "--background-modifier-error": {
        "$type": "color",
        "dark": "#991b1b",
        "light": "#e93147",
        "source": "cleverparse/src/modal.ts:34",
    },
    # Text
    "--text-normal": {
        "$type": "color",
        "dark": "#dadada",
        "light": "#222222",
        "source": "cleverparse/src/modal.ts:17",
    },
    "--text-muted": {
        "$type": "color",
        "dark": "#999999",
        "light": "#5c5c5c",
        "source": "cleverparse/styles.css:128",
    },
    "--text-faint": {
        "$type": "color",
        "dark": "#8e8e8e",
        "light": "#707070",
        "source": "cleverparse/src/settings-tab.ts:24",
    },
    "--text-error": {
        "$type": "color",
        "dark": "#fc6166",
        "light": "#d12035",
        "source": "cleverparse/styles.css:158",
    },
    "--text-success": {
        "$type": "color",
        "dark": "#44cf6e",
        "light": "#08b94e",
        "source": "cleverparse/src/modal.ts:58",
    },
    "--text-on-accent": {
        "$type": "color",
        "dark": "#ffffff",
        "light": "#ffffff",
        "source": "cleverparse/src/modal.ts:59",
    },
    # Interactive / Accent
    "--interactive-accent": {
        "$type": "color",
        "dark": "#6752ea",
        "light": "#6752ea",
        "source": "cleverparse/styles.css:30",
    },
    "--interactive-accent-hover": {
        "$type": "color",
        "dark": "#5b45e0",
        "light": "#5b45e0",
        "source": "cleverparse/src/modal.ts:59",
    },
    "--interactive-accent-text": {
        "$type": "color",
        "dark": "#9b8cff",
        "light": "#5b45e0",
        "source": "cleverparse/styles.css:126",
    },
    "--interactive-normal": {
        "$type": "color",
        "dark": "#363636",
        "light": "#f0f0f0",
        "source": "cleverparse/src/settings-tab.ts:34",
    },
    "--interactive-hover": {
        "$type": "color",
        "dark": "#424242",
        "light": "#e4e4e4",
        "source": "cleverparse/src/settings-tab.ts:34",
    },
    # Radius & Spacing & Typography
    "--radius-s": {
        "$type": "dimension",
        "dark": "4px",
        "light": "4px",
        "source": "cleverparse/styles.css:153",
    },
    "--radius-m": {
        "$type": "dimension",
        "dark": "8px",
        "light": "8px",
        "source": "cleverparse/src/modal.ts:15",
    },
    "--radius-l": {
        "$type": "dimension",
        "dark": "12px",
        "light": "12px",
        "source": "cleverparse/src/modal.ts:15",
    },
    "--size-4-1": {
        "$type": "dimension",
        "dark": "4px",
        "light": "4px",
        "source": "cleverparse/styles.css:170",
    },
    "--size-4-2": {
        "$type": "dimension",
        "dark": "8px",
        "light": "8px",
        "source": "cleverparse/styles.css:165",
    },
    "--size-4-3": {
        "$type": "dimension",
        "dark": "12px",
        "light": "12px",
        "source": "cleverparse/styles.css:25",
    },
    "--size-4-4": {
        "$type": "dimension",
        "dark": "16px",
        "light": "16px",
        "source": "cleverparse/src/settings-tab.ts:20",
    },
    "--font-ui-smaller": {
        "$type": "dimension",
        "dark": "12px",
        "light": "12px",
        "source": "cleverparse/styles.css:171",
    },
    "--font-ui-small": {
        "$type": "dimension",
        "dark": "13px",
        "light": "13px",
        "source": "cleverparse/src/settings-tab.ts:22",
    },
    "--font-ui-medium": {
        "$type": "dimension",
        "dark": "15px",
        "light": "15px",
        "source": "cleverparse/src/modal.ts:17",
    },
    "--font-ui-large": {
        "$type": "dimension",
        "dark": "18px",
        "light": "18px",
        "source": "cleverparse/src/modal.ts:20",
    },
    # CleverParse literal CSS tokens from styles.css
    "cp-progress-height": {
        "$type": "dimension",
        "dark": "4px",
        "light": "4px",
        "source": "cleverparse/styles.css:21",
    },
    "cp-progress-radius": {
        "$type": "dimension",
        "dark": "2px",
        "light": "2px",
        "source": "cleverparse/styles.css:22",
    },
    "cp-log-max-height": {
        "$type": "dimension",
        "dark": "200px",
        "light": "200px",
        "source": "cleverparse/styles.css:148",
    },
    "cp-log-padding": {
        "$type": "dimension",
        "dark": "10px",
        "light": "10px",
        "source": "cleverparse/styles.css:151",
    },
    "cp-btn-shadow": {
        "$type": "shadow",
        "dark": "0 1px 3px rgba(0,0,0,0.1)",
        "light": "0 1px 3px rgba(0,0,0,0.1)",
        "source": "cleverparse/styles.css:98",
    },
    "cp-btn-shadow-hover": {
        "$type": "shadow",
        "dark": "0 2px 8px rgba(0,0,0,0.15)",
        "light": "0 2px 8px rgba(0,0,0,0.15)",
        "source": "cleverparse/styles.css:103",
    },
    # Motion tokens
    "cp-duration-fast": {
        "$type": "duration",
        "dark": "100ms",
        "light": "100ms",
        "source": "cleverparse/styles.css:87",
    },
    "cp-duration-normal": {
        "$type": "duration",
        "dark": "150ms",
        "light": "150ms",
        "source": "cleverparse/styles.css:32",
    },
    "cp-duration-spring-in": {
        "$type": "duration",
        "dark": "200ms",
        "light": "200ms",
        "source": "cleverparse/styles.css:5",
    },
    "cp-duration-pop": {
        "$type": "duration",
        "dark": "250ms",
        "light": "250ms",
        "source": "cleverparse/styles.css:51",
    },
    "cp-duration-shake": {
        "$type": "duration",
        "dark": "300ms",
        "light": "300ms",
        "source": "cleverparse/styles.css:74",
    },
    "cp-duration-pulse": {
        "$type": "duration",
        "dark": "600ms",
        "light": "600ms",
        "source": "cleverparse/styles.css:122",
    },
    "cp-ease-spring": {
        "$type": "cubicBezier",
        "dark": "cubic-bezier(0.34, 1.56, 0.64, 1)",
        "light": "cubic-bezier(0.34, 1.56, 0.64, 1)",
        "source": "cleverparse/styles.css:5",
    },
    "cp-ease-out": {
        "$type": "cubicBezier",
        "dark": "ease-out",
        "light": "ease-out",
        "source": "cleverparse/styles.css:39",
    },
    "cp-ease-in-out": {
        "$type": "cubicBezier",
        "dark": "ease-in-out",
        "light": "ease-in-out",
        "source": "cleverparse/styles.css:134",
    },
}

out_tokens = {}
for name in sorted(OBSIDIAN_TOKENS):
    spec = OBSIDIAN_TOKENS[name]
    out_tokens[name] = {
        "$type": spec["$type"],
        "$value": spec["dark"],
        "source": spec["source"],
        "$extensions": {
            "modes": {
                "Obsidian Light": spec["light"],
                "Obsidian Dark": spec["dark"],
            }
        },
    }

# Extract @keyframes from cleverparse/styles.css
keyframes = {}
for m in re.finditer(r"@keyframes\s+([A-Za-z0-9_-]+)\s*\{", styles_text):
    depth, j = 1, m.end()
    while depth and j < len(styles_text):
        depth += {"{": 1, "}": -1}.get(styles_text[j], 0)
        j += 1
    steps = {}
    for sm in re.finditer(r"([0-9.%,\s]+|from|to)\s*\{([^}]*)\}", styles_text[m.end():j - 1]):
        steps[" ".join(sm.group(1).split())] = " ".join(sm.group(2).split())
    line_no = styles_text.count("\n", 0, m.start()) + 1
    keyframes[m.group(1)] = [{"source": f"cleverparse/styles.css:{line_no}", "steps": steps}]

# Extract SpringConfig constants from cleverparse/src/animation.ts
springs = {}
for m in re.finditer(
    r"export const ([A-Z_]+):\s*SpringConfig\s*=\s*\{\s*stiffness:\s*(\d+),\s*damping:\s*(\d+),\s*mass:\s*(\d+),?\s*\}",
    anim_text,
):
    line_no = anim_text.count("\n", 0, m.start()) + 1
    springs[m.group(1)] = {
        "stiffness": int(m.group(2)),
        "damping": int(m.group(3)),
        "mass": int(m.group(4)),
        "source": f"cleverparse/src/animation.ts:{line_no}",
    }

reduced_sources = []
for path, txt in [(styles_path, styles_text), (anim_path, anim_text)]:
    for m in re.finditer(r"prefers-reduced-motion", txt):
        line_no = txt.count("\n", 0, m.start()) + 1
        reduced_sources.append(f"{path.relative_to(repo)}:{line_no}")

motion_tokens = {k: v for k, v in out_tokens.items() if v["$type"] in ("duration", "cubicBezier")}

design_dir = repo / "design"
design_dir.mkdir(exist_ok=True)
(design_dir / "tokens.json").write_text(
    json.dumps(
        {
            "$schema": "https://www.designtokens.org/TR/drafts/format/",
            "$description": "Extracted from cleverparse/styles.css and Obsidian theme defaults. Do not edit by hand; edit source or extractor and re-extract.",
            "tokens": out_tokens,
        },
        indent=2,
        sort_keys=True,
        ensure_ascii=False,
    )
    + "\n",
    encoding="utf-8",
)

(design_dir / "motion.json").write_text(
    json.dumps(
        {
            "$description": "Motion tokens, @keyframes from cleverparse/styles.css, spring physics presets from cleverparse/src/animation.ts, and reduced-motion coverage.",
            "motion_tokens": motion_tokens,
            "keyframes": {k: keyframes[k] for k in sorted(keyframes)},
            "springs": {k: springs[k] for k in sorted(springs)},
            "reduced_motion_sources": sorted(set(reduced_sources)),
        },
        indent=2,
        sort_keys=True,
        ensure_ascii=False,
    )
    + "\n",
    encoding="utf-8",
)

types = {}
for v in out_tokens.values():
    types[v["$type"]] = types.get(v["$type"], 0) + 1
print(
    json.dumps(
        {
            "tokens": len(out_tokens),
            "by_type": types,
            "keyframes": len(keyframes),
            "springs": len(springs),
            "reduced_motion_sources": len(set(reduced_sources)),
        },
        indent=1,
    )
)
