import { execFile } from "child_process";
import { CleverParseSettings } from "./settings";
import { detectLiteParsePath, forgetLiteParsePath } from "./utils";

const TIMEOUT_MS = 120_000;

export interface ParsedPage {
    number: number;
    text: string;
}

export interface ParseResult {
    text: string;
    pages: ParsedPage[];
    /** Raw LiteParse JSON, saved as the optional sidecar. */
    json: unknown;
    metadata: {
        pageCount: number;
        /** True when LiteParse returned OCR text for at least one item. */
        usedOcr: boolean;
        /** Average confidence of all text items (0 to 1), if any were returned. */
        confidence?: number;
        // LiteParse 1.5 does not report these; kept for future versions.
        detectedTitle?: string;
        author?: string;
        created?: string;
        modified?: string;
        language?: string;
        hasTables?: boolean;
    };
}

interface LiteParseTextItem {
    confidence?: number;
    fontName?: string;
}

interface LiteParsePage {
    page?: number;
    text?: string;
    textItems?: LiteParseTextItem[];
}

/**
 * Builds the argument list for `lit parse`. Arguments go straight to the process
 * (no shell), so file names with quotes, `$` or backticks are safe.
 */
export function buildLiteParseArgs(filePath: string, settings: CleverParseSettings): string[] {
    const args = ["parse", filePath, "--format", "json", "-q"];
    if (!settings.enableOCR) {
        args.push("--no-ocr");
    } else if (settings.ocrLanguage.trim()) {
        args.push("--ocr-language", settings.ocrLanguage.trim());
    }
    return args;
}

/** Maps the JSON printed by `lit parse --format json` to a ParseResult. */
export function mapLiteParseOutput(raw: unknown): ParseResult {
    const rawPages = (raw as { pages?: unknown })?.pages;
    if (!Array.isArray(rawPages)) {
        throw new Error("LiteParse returned unexpected output (no pages). Check that LiteParse is version 1.5 or newer.");
    }

    const pages: ParsedPage[] = (rawPages as LiteParsePage[]).map((p, i) => ({
        number: typeof p.page === "number" ? p.page : i + 1,
        text: (p.text ?? "").trim(),
    }));

    const items = (rawPages as LiteParsePage[]).flatMap(p => p.textItems ?? []);
    const scored = items.filter(it => typeof it.confidence === "number");
    const confidence = scored.length
        ? scored.reduce((sum, it) => sum + (it.confidence as number), 0) / scored.length
        : undefined;

    return {
        text: pages.map(p => p.text).filter(Boolean).join("\n\n"),
        pages,
        json: raw,
        metadata: {
            pageCount: pages.length,
            usedOcr: items.some(it => it.fontName === "OCR"),
            confidence,
        },
    };
}

function runLiteParse(binary: string, args: string[], workDir?: string): Promise<string> {
    return new Promise((resolve, reject) => {
        execFile(binary, args, { cwd: workDir, maxBuffer: 100 * 1024 * 1024, timeout: TIMEOUT_MS }, (error, stdout, stderr) => {
            if (!error) {
                resolve(stdout);
                return;
            }
            const err = error as NodeJS.ErrnoException & { killed?: boolean };
            if (err.code === "ENOENT") {
                forgetLiteParsePath();
                reject(new Error(`LiteParse 'lit' was not found (tried "${binary}"). Install it with "npm i -g @llamaindex/liteparse" or set its full path in settings.`));
            } else if (err.killed) {
                reject(new Error(`LiteParse took longer than ${TIMEOUT_MS / 1000}s and was stopped.`));
            } else {
                const detail = String(stderr || err.message).trim().split("\n").slice(0, 3).join(" ");
                reject(new Error(`LiteParse failed: ${detail}`));
            }
        });
    });
}

/**
 * Parses one file. `workDir` is where LiteParse runs: its Tesseract OCR downloads
 * language data (e.g. eng.traineddata, about 5 MB) into the working directory on
 * first use and reuses it after that, so pass a stable folder.
 */
export async function parseDocumentWithLiteParse(filePath: string, settings: CleverParseSettings, workDir?: string): Promise<ParseResult> {
    const binary = await detectLiteParsePath(settings.liteParsePath);
    const stdout = await runLiteParse(binary, buildLiteParseArgs(filePath, settings), workDir);
    let raw: unknown;
    try {
        raw = JSON.parse(stdout);
    } catch {
        throw new Error("LiteParse returned output that is not JSON.");
    }
    return mapLiteParseOutput(raw);
}
