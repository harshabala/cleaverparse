import { App, FileSystemAdapter, TFile } from "obsidian";
import { execFile } from "child_process";
import { promisify } from "util";
import { isSupportedPath } from "./core";

const execFileAsync = promisify(execFile);

export { yamlEscape } from "./core";

/** Checks whether a vault file has an extension CleverParse can ingest. */
export function isSupportedFile(file: TFile): boolean {
    return isSupportedPath(file.path);
}

/** Resolves the absolute filesystem path of a vault file (desktop only). */
export function getAbsolutePath(app: App, relativePath: string): string {
    const adapter = app.vault.adapter;
    if (!(adapter instanceof FileSystemAdapter)) {
        throw new Error("CleverParse needs a local file-system vault (desktop).");
    }
    return adapter.getFullPath(relativePath);
}

async function works(bin: string): Promise<boolean> {
    try {
        await execFileAsync(bin, ["--version"], { timeout: 10000, windowsHide: true });
        return true;
    } catch {
        return false;
    }
}

/** Returns the working `lit` executable: the configured path, `lit` on PATH, or a common install location. */
const resolvedCache = new Map<string, string>();

export async function detectLiteParsePath(configuredPath: string): Promise<string> {
    const cached = resolvedCache.get(configuredPath);
    if (cached) return cached;
    const candidates = [configuredPath, "lit", "/usr/local/bin/lit", "/opt/homebrew/bin/lit", "/usr/bin/lit"];
    for (const bin of new Set(candidates)) {
        if (bin && await works(bin)) {
            resolvedCache.set(configuredPath, bin);
            return bin;
        }
    }
    return configuredPath;
}

/** Returns the `lit --version` output, or null if it cannot be run. */
export async function getLiteParseVersion(configuredPath: string): Promise<string | null> {
    const bin = await detectLiteParsePath(configuredPath);
    try {
        const { stdout } = await execFileAsync(bin, ["--version"], { timeout: 10000, windowsHide: true });
        return String(stdout).trim().split("\n")[0] || null;
    } catch {
        return null;
    }
}
