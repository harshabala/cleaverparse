import { App, Notice, TFile, TFolder, normalizePath } from "obsidian";
import { checkFileSize, CleverParseSettings, DEFAULT_INPUT_FOLDER, DEFAULT_OUTPUT_FOLDER, formatStatus, sanitizeVaultFolder } from "./core";
import { parseDocumentWithLiteParse, ParseAbortedError } from "./parser";
import { createMarkdownNote } from "./markdown";
import { getAbsolutePath, isSupportedFile } from "./utils";
import { ProgressModal } from "./modal";
import { debug, logError } from "./log";

export type ProgressCallback = (statusText: string, pulse?: boolean) => void;

export interface IngestContext {
    app: App;
    settings: CleverParseSettings;
    onProgress?: ProgressCallback;
    /** Lets the plugin abort in-flight work on unload. */
    registerAbort?: (controller: AbortController) => () => void;
}

const CONCURRENCY = 4;

export async function ingestCurrentFile(ctx: IngestContext): Promise<void> {
    const file = ctx.app.workspace.getActiveFile();
    if (!file || !isSupportedFile(file)) {
        new Notice("Open a supported file first: a PDF, Office document or image.");
        return;
    }
    await processBatch(ctx, [file]);
}

export async function ingestSpecificFile(ctx: IngestContext, file: TFile): Promise<void> {
    if (!isSupportedFile(file)) return;
    await processBatch(ctx, [file]);
}

export async function ingestFolder(ctx: IngestContext): Promise<void> {
    const folderPath = sanitizeVaultFolder(ctx.settings.defaultInputFolder, DEFAULT_INPUT_FOLDER);
    const folder = folderPath === null ? null : ctx.app.vault.getAbstractFileByPath(normalizePath(folderPath));
    if (!(folder instanceof TFolder)) {
        new Notice("Default input folder not found. Set it in the CleverParse settings.");
        return;
    }
    const files = folder.children.filter((f): f is TFile => f instanceof TFile && isSupportedFile(f));
    if (files.length === 0) {
        new Notice("No supported files found in the input folder.");
        return;
    }
    await processBatch(ctx, files);
}

async function getFileSize(app: App, path: string): Promise<number> {
    const stat = await app.vault.adapter.stat(path);
    return stat?.size ?? 0;
}

async function processBatch(ctx: IngestContext, files: TFile[]): Promise<void> {
    const { app, settings } = ctx;
    const outputFolder = sanitizeVaultFolder(settings.defaultOutputFolder, DEFAULT_OUTPUT_FOLDER);
    if (outputFolder === null) {
        new Notice("The output folder must be a vault-relative path without '..'. Fix it in the CleverParse settings.");
        return;
    }

    const controller = new AbortController();
    const unregister = ctx.registerAbort?.(controller);
    const modal = new ProgressModal(app, files.length, () => controller.abort(), settings);
    modal.open();

    const startTime = Date.now();
    const queue = [...files];
    let succeeded = 0;

    const worker = async () => {
        while (queue.length > 0 && !controller.signal.aborted) {
            const file = queue.shift();
            if (!file) break;
            try {
                modal.log(`Processing: ${file.name}...`);

                const size = await getFileSize(app, file.path);
                const check = checkFileSize(size, settings.maxFileSizeMb);
                if (!check.ok) throw new Error(check.reason);

                const parseResult = await parseDocumentWithLiteParse(getAbsolutePath(app, file.path), settings, controller.signal);
                const targetPath = normalizePath(`${outputFolder}/${file.basename}.md`);
                const targetFile = await createMarkdownNote(app, targetPath, file, parseResult, settings);

                succeeded++;
                modal.addSuccessItem(file.name, targetPath);

                if (files.length === 1 && settings.openNoteAfterIngest && targetFile instanceof TFile) {
                    await app.workspace.getLeaf(true).openFile(targetFile);
                }
            } catch (err) {
                if (err instanceof ParseAbortedError) {
                    modal.markSkipped(file.name);
                    continue;
                }
                logError(`Failed to ingest a ${file.extension} file`, err);
                modal.addErrorItem(file.name, err instanceof Error ? err.message : String(err));
            }
        }
    };

    try {
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));
    } finally {
        unregister?.();
        modal.finish(controller.signal.aborted);
    }

    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    ctx.onProgress?.(formatStatus(succeeded, elapsed), true);
    debug(settings, `batch done: ${succeeded}/${files.length} ok in ${elapsed}s`);

    if (controller.signal.aborted) {
        new Notice("CleverParse operation cancelled.");
    } else if (succeeded === files.length) {
        new Notice(`CleverParse finished: ${succeeded} file${succeeded === 1 ? "" : "s"} in ${elapsed}s`);
    } else {
        new Notice(`CleverParse finished: ${succeeded} of ${files.length} succeeded. See the progress window for errors.`);
    }
}
