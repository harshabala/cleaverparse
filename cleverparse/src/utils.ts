import { App, FileSystemAdapter, TFile } from "obsidian";
import { execFile } from "child_process";
import { promisify } from "util";

const execFilePromise = promisify(execFile);

async function runsOk(binary: string): Promise<boolean> {
    try {
        await execFilePromise(binary, ["--version"], { timeout: 10_000 });
        return true;
    } catch {
        return false;
    }
}

/**
 * Checks if a file extension is supported by CleverParse.
 */
export function isSupportedFile(file: TFile | string): boolean {
    const ext = (typeof file === "string" ? file.split(".").pop() : file.extension)?.toLowerCase() || "";
    return ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "jpg", "jpeg", "png", "tiff"].includes(ext);
}

/**
 * Absolute filesystem path for a vault path. Desktop only: LiteParse needs a real file.
 * (normalizePath must not be used here: it strips the leading "/".)
 */
export function getAbsolutePath(app: App, vaultPath: string): string {
    const adapter = app.vault.adapter;
    if (!(adapter instanceof FileSystemAdapter)) {
        throw new Error("CleverParse needs the desktop app: files must be on the local filesystem.");
    }
    return adapter.getFullPath(vaultPath);
}

/**
 * Finds a working `lit` binary: the configured path first, then `lit` on PATH,
 * then common install locations (Obsidian on macOS does not inherit the shell PATH).
 */
const detected = new Map<string, string>();

export async function detectLiteParsePath(configuredPath: string): Promise<string> {
    const configured = configuredPath.trim() || "lit";
    const cached = detected.get(configured);
    if (cached) return cached;
    const candidates = [configured, "lit", "/opt/homebrew/bin/lit", "/usr/local/bin/lit", "/usr/bin/lit"];
    for (const candidate of Array.from(new Set(candidates))) {
        if (await runsOk(candidate)) {
            detected.set(configured, candidate);
            return candidate;
        }
    }
    return configured;
}

/** Forget a detected binary (e.g. after it was not found when running). */
export function forgetLiteParsePath(): void {
    detected.clear();
}

/** Returns the working lit binary and its version, or null when none is found. */
export async function getLiteParseVersion(configuredPath: string): Promise<{ binary: string; version: string } | null> {
    const binary = await detectLiteParsePath(configuredPath);
    try {
        const { stdout } = await execFilePromise(binary, ["--version"], { timeout: 10_000 });
        return { binary, version: String(stdout).trim() };
    } catch {
        return null;
    }
}
