import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const figPath = path.join(repo, 'design/cleaverparse.fig');
const tokensJson = JSON.parse(fs.readFileSync(path.join(repo, 'design/tokens.json'), 'utf8'));

function parsePx(val) {
  if (typeof val !== 'string') return null;
  const m = val.trim().match(/^(-?[\d.]+)px$/);
  if (m) return parseFloat(m[1]);
  return null;
}

const floatSpecs = [];
for (const [name, tok] of Object.entries(tokensJson.tokens || {})) {
  if (tok.$type !== 'dimension') continue;
  const px = parsePx(tok.$value);
  if (px !== null && px >= 0) {
    floatSpecs.push({ name, value: px });
  }
}

const pluginScript = String.raw`
const FLOAT_SPECS = __FLOAT_SPECS__;

await figma.loadFontAsync({ family: "Inter", style: "Regular" });
await figma.loadFontAsync({ family: "Inter", style: "Medium" });
await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });
await figma.loadFontAsync({ family: "Inter", style: "Bold" }).catch(() => {});

const cols = await figma.variables.getLocalVariableCollectionsAsync();
const col = cols.find(c => c.name.includes("CleverParse")) || cols[0];
const darkModeId = col.modes.find(m => m.name.includes("Dark"))?.modeId || col.modes[0].modeId;
const lightModeId = col.modes.find(m => m.name.includes("Light"))?.modeId || col.modes[1]?.modeId || darkModeId;

let allVars = await figma.variables.getLocalVariablesAsync();
const varByName = new Map(allVars.map(v => [v.name, v]));

// Ensure all dimension/float tokens exist as FLOAT variables in col
for (const spec of FLOAT_SPECS) {
  const n = spec.name.startsWith("--") ? spec.name.slice(2) : spec.name;
  if (!varByName.has(n)) {
    const v = figma.variables.createVariable(n, col, "FLOAT");
    v.setValueForMode(darkModeId, spec.value);
    if (lightModeId !== darkModeId) v.setValueForMode(lightModeId, spec.value);
    varByName.set(n, v);
  }
}

// Add semantic warning color for Cancel button if not present
if (!varByName.has("--text-warning")) {
  const vw = figma.variables.createVariable("--text-warning", col, "COLOR");
  vw.setValueForMode(darkModeId, { r: 224/255, g: 108/255, b: 117/255, a: 1 });
  if (lightModeId !== darkModeId) vw.setValueForMode(lightModeId, { r: 211/255, g: 47/255, b: 47/255, a: 1 });
  varByName.set("--text-warning", vw);
}

const V = (names) => {
  for (const raw of (Array.isArray(names) ? names : [names])) {
    const n = raw.startsWith("--") ? raw.slice(2) : raw;
    if (varByName.has(n)) return varByName.get(n);
    if (varByName.has(raw)) return varByName.get(raw);
  }
  return null;
};

function parseHex(h) {
  const s = (h || "#1e1e1e").replace("#", "");
  const full = s.length === 3 ? s.split("").map(x => x + x).join("") : s.slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16) / 255,
    g: parseInt(full.slice(2, 4), 16) / 255,
    b: parseInt(full.slice(4, 6), 16) / 255,
  };
}

const bindPaint = (node, prop, varNames, fallbackHex = "#262626", opacity = 1) => {
  const v = V(varNames);
  let paint = { type: "SOLID", color: parseHex(fallbackHex), opacity };
  if (v) paint = figma.variables.setBoundVariableForPaint(paint, "color", v);
  node[prop] = [paint];
  if (opacity < 1) {
    // Re-apply opacity after binding (OpenPencil 0.17 gotcha)
    const p2 = Object.assign({}, node[prop][0], { opacity });
    node[prop] = [p2];
  }
};

const bindFloat = (node, field, varNames, fallbackVal) => {
  if (fallbackVal !== undefined) node[field] = fallbackVal;
  const v = V(varNames);
  if (v) {
    try { node.setBoundVariable(field, v); } catch {}
  }
};

function getOrReplacePage(name) {
  let p = figma.root.children.find(c => c.name === name);
  if (p) {
    for (const ch of [...p.children]) {
      try { ch.remove(); } catch {}
    }
  } else {
    p = figma.createPage();
    p.name = name;
  }
  return p;
}

function makeText(str, sizeVar, fallbackSize, colorVars, fallbackHex, weight = "Regular", maxW = null) {
  const t = figma.createText();
  t.fontName = { family: "Inter", style: weight };
  t.characters = String(str);
  bindFloat(t, "fontSize", sizeVar, fallbackSize);
  bindPaint(t, "fills", colorVars, fallbackHex);
  if (maxW) {
    t.textAutoResize = "HEIGHT";
    t.resize(maxW, Math.max(18, fallbackSize * 1.4));
  }
  return t;
}

function makeAutoFrame(name, dir = "VERTICAL", gapVar = ["--size-4-2"], gapFallback = 8, padVar = ["--size-4-3"], padFallback = 12) {
  const f = figma.createFrame();
  f.name = name;
  f.layoutMode = dir;
  f.primaryAxisSizingMode = "AUTO";
  f.counterAxisSizingMode = "AUTO";
  bindFloat(f, "itemSpacing", gapVar, gapFallback);
  bindFloat(f, "paddingTop", padVar, padFallback);
  bindFloat(f, "paddingBottom", padVar, padFallback);
  bindFloat(f, "paddingLeft", padVar, padFallback);
  bindFloat(f, "paddingRight", padVar, padFallback);
  f.fills = [];
  return f;
}

// ---------- 1. COMPONENTS PAGE (14 Components, 34 Variants/States) ----------
const compPage = getOrReplacePage("Components");
await figma.setCurrentPageAsync(compPage);

const COMP_DEFS = [
  {
    name: "Progress Bar",
    source: "cleverparse/src/modal.ts:22-27,cleverparse/styles.css:20-33",
    desc: "4px track (--background-secondary) with 2px radius and --interactive-accent fill",
    variants: [
      { label: "State=Initial (0%)", w: 320, h: 4, kind: "progress", pct: 0 },
      { label: "State=In Progress (50%)", w: 320, h: 4, kind: "progress", pct: 0.5 },
      { label: "State=Complete (100%)", w: 320, h: 4, kind: "progress", pct: 1.0 },
    ],
  },
  {
    name: "Button",
    source: "cleverparse/src/modal.ts:34,59,86,cleverparse/src/settings-tab.ts:34-37,cleverparse/styles.css:86-104",
    desc: "Obsidian Setting/Modal buttons: Secondary (Check), Warning (Cancel), CTA (Close), Open Note (with spring hover)",
    variants: [
      { label: "Variant=Secondary, State=Default", w: 88, h: 32, bg: ["--interactive-normal"], bgHex: "#363636", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "Check" },
      { label: "Variant=Secondary, State=Pressed", w: 84, h: 30, bg: ["--interactive-hover"], bgHex: "#424242", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--interactive-accent"], strokeHex: "#7f6df2", sw: 1, text: "Check" },
      { label: "Variant=Warning, State=Default", w: 96, h: 32, bg: ["--background-modifier-error"], bgHex: "#991b1b", fg: ["--text-on-accent"], fgHex: "#ffffff", text: "Cancel" },
      { label: "Variant=CTA, State=Default", w: 96, h: 32, bg: ["--interactive-accent"], bgHex: "#7f6df2", fg: ["--text-on-accent"], fgHex: "#ffffff", text: "Close" },
      { label: "Variant=Open Note, State=Default", w: 92, h: 26, bg: ["--interactive-accent"], bgHex: "#7f6df2", fg: ["--text-on-accent"], fgHex: "#ffffff", text: "Open note", fontSizeVar: ["--font-ui-smaller"], fontSize: 12 },
      { label: "Variant=Open Note, State=Hover", w: 96, h: 28, bg: ["--interactive-accent-hover"], bgHex: "#8875ff", fg: ["--text-on-accent"], fgHex: "#ffffff", stroke: ["--text-on-accent"], strokeHex: "#ffffff", sw: 1, text: "Open note", fontSizeVar: ["--font-ui-smaller"], fontSize: 12 },
    ],
  },
  {
    name: "Log Entry",
    source: "cleverparse/src/modal.ts:45-51,70-75,cleverparse/styles.css:36-47,73-83,157-159",
    desc: "Modal log line: Info (stagger fade-slide-in) or Error (shake + --text-error)",
    variants: [
      { label: "Variant=Info, State=Default", w: 340, h: 24, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-muted"], fgHex: "#999999", text: "Processing quarterly-report.pdf...", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
      { label: "Variant=Error, State=Shake", w: 340, h: 24, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-error"], fgHex: "#fb464c", text: "❌ scan-04.pdf: LiteParse timed out", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
    ],
  },
  {
    name: "Result Row",
    source: "cleverparse/src/modal.ts:53-68,cleverparse/styles.css:50-58,161-167",
    desc: "Success row inside log panel: checkmark filename + Open note CTA",
    variants: [
      { label: "State=Success", w: 340, h: 34, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-success"], fgHex: "#44cf6e", text: "✅ quarterly-report.pdf          [Open note]", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
    ],
  },
  {
    name: "Log Panel",
    source: "cleverparse/src/modal.ts:29,cleverparse/styles.css:147-155",
    desc: "Scrollable log container (max-height 200px, --background-secondary, --radius-s)",
    variants: [
      { label: "State=Empty", w: 360, h: 72, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-muted"], fgHex: "#999999", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "Waiting for parser output...", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
      { label: "State=Populated", w: 360, h: 120, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "Processing quarterly-report.pdf...\n✅ quarterly-report.pdf   [Open note]\n✅ meeting-notes.docx    [Open note]", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
    ],
  },
  {
    name: "Setting Row — Text Input",
    source: "cleverparse/src/settings-tab.ts:20-29,54-64,97-105,226-240",
    desc: "Obsidian Setting row with label, description, and text input",
    variants: [
      { label: "State=Default", w: 420, h: 58, bg: ["--background-primary"], bgHex: "#1e1e1e", fg: ["--text-faint"], fgHex: "#666666", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "LiteParse path            [ lit ]" },
      { label: "State=Filled", w: 420, h: 58, bg: ["--background-primary"], bgHex: "#1e1e1e", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "Default input folder      [ _inbox/docs ]" },
      { label: "State=Focus", w: 420, h: 58, bg: ["--background-primary"], bgHex: "#1e1e1e", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--interactive-accent"], strokeHex: "#7f6df2", sw: 2, text: "Default output folder     [ _parsed/docs ]" },
    ],
  },
  {
    name: "Setting Row — Toggle",
    source: "cleverparse/src/settings-tab.ts:42-51,67-95,111-202",
    desc: "Obsidian Setting row with boolean toggle switch",
    variants: [
      { label: "State=On", w: 420, h: 52, bg: ["--background-primary"], bgHex: "#1e1e1e", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--interactive-accent"], strokeHex: "#7f6df2", sw: 1, text: "OCR — Extract text from images       ( ●)" },
      { label: "State=Off", w: 420, h: 52, bg: ["--background-primary"], bgHex: "#1e1e1e", fg: ["--text-muted"], fgHex: "#999999", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "Save JSON sidecar — Save raw JSON    (○ )" },
    ],
  },
  {
    name: "Setting Row — Button",
    source: "cleverparse/src/settings-tab.ts:31-37",
    desc: "Obsidian Setting row with action button (Check LiteParse)",
    variants: [
      { label: "State=Default", w: 420, h: 56, bg: ["--background-primary"], bgHex: "#1e1e1e", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "Check LiteParse                      [ Check ]" },
    ],
  },
  {
    name: "Collapsible Details",
    source: "cleverparse/src/settings-tab.ts:107-109,cleverparse/styles.css:132-144",
    desc: "Bases & Smart Properties <details> disclosure",
    variants: [
      { label: "State=Collapsed", w: 420, h: 40, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "▸ Bases & Smart Properties" },
      { label: "State=Expanded", w: 420, h: 96, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--interactive-accent"], strokeHex: "#7f6df2", sw: 1, text: "▾ Bases & Smart Properties\n   Overwrite mode (○ )  ·  Smart properties ( ●)\n   7 metadata toggles enabled" },
    ],
  },
  {
    name: "Folder Suggest Item",
    source: "cleverparse/src/suggester.ts:23-25",
    desc: "Autocomplete row in FolderSuggest popover",
    variants: [
      { label: "State=Default", w: 260, h: 30, bg: ["--background-primary"], bgHex: "#1e1e1e", fg: ["--text-normal"], fgHex: "#dadada", text: "_inbox/docs", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
      { label: "State=Hover", w: 260, h: 30, bg: ["--background-modifier-hover"], bgHex: "#303030", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--interactive-accent"], strokeHex: "#7f6df2", sw: 1, text: "_parsed/docs", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
    ],
  },
  {
    name: "Ribbon Icon",
    source: "cleverparse/src/main.ts:26-28",
    desc: "Obsidian left ribbon icon (file-digit)",
    variants: [
      { label: "State=Default", w: 36, h: 36, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-muted"], fgHex: "#999999", text: "📄" },
      { label: "State=Hover", w: 36, h: 36, bg: ["--background-modifier-hover"], bgHex: "#303030", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--interactive-accent"], strokeHex: "#7f6df2", sw: 1, text: "📄" },
    ],
  },
  {
    name: "Status Bar Item",
    source: "cleverparse/src/main.ts:23-24,74-88,cleverparse/styles.css:121-129",
    desc: "Obsidian status bar item with completion pulse",
    variants: [
      { label: "State=Ready", w: 220, h: 24, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-muted"], fgHex: "#999999", text: "CleverParse: Ready", fontSizeVar: ["--font-ui-smaller"], fontSize: 12 },
      { label: "State=Last Parsed", w: 260, h: 24, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-muted"], fgHex: "#999999", text: "CleverParse: Last parsed 3 of 3 files • 4s", fontSizeVar: ["--font-ui-smaller"], fontSize: 12 },
      { label: "State=Pulse", w: 260, h: 24, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--interactive-accent-text"], fgHex: "#9b8cff", text: "CleverParse: Last parsed 3 of 3 files • 4s", fontSizeVar: ["--font-ui-smaller"], fontSize: 12 },
    ],
  },
  {
    name: "Context Menu Item",
    source: "cleverparse/src/main.ts:53-57",
    desc: "File explorer context menu entry for supported files",
    variants: [
      { label: "State=Default", w: 240, h: 32, bg: ["--background-primary"], bgHex: "#1e1e1e", fg: ["--text-normal"], fgHex: "#dadada", text: "📄  CleverParse: Ingest this file", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
      { label: "State=Hover", w: 240, h: 32, bg: ["--background-modifier-hover"], bgHex: "#303030", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--interactive-accent"], strokeHex: "#7f6df2", sw: 1, text: "📄  CleverParse: Ingest this file", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
    ],
  },
  {
    name: "Notice Toast",
    source: "cleverparse/src/commands.ts:24,39,45,91-96,cleverparse/src/settings-tab.ts:209-222",
    desc: "Obsidian Notice toast for status, success, and error feedback",
    variants: [
      { label: "Variant=Info, State=Default", w: 340, h: 48, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-normal"], fgHex: "#dadada", stroke: ["--background-modifier-border"], strokeHex: "#363636", sw: 1, text: "CleverParse: open a PDF, Office document or image first.", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
      { label: "Variant=Success, State=Default", w: 340, h: 48, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-success"], fgHex: "#44cf6e", stroke: ["--text-success"], strokeHex: "#44cf6e", sw: 1, text: "✅ Parsed report.pdf: 4 page(s), 3120 characters.", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
      { label: "Variant=Error, State=Default", w: 340, h: 48, bg: ["--background-secondary"], bgHex: "#262626", fg: ["--text-error"], fgHex: "#fb464c", stroke: ["--text-error"], strokeHex: "#fb464c", sw: 1, text: "❌ LiteParse not found. Install @llamaindex/liteparse.", fontSizeVar: ["--font-ui-small"], fontSize: 13 },
    ],
  },
];

const setByName = {};
const compMap = { components: {}, screens: {}, flows: {} };

const cpHeader = makeAutoFrame("Components Header", "VERTICAL", ["--size-4-1"], 4, ["--size-4-4"], 16);
cpHeader.x = 40; cpHeader.y = 24;
cpHeader.appendChild(makeText("CleaverParse — Component Library (14 Component Sets, 34 Variants/States)", ["--font-ui-large"], 18, ["--text-normal"], "#dadada", "Bold"));
cpHeader.appendChild(makeText("Bound to Obsidian CSS variables & CleverParse tokens. Every set cites its source file:line.", ["--font-ui-small"], 13, ["--text-muted"], "#999999"));
compPage.appendChild(cpHeader);

let cx = 40, cy = 120;
for (const def of COMP_DEFS) {
  const variantNodes = [];
  for (const v of def.variants) {
    const comp = figma.createComponent();
    comp.name = v.label;
    comp.description = "Source: " + def.source;

    if (v.kind === "progress") {
      comp.layoutMode = "NONE";
      comp.resize(v.w, v.h);
      bindPaint(comp, "fills", ["--background-secondary"], "#262626");
      bindFloat(comp, "cornerRadius", ["cp-progress-radius"], 2);
      if (v.pct > 0) {
        const fill = figma.createRectangle();
        fill.name = "ProgressFill";
        fill.resize(Math.max(4, Math.round(v.w * v.pct)), v.h);
        bindPaint(fill, "fills", ["--interactive-accent"], "#7f6df2");
        bindFloat(fill, "cornerRadius", ["cp-progress-radius"], 2);
        comp.appendChild(fill);
      }
    } else {
      comp.layoutMode = "HORIZONTAL";
      comp.primaryAxisAlignItems = "CENTER";
      comp.counterAxisAlignItems = "CENTER";
      comp.primaryAxisSizingMode = "FIXED";
      comp.counterAxisSizingMode = "FIXED";
      comp.resize(v.w, v.h);
      bindFloat(comp, "paddingLeft", ["--size-4-3"], 12);
      bindFloat(comp, "paddingRight", ["--size-4-3"], 12);
      bindFloat(comp, "paddingTop", ["--size-4-1"], 4);
      bindFloat(comp, "paddingBottom", ["--size-4-1"], 4);
      bindFloat(comp, "cornerRadius", ["--radius-s"], 4);
      bindPaint(comp, "fills", v.bg, v.bgHex);
      if (v.stroke) {
        bindPaint(comp, "strokes", v.stroke, v.strokeHex);
        comp.strokeWeight = v.sw || 1;
      }
      const txt = makeText(v.text, v.fontSizeVar || ["--font-ui-small"], v.fontSize || 13, v.fg, v.fgHex, "Medium", v.w - 24);
      comp.appendChild(txt);
    }

    compPage.appendChild(comp);
    variantNodes.push(comp);
  }

  const cset = figma.combineAsVariants(variantNodes, compPage);
  cset.name = def.name;
  cset.description = "Source: " + def.source + " — " + def.desc;
  cset.layoutMode = "HORIZONTAL";
  cset.layoutWrap = "WRAP";
  cset.itemSpacing = 12;
  cset.counterAxisSpacing = 12;
  cset.paddingTop = 16;
  cset.paddingBottom = 16;
  cset.paddingLeft = 16;
  cset.paddingRight = 16;
  cset.primaryAxisSizingMode = "AUTO";
  cset.counterAxisSizingMode = "AUTO";
  bindPaint(cset, "strokes", ["--background-modifier-border"], "#363636");
  cset.strokeWeight = 1;
  bindFloat(cset, "cornerRadius", ["--radius-m"], 8);
  cset.x = cx;
  cset.y = cy;

  setByName[def.name] = { set: cset, variants: variantNodes };
  compMap.components[def.name] = { id: cset.id, source: def.source, variants: variantNodes.length };
  cy += Math.max(80, cset.height) + 28;
}

// ---------- 2. STATES PAGE (14 rows, 34 instances) ----------
const statesPage = getOrReplacePage("States");
await figma.setCurrentPageAsync(statesPage);

const stHeader = makeAutoFrame("States Header", "VERTICAL", ["--size-4-1"], 4, ["--size-4-4"], 16);
stHeader.x = 40; stHeader.y = 24;
stHeader.appendChild(makeText("CleaverParse — Component States Matrix (34 states across 14 components)", ["--font-ui-large"], 18, ["--text-normal"], "#dadada", "Bold"));
stHeader.appendChild(makeText("Every cell is a live createInstance() from the Components page.", ["--font-ui-small"], 13, ["--text-muted"], "#999999"));
statesPage.appendChild(stHeader);

let sy = 120;
for (const def of COMP_DEFS) {
  const row = makeAutoFrame("Row · " + def.name, "VERTICAL", ["--size-4-2"], 8, ["--size-4-3"], 12);
  row.x = 40; row.y = sy;
  bindPaint(row, "fills", ["--background-secondary"], "#262626");
  bindPaint(row, "strokes", ["--background-modifier-border"], "#363636");
  row.strokeWeight = 1;
  bindFloat(row, "cornerRadius", ["--radius-m"], 8);

  row.appendChild(makeText(def.name + "  ·  " + def.source, ["--font-ui-small"], 13, ["--text-normal"], "#dadada", "Semi Bold"));
  const strip = makeAutoFrame("Strip · " + def.name, "HORIZONTAL", ["--size-4-3"], 12, ["--size-4-1"], 4);

  const entry = setByName[def.name];
  for (const v of entry.variants) {
    const cell = makeAutoFrame("Cell · " + v.name, "VERTICAL", ["--size-4-1"], 4, ["--size-4-1"], 4);
    cell.appendChild(v.createInstance());
    cell.appendChild(makeText(v.name, ["--font-ui-smaller"], 12, ["--text-muted"], "#999999"));
    strip.appendChild(cell);
  }
  row.appendChild(strip);
  statesPage.appendChild(row);
  sy += row.height + 20;
}

// ---------- 3. SCREENS PAGE (10 Screens × Dark & Light = 20 frames) ----------
const screensPage = getOrReplacePage("Screens");
await figma.setCurrentPageAsync(screensPage);

const scHeader = makeAutoFrame("Screens Header", "VERTICAL", ["--size-4-1"], 4, ["--size-4-4"], 16);
scHeader.x = 40; scHeader.y = 24;
scHeader.appendChild(makeText("CleaverParse — Screens & Surfaces (10 screens in Obsidian Dark & Light)", ["--font-ui-large"], 18, ["--text-normal"], "#dadada", "Bold"));
scHeader.appendChild(makeText("Built from Component instances with setExplicitVariableModeForCollection.", ["--font-ui-small"], 13, ["--text-muted"], "#999999"));
screensPage.appendChild(scHeader);

const SCREEN_DEFS = [
  {
    name: "Progress Modal — Parsing",
    source: "cleverparse/src/modal.ts:15-36",
    w: 400,
    items: [
      { comp: "Progress Bar", idx: 1 },
      { comp: "Log Panel", idx: 0 },
      { comp: "Log Entry", idx: 0 },
      { comp: "Button", idx: 2 },
    ],
  },
  {
    name: "Progress Modal — Finished",
    source: "cleverparse/src/modal.ts:84-87",
    w: 400,
    items: [
      { comp: "Progress Bar", idx: 2 },
      { comp: "Result Row", idx: 0 },
      { comp: "Button", idx: 3 },
    ],
  },
  {
    name: "Progress Modal — Finished with Errors",
    source: "cleverparse/src/modal.ts:70-87",
    w: 400,
    items: [
      { comp: "Progress Bar", idx: 2 },
      { comp: "Result Row", idx: 0 },
      { comp: "Log Entry", idx: 1 },
      { comp: "Button", idx: 3 },
    ],
  },
  {
    name: "Settings Tab — General & OCR",
    source: "cleverparse/src/settings-tab.ts:16-106",
    w: 460,
    items: [
      { comp: "Setting Row — Text Input", idx: 0 },
      { comp: "Setting Row — Button", idx: 0 },
      { comp: "Setting Row — Text Input", idx: 1 },
      { comp: "Setting Row — Toggle", idx: 0 },
      { comp: "Collapsible Details", idx: 0 },
    ],
  },
  {
    name: "Settings Tab — Bases & Smart Properties Expanded",
    source: "cleverparse/src/settings-tab.ts:107-202",
    w: 460,
    items: [
      { comp: "Collapsible Details", idx: 1 },
      { comp: "Setting Row — Toggle", idx: 1 },
      { comp: "Setting Row — Toggle", idx: 0 },
    ],
  },
  {
    name: "Folder Suggest Popover",
    source: "cleverparse/src/suggester.ts:3-32",
    w: 320,
    items: [
      { comp: "Folder Suggest Item", idx: 0 },
      { comp: "Folder Suggest Item", idx: 1 },
    ],
  },
  {
    name: "File Context Menu",
    source: "cleverparse/src/main.ts:50-60",
    w: 300,
    items: [
      { comp: "Context Menu Item", idx: 0 },
      { comp: "Context Menu Item", idx: 1 },
    ],
  },
  {
    name: "Command Palette",
    source: "cleverparse/src/main.ts:31-48",
    w: 360,
    items: [
      { comp: "Context Menu Item", idx: 1 },
      { comp: "Context Menu Item", idx: 0 },
    ],
  },
  {
    name: "Ribbon & Status Bar",
    source: "cleverparse/src/main.ts:23-28,81-88",
    w: 320,
    items: [
      { comp: "Ribbon Icon", idx: 0 },
      { comp: "Status Bar Item", idx: 0 },
      { comp: "Status Bar Item", idx: 2 },
    ],
  },
  {
    name: "Obsidian Notices",
    source: "cleverparse/src/commands.ts:24,39,45,91-96",
    w: 380,
    items: [
      { comp: "Notice Toast", idx: 0 },
      { comp: "Notice Toast", idx: 1 },
      { comp: "Notice Toast", idx: 2 },
    ],
  },
];

const screenFrameByName = {};
function buildScreenFrame(def, modeName, modeId, x, y) {
  const f = makeAutoFrame("Screen / " + def.name + " (" + modeName + ")", "VERTICAL", ["--size-4-3"], 12, ["--size-4-4"], 16);
  f.description = "Source: " + def.source;
  f.x = x; f.y = y;
  f.primaryAxisSizingMode = "AUTO";
  f.counterAxisSizingMode = "FIXED";
  f.resize(def.w, 220);
  bindPaint(f, "fills", ["--background-primary"], modeName === "Light" ? "#ffffff" : "#1e1e1e");
  bindPaint(f, "strokes", ["--background-modifier-border"], modeName === "Light" ? "#e0e0e0" : "#363636");
  f.strokeWeight = 1;
  bindFloat(f, "cornerRadius", ["--radius-l"], 12);
  if (modeId) {
    try { f.setExplicitVariableModeForCollection(col, modeId); } catch {}
  }

  const top = makeAutoFrame("TitleBar · " + def.name, "HORIZONTAL", ["--size-4-2"], 8, ["--size-4-1"], 4);
  top.appendChild(makeText("CLEVERPARSE · " + def.name, ["--font-ui-medium"], 15, ["--text-normal"], modeName === "Light" ? "#222222" : "#dadada", "Semi Bold"));
  top.appendChild(makeText("[" + modeName + "]", ["--font-ui-smaller"], 12, ["--text-muted"], modeName === "Light" ? "#5c5c5c" : "#999999", "Medium"));
  f.appendChild(top);
  f.appendChild(makeText("Source: " + def.source, ["--font-ui-smaller"], 12, ["--text-muted"], modeName === "Light" ? "#5c5c5c" : "#999999"));

  for (const item of def.items) {
    const entry = setByName[item.comp];
    if (entry && entry.variants[item.idx]) {
      f.appendChild(entry.variants[item.idx].createInstance());
    }
  }
  screensPage.appendChild(f);
  return f;
}

let sx = 40, sy2 = 120, rowMaxH = 0;
for (let i = 0; i < SCREEN_DEFS.length; i++) {
  const def = SCREEN_DEFS[i];
  const darkF = buildScreenFrame(def, "Dark", darkModeId, sx, sy2);
  const lightF = buildScreenFrame(def, "Light", lightModeId, sx + def.w + 24, sy2);
  screenFrameByName[def.name] = darkF;
  compMap.screens[def.name] = {
    darkId: darkF.id,
    lightId: lightF.id,
    source: def.source,
  };
  rowMaxH = Math.max(rowMaxH, darkF.height, lightF.height);
  if (i % 2 === 1) {
    sx = 40;
    sy2 += rowMaxH + 48;
    rowMaxH = 0;
  } else {
    sx += (def.w + 24) * 2 + 64;
  }
}

// ---------- 4. FLOWS PAGE (5 Flows with Connectors) ----------
const flowsPage = getOrReplacePage("Flows");
await figma.setCurrentPageAsync(flowsPage);

const flHeader = makeAutoFrame("Flows Header", "VERTICAL", ["--size-4-1"], 4, ["--size-4-4"], 16);
flHeader.x = 40; flHeader.y = 24;
flHeader.appendChild(makeText("CleaverParse — User Flows (5 journeys, connected screen steps)", ["--font-ui-large"], 18, ["--text-normal"], "#dadada", "Bold"));
flHeader.appendChild(makeText("Screen steps joined left-to-right with labelled createConnector() edges.", ["--font-ui-small"], 13, ["--text-muted"], "#999999"));
flowsPage.appendChild(flHeader);

const FLOW_DEFS = [
  {
    name: "Flow 1: Ingest Current File (Ribbon)",
    source: "cleverparse/src/main.ts:26-28,cleverparse/src/commands.ts:21-28,51-97",
    steps: [
      { screen: "Ribbon & Status Bar", action: "Click ribbon icon" },
      { screen: "Progress Modal — Parsing", action: "Parse completes" },
      { screen: "Progress Modal — Finished", action: "Show summary" },
      { screen: "Obsidian Notices", action: "" },
    ],
  },
  {
    name: "Flow 2: Ingest Specific File (Context Menu)",
    source: "cleverparse/src/main.ts:50-60,cleverparse/src/commands.ts:30-33,51-97",
    steps: [
      { screen: "File Context Menu", action: "Ingest this file" },
      { screen: "Progress Modal — Parsing", action: "Parse completes" },
      { screen: "Progress Modal — Finished", action: "" },
    ],
  },
  {
    name: "Flow 3: Batch Folder Ingest & Error Recovery",
    source: "cleverparse/src/main.ts:42-48,cleverparse/src/commands.ts:35-49,51-97",
    steps: [
      { screen: "Command Palette", action: "Ingest default folder" },
      { screen: "Progress Modal — Parsing", action: "Item fails" },
      { screen: "Progress Modal — Finished with Errors", action: "Report errors" },
      { screen: "Obsidian Notices", action: "" },
    ],
  },
  {
    name: "Flow 4: Configure Settings & Folder Autocomplete",
    source: "cleverparse/src/settings-tab.ts:16-240,cleverparse/src/suggester.ts:3-32",
    steps: [
      { screen: "Settings Tab — General & OCR", action: "Type folder path" },
      { screen: "Folder Suggest Popover", action: "Expand Bases" },
      { screen: "Settings Tab — Bases & Smart Properties Expanded", action: "" },
    ],
  },
  {
    name: "Flow 5: Check LiteParse Installation",
    source: "cleverparse/src/settings-tab.ts:31-37,206-224",
    steps: [
      { screen: "Settings Tab — General & OCR", action: "Click Check" },
      { screen: "Obsidian Notices", action: "" },
    ],
  },
];

let fy = 120;
for (const flow of FLOW_DEFS) {
  const title = makeText(flow.name + "  ·  " + flow.source, ["--font-ui-medium"], 15, ["--text-normal"], "#dadada", "Semi Bold");
  title.x = 40; title.y = fy;
  flowsPage.appendChild(title);

  let fx = 40;
  const stepY = fy + 32;
  const stepNodes = [];
  let maxStepH = 0;

  for (const st of flow.steps) {
    const srcFrame = screenFrameByName[st.screen];
    const card = srcFrame ? srcFrame.clone() : makeAutoFrame("FlowStep · " + st.screen, "VERTICAL");
    card.name = "FlowStep · " + st.screen;
    card.x = fx;
    card.y = stepY;
    flowsPage.appendChild(card);
    stepNodes.push({ node: card, action: st.action });
    fx += card.width + 130;
    if (card.height > maxStepH) maxStepH = card.height;
  }

  for (let i = 0; i < stepNodes.length - 1; i++) {
    const a = stepNodes[i];
    const b = stepNodes[i + 1];
    const conn = figma.createConnector();
    conn.name = "Edge · " + a.action;
    conn.connectorStart = { endpointNodeId: a.node.id, magnet: "RIGHT" };
    conn.connectorEnd = { endpointNodeId: b.node.id, magnet: "LEFT" };
    conn.connectorLineType = "ELBOWED";
    conn.connectorEndStrokeCap = "ARROW_EQUILATERAL";
    if (a.action && conn.text) {
      try { conn.text.characters = a.action; } catch {}
    }
    flowsPage.appendChild(conn);
  }
  compMap.flows[flow.name] = { steps: flow.steps.length, source: flow.source };
  fy = stepY + maxStepH + 72;
}

console.log("COMPONENT_MAP_JSON:" + JSON.stringify(compMap));
console.log("Built Components:", Object.keys(setByName).length, "Screens:", SCREEN_DEFS.length, "Flows:", FLOW_DEFS.length);
`;

const out = execFileSync('openpencil', ['eval', figPath, '-w', '--stdin'], {
  input: pluginScript.replace('__FLOAT_SPECS__', JSON.stringify(floatSpecs)),
  encoding: 'utf8',
  maxBuffer: 20 * 1024 * 1024,
});
console.log(out);
const marker = 'COMPONENT_MAP_JSON:';
const idx = out.indexOf(marker);
if (idx !== -1) {
  const line = out.slice(idx + marker.length).split('\n')[0].trim();
  const parsed = JSON.parse(line);
  fs.writeFileSync(path.join(repo, 'design/component-map.json'), JSON.stringify(parsed, null, 2) + '\n', 'utf8');
  console.log('Wrote design/component-map.json');
}
