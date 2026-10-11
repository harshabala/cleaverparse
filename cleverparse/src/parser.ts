import { exec } from "child_process";
import { CleverParseSettings } from "./settings";
import { detectLiteParsePath } from "./utils";

export interface ParseResult {
    text: string;
    json?: any;
    metadata: {
        pageCount: number;
        detectedTitle?: string;
        author?: string;
        created?: string;
        modified?: string;
        language?: string;
        hasTables?: boolean;
        confidence?: number;
    };
}

/**
 * Runs the LiteParse CLI with a 60s timeout and optional retry.
 */
async function runCommand(cmd: string, timeout = 60000): Promise<string> {
    return new Promise((resolve, reject) => {
        const child = exec(cmd, { maxBuffer: 50 * 1024 * 1024 }, (error, stdout, stderr) => {
            if (error) {
                reject(error);
                return;
            }
            resolve(stdout);
        });

        const timer = setTimeout(() => {
            child.kill();
            reject(new Error("LiteParse process timed out after 60s."));
        }, timeout);

        child.on("exit", () => clearTimeout(timer));
    });
}

export async function parseDocumentWithLiteParse(filePath: string, settings: CleverParseSettings, retry = true): Promise<ParseResult> {
    const verifiedPath = await detectLiteParsePath(settings.liteParsePath);

    const cmd = [
        verifiedPath,
        "parse",
        `"${filePath}"`,
        settings.enableOCR ? "--ocr" : "",
        `--ocr-language ${settings.ocrLanguage}`,
        "--format json",
    ].filter(Boolean).join(" ");

    try {
        const stdout = await runCommand(cmd);
        const result = JSON.parse(stdout);

        return {
            text: result.text || "",
            json: result,
            metadata: {
                pageCount: result.pages?.length || 0,
                detectedTitle: result.metadata?.title,
                author: result.metadata?.author,
                created: result.metadata?.created,
                modified: result.metadata?.modified,
                language: result.metadata?.language,
                hasTables: result.hasTables || false,
                confidence: result.averageConfidence || 1,
            },
        };
    } catch (err: any) {
        if (err.message?.includes("ENOENT") || err.code === 127) {
            throw new Error(`LiteParse 'lit' binary not found. Please ensure it's installed globally or provide the absolute path in settings.\nAttempted: ${verifiedPath}`);
        }

        if (retry) {
            console.warn(`LiteParse failed, retrying once: ${err}`);
            return parseDocumentWithLiteParse(filePath, settings, false);
        }
        throw err;
    }
}


