import { App, normalizePath, TFile } from "obsidian";
import { exec } from "child_process";
import { promisify } from "util";

const execPromise = promisify(exec);

/**
 * Checks if a file extension is supported by CleverParse.
 */
export function isSupportedFile(file: TFile | string): boolean {
    const ext = (typeof file === "string" ? file.split(".").pop() : file.extension)?.toLowerCase() || "";
    return ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "jpg", "jpeg", "png", "tiff"].includes(ext);
}

/**
 * Resolves an absolute path on the filesystem from an Obsidian vault path.
 */
export async function getAbsolutePath(app: App, relativePath: string): Promise<string> {
    const adapter = app.vault.adapter;
    if (typeof (adapter as any).getBasePath === "function") {
        return normalizePath((adapter as any).getBasePath() + "/" + relativePath);
    }
    return relativePath;
}

/**
 * Attempts to automatically find the 'lit' binary on macOS if the default fails.
 */
export async function detectLiteParsePath(configuredPath: string): Promise<string> {
    const commonPaths = ["/usr/local/bin/lit", "/opt/homebrew/bin/lit", "/usr/bin/lit"];
    
    // First check the configured path
    if (configuredPath !== "lit") {
        try {
            await execPromise(`${configuredPath} --version`);
            return configuredPath;
        } catch { /* proceed */ }
    }

    // Try default 'lit'
    try {
        await execPromise(`lit --version`);
        return "lit";
    } catch {
        // Fallback to common macOS binary locations if 'lit' failed
        for (const p of commonPaths) {
            try {
                await execPromise(`${p} --version`);
                return p;
            } catch { continue; }
        }
    }
    return configuredPath; 
}

/**
 * Escapes strings for safe inclusion in YAML frontmatter.
 */
export function yamlEscape(str: string): string {
    if (!str) return '""';
    return `"${str.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ")}"`;
}

