import { execFile } from "child_process";
import { buildLiteParseArgs, CleverParseSettings, ParseResult, parseLiteParseOutput } from "./core";
import { detectLiteParsePath } from "./utils";
import { debug } from "./log";

export type { ParseResult } from "./core";

const MAX_BUFFER = 100 * 1024 * 1024;

export class ParseAbortedError extends Error {
    constructor() {
        super("Parsing was cancelled.");
        this.name = "ParseAbortedError";
    }
}

interface ExecFailure extends Error {
    code?: string | number;
    killed?: boolean;
    signal?: string | null;
    stderr?: string;
}

/**
 * Runs the LiteParse CLI without a shell (arguments are passed as an array, so
 * file names and settings can never be interpreted as shell syntax).
 */
function runLiteParse(bin: string, args: string[], timeoutMs: number, signal?: AbortSignal): Promise<string> {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new ParseAbortedError());
            return;
        }
        execFile(bin, args, { maxBuffer: MAX_BUFFER, timeout: timeoutMs, signal, windowsHide: true }, (error, stdout, stderr) => {
            if (error) {
                const err = error as ExecFailure;
                if (signal?.aborted) {
                    reject(new ParseAbortedError());
                    return;
                }
                if (err.killed || err.signal === "SIGTERM") {
                    reject(new Error(`LiteParse timed out after ${Math.round(timeoutMs / 1000)}s. Try a smaller file or raise the timeout in settings.`));
                    return;
                }
                const detail = String(stderr || "").trim().split("\n").slice(-3).join(" ").slice(0, 300);
                err.stderr = detail;
                reject(err);
                return;
            }
            resolve(stdout);
        });
    });
}

export async function parseDocumentWithLiteParse(
    absoluteFilePath: string,
    settings: CleverParseSettings,
    signal?: AbortSignal,
    retry = true,
): Promise<ParseResult> {
    const bin = await detectLiteParsePath(settings.liteParsePath);
    const args = buildLiteParseArgs(absoluteFilePath, settings);
    debug(settings, `running ${bin} parse (ocr=${settings.enableOCR})`);

    try {
        const stdout = await runLiteParse(bin, args, settings.timeoutSeconds * 1000, signal);
        return parseLiteParseOutput(stdout);
    } catch (err) {
        if (err instanceof ParseAbortedError) throw err;
        const e = err as ExecFailure;
        if (e.code === "ENOENT") {
            throw new Error("LiteParse 'lit' binary not found. Install it (npm i -g @llamaindex/liteparse) or set its absolute path in CleverParse settings.");
        }
        // Retry once for transient process failures; never for deterministic ones.
        const deterministic = e.message.startsWith("LiteParse produced no output") ||
            e.message.startsWith("LiteParse returned") || e.message.startsWith("LiteParse timed out");
        if (retry && !deterministic) {
            debug(settings, `parse failed, retrying once: ${e.message}`);
            return parseDocumentWithLiteParse(absoluteFilePath, settings, signal, false);
        }
        const suffix = e.stderr ? ` (${e.stderr})` : "";
        throw new Error(`${e.message.split("\n")[0]}${suffix}`);
    }
}
