/**
 * Pure, dependency-free logic. Nothing in this file may import "obsidian" or
 * Node built-ins, so it can be unit-tested without the Obsidian runtime.
 */

export const PLUGIN_VERSION = "1.0.0";

export const SUPPORTED_EXTENSIONS: readonly string[] = [
    "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "jpg", "jpeg", "png", "tiff",
];

export const DEFAULT_INPUT_FOLDER = "_inbox/docs";
export const DEFAULT_OUTPUT_FOLDER = "_parsed/docs";

export interface CleverParseSettings {
    liteParsePath: string;
    defaultInputFolder: string;
    defaultOutputFolder: string;
    enableOCR: boolean;
    ocrLanguage: string;
    insertPageMarkers: boolean;
    enableSmartProperties: boolean;
    overwriteMode: boolean;
    saveJsonSidecar: boolean;
    templaterTemplateName: string;
    openNoteAfterIngest: boolean;
    enableDetectedTitle: boolean;
    enableDocumentAuthor: boolean;
    enableDocumentCreated: boolean;
    enableDocumentModified: boolean;
    enableLanguage: boolean;
    enableHasTables: boolean;
    enableConfidenceScore: boolean;
    /** Turns off every CleverParse animation (in addition to the OS reduced-motion preference). */
    disableAnimations: boolean;
    /** Source files larger than this (in megabytes) are rejected before parsing. */
    maxFileSizeMb: number;
    /** Per-file parse timeout in seconds. */
    timeoutSeconds: number;
    /** Writes extra diagnostic lines to the developer console. Never logs document content. */
    debugLogging: boolean;
}

export const DEFAULT_SETTINGS: CleverParseSettings = {
    liteParsePath: "lit",
    defaultInputFolder: DEFAULT_INPUT_FOLDER,
    defaultOutputFolder: DEFAULT_OUTPUT_FOLDER,
    enableOCR: true,
    ocrLanguage: "eng",
    insertPageMarkers: true,
    enableSmartProperties: true,
    overwriteMode: false,
    saveJsonSidecar: false,
    templaterTemplateName: "",
    openNoteAfterIngest: true,
    enableDetectedTitle: true,
    enableDocumentAuthor: true,
    enableDocumentCreated: true,
    enableDocumentModified: true,
    enableLanguage: true,
    enableHasTables: true,
    enableConfidenceScore: true,
    disableAnimations: false,
    maxFileSizeMb: 200,
    timeoutSeconds: 60,
    debugLogging: false,
};

export interface ParseMetadata {
    pageCount: number;
    detectedTitle?: string;
    author?: string;
    created?: string;
    modified?: string;
    language?: string;
    hasTables?: boolean;
    confidence?: number;
}

export interface ParsedPage {
    text: string;
}

export interface ParseResult {
    text: string;
    pages: ParsedPage[];
    /** The raw decoded LiteParse JSON, kept for the optional sidecar. */
    json: unknown;
    metadata: ParseMetadata;
}

/** Tesseract language codes: `eng`, `fra`, `chi_sim`, or a `+` joined list such as `eng+deu`. */
const OCR_LANGUAGE_RE = /^[a-z]{3}(?:_[a-zA-Z]{2,8})?(?:\+[a-z]{3}(?:_[a-zA-Z]{2,8})?)*$/;

export function isValidOcrLanguage(value: string): boolean {
    return value.length <= 64 && OCR_LANGUAGE_RE.test(value);
}

export function getExtension(pathOrName: string): string {
    const base = pathOrName.split(/[\\/]/).pop() ?? "";
    const dot = base.lastIndexOf(".");
    if (dot <= 0) return "";
    return base.slice(dot + 1).toLowerCase();
}

export function isSupportedExtension(ext: string): boolean {
    return SUPPORTED_EXTENSIONS.includes(ext.toLowerCase());
}

export function isSupportedPath(pathOrName: string): boolean {
    return isSupportedExtension(getExtension(pathOrName));
}

/** Escapes a string as a double-quoted YAML scalar on a single line. */
export function yamlEscape(str: string): string {
    if (!str) return '""';
    const escaped = str
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"')
        .replace(/[\r\n\t]+/g, " ")
        // eslint-disable-next-line no-control-regex -- stripping control characters is the purpose
        .replace(/[\u0000-\u001f\u007f]/g, "");
    return `"${escaped}"`;
}

/** Removes characters that are invalid in file names / headings on common platforms. */
export function sanitizeTitle(title: string): string {
    return title
        // eslint-disable-next-line no-control-regex -- stripping control characters is the purpose
        .replace(/[\u0000-\u001f]/g, " ")
        .replace(/[\\/:*?"<>|]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Normalizes a user-supplied vault folder. Returns null when the value is unsafe
 * (absolute path, parent traversal, or contains a drive letter).
 * An empty string is treated as "use the fallback".
 */
export function sanitizeVaultFolder(input: string, fallback: string): string | null {
    const trimmed = input.trim().replace(/\\/g, "/");
    if (trimmed === "") return fallback;
    if (trimmed.startsWith("/") || /^[a-zA-Z]:/.test(trimmed)) return null;
    const parts = trimmed.split("/").filter((p) => p !== "" && p !== ".");
    if (parts.some((p) => p === "..")) return null;
    if (parts.length === 0) return fallback;
    return parts.join("/");
}

export function summarize(content: string, max = 200): string {
    const flat = content.replace(/\s+/g, " ").trim();
    return flat.length > max ? flat.substring(0, max) + "..." : flat;
}

export function countWords(content: string): number {
    const trimmed = content.trim();
    return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

export function buildPageContent(pages: ParsedPage[], fallbackText: string, insertMarkers: boolean): string {
    if (insertMarkers && pages.length > 0) {
        return pages.map((p, i) => `## Page ${i + 1}\n\n${p.text}`).join("\n\n").trim();
    }
    return fallbackText;
}

function asString(v: unknown): string | undefined {
    return typeof v === "string" && v.trim() !== "" ? v : undefined;
}

function isRecord(v: unknown): v is Record<string, unknown> {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}

function clamp01(n: number): number {
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1;
}

/** lit 1.x reports confidence per text item; average them when no document-level value exists. */
function averageItemConfidence(pages: unknown[]): number {
    let sum = 0;
    let n = 0;
    for (const p of pages) {
        if (!isRecord(p) || !Array.isArray(p.textItems)) continue;
        for (const item of p.textItems) {
            if (isRecord(item) && typeof item.confidence === "number" && Number.isFinite(item.confidence)) {
                sum += item.confidence;
                n++;
            }
        }
    }
    return n === 0 ? 1 : sum / n;
}

/**
 * Turns the raw LiteParse JSON stdout into a ParseResult.
 * Throws a user-readable Error for corrupt or unexpected output.
 */
export function parseLiteParseOutput(stdout: string): ParseResult {
    const trimmed = stdout.trim();
    if (trimmed === "") {
        throw new Error("LiteParse produced no output. The file may be empty, encrypted or unsupported.");
    }
    let raw: unknown;
    try {
        raw = JSON.parse(trimmed);
    } catch {
        throw new Error("LiteParse returned output that is not valid JSON. The file may be corrupt or the 'lit' version is incompatible.");
    }
    if (!isRecord(raw)) {
        throw new Error("LiteParse returned an unexpected JSON shape (expected an object).");
    }

    const rawPages = Array.isArray(raw.pages) ? raw.pages : [];
    const pages: ParsedPage[] = rawPages.map((p) => ({
        text: isRecord(p) && typeof p.text === "string" ? p.text : "",
    }));
    const topText = typeof raw.text === "string" ? raw.text : "";
    const text = topText !== "" ? topText : pages.map((p) => p.text).join("\n\n").trim();

    const md = isRecord(raw.metadata) ? raw.metadata : {};
    const confidence = clamp01(typeof raw.averageConfidence === "number" ? raw.averageConfidence : averageItemConfidence(rawPages));

    return {
        text,
        pages,
        json: raw,
        metadata: {
            pageCount: pages.length,
            detectedTitle: asString(md.title),
            author: asString(md.author),
            created: asString(md.created),
            modified: asString(md.modified),
            language: asString(md.language),
            hasTables: raw.hasTables === true,
            confidence,
        },
    };
}

/** Builds the argument vector passed to `lit` (never through a shell). */
export function buildLiteParseArgs(filePath: string, settings: Pick<CleverParseSettings, "enableOCR" | "ocrLanguage">): string[] {
    // LiteParse (lit 1.x) runs OCR by default and only offers `--no-ocr` to turn it off.
    const args = ["parse", filePath, "--format", "json", "--quiet"];
    if (settings.enableOCR) {
        const lang = isValidOcrLanguage(settings.ocrLanguage) ? settings.ocrLanguage : DEFAULT_SETTINGS.ocrLanguage;
        args.push("--ocr-language", lang);
    } else {
        args.push("--no-ocr");
    }
    return args;
}

export type FileCheck = { ok: true } | { ok: false; reason: string };

export function checkFileSize(sizeBytes: number, maxMb: number): FileCheck {
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
        return { ok: false, reason: "The file is empty." };
    }
    if (sizeBytes > maxMb * 1024 * 1024) {
        const mb = (sizeBytes / (1024 * 1024)).toFixed(1);
        return { ok: false, reason: `The file is ${mb} MB, which exceeds the ${maxMb} MB limit set in CleverParse settings.` };
    }
    return { ok: true };
}

function clampNumber(v: unknown, min: number, max: number, fallback: number): number {
    return typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
    return typeof v === "boolean" ? v : fallback;
}

function str(v: unknown, fallback: string): string {
    return typeof v === "string" ? v : fallback;
}

/** Merges persisted data over defaults, discarding values of the wrong type. */
export function sanitizeSettings(raw: unknown): CleverParseSettings {
    const r = isRecord(raw) ? raw : {};
    const d = DEFAULT_SETTINGS;
    const ocr = str(r.ocrLanguage, d.ocrLanguage).trim();
    return {
        liteParsePath: str(r.liteParsePath, d.liteParsePath).trim() || d.liteParsePath,
        defaultInputFolder: str(r.defaultInputFolder, d.defaultInputFolder),
        defaultOutputFolder: str(r.defaultOutputFolder, d.defaultOutputFolder),
        enableOCR: bool(r.enableOCR, d.enableOCR),
        ocrLanguage: isValidOcrLanguage(ocr) ? ocr : d.ocrLanguage,
        insertPageMarkers: bool(r.insertPageMarkers, d.insertPageMarkers),
        enableSmartProperties: bool(r.enableSmartProperties, d.enableSmartProperties),
        overwriteMode: bool(r.overwriteMode, d.overwriteMode),
        saveJsonSidecar: bool(r.saveJsonSidecar, d.saveJsonSidecar),
        templaterTemplateName: str(r.templaterTemplateName, d.templaterTemplateName),
        openNoteAfterIngest: bool(r.openNoteAfterIngest, d.openNoteAfterIngest),
        enableDetectedTitle: bool(r.enableDetectedTitle, d.enableDetectedTitle),
        enableDocumentAuthor: bool(r.enableDocumentAuthor, d.enableDocumentAuthor),
        enableDocumentCreated: bool(r.enableDocumentCreated, d.enableDocumentCreated),
        enableDocumentModified: bool(r.enableDocumentModified, d.enableDocumentModified),
        enableLanguage: bool(r.enableLanguage, d.enableLanguage),
        enableHasTables: bool(r.enableHasTables, d.enableHasTables),
        enableConfidenceScore: bool(r.enableConfidenceScore, d.enableConfidenceScore),
        disableAnimations: bool(r.disableAnimations, d.disableAnimations),
        maxFileSizeMb: clampNumber(r.maxFileSizeMb, 1, 4096, d.maxFileSizeMb),
        timeoutSeconds: clampNumber(r.timeoutSeconds, 5, 3600, d.timeoutSeconds),
        debugLogging: bool(r.debugLogging, d.debugLogging),
    };
}

export interface NoteSource {
    name: string;
    path: string;
    basename: string;
    extension: string;
}

export interface NoteFields {
    title: string;
    summary: string;
    wordCount: number;
    parsedAt: string;
}

/** Builds the YAML frontmatter + body for a freshly created note. */
export function buildNoteContent(
    source: NoteSource,
    result: ParseResult,
    body: string,
    settings: Pick<CleverParseSettings, "enableOCR">,
    now: Date = new Date(),
): { content: string; fields: NoteFields } {
    const title = sanitizeTitle(result.metadata.detectedTitle || source.basename) || sanitizeTitle(source.basename) || "Untitled";
    const fields: NoteFields = {
        title,
        summary: summarize(body),
        wordCount: countWords(body),
        parsedAt: now.toISOString(),
    };
    const frontmatter = [
        "---",
        `title: ${yamlEscape(title)}`,
        `aliases: [${yamlEscape(title)}]`,
        `source_file: ${yamlEscape(source.name)}`,
        `source_path: ${yamlEscape(source.path)}`,
        `original_file_link: ${yamlEscape(`[[${source.path}]]`)}`,
        `parsed_at: "${fields.parsedAt}"`,
        `cleverparse_version: "${PLUGIN_VERSION}"`,
        `tags: ["cleverparse", "parsed"]`,
        `file_type: ${yamlEscape(source.extension)}`,
        `summary: ${yamlEscape(fields.summary)}`,
        `page_count: ${result.metadata.pageCount}`,
        `word_count: ${fields.wordCount}`,
        `has_ocr: ${settings.enableOCR}`,
        "---",
    ].join("\n");
    return { content: `${frontmatter}\n\n# ${title}\n\n${body}`, fields };
}

/** "Last parsed 3 files . 12s ago" style status text. */
export function formatStatus(count: number, secondsAgo: number): string {
    return `CleverParse: Last parsed ${count} ${count === 1 ? "file" : "files"} • ${secondsAgo}s ago`;
}
