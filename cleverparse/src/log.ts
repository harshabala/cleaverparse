import type { CleverParseSettings } from "./core";

/** Debug-only console logging. Never logs document content or vault paths. */
export function debug(settings: Pick<CleverParseSettings, "debugLogging">, message: string): void {
    if (settings.debugLogging) console.debug(`[CleverParse] ${message}`);
}

export function logError(context: string, err: unknown): void {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[CleverParse] ${context}: ${message}`);
}
