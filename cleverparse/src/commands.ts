import { App, Notice, TFile, TFolder } from "obsidian";
import { CleverParseSettings, DEFAULT_SETTINGS } from "./settings";
import { parseDocumentWithLiteParse } from "./parser";
import { createMarkdownNote, targetNotePath } from "./markdown";
import { getAbsolutePath, isSupportedFile } from "./utils";
import { ProgressModal } from "./modal";

export type ProgressCallback = (status: string, secondsAgo: number, pulse?: boolean) => void;

export interface IngestContext {
    settings: CleverParseSettings;
    /** Plugin version, written to cleverparse_version. */
    version: string;
    /** Absolute folder LiteParse runs in (OCR language data is cached there). */
    workDir?: string;
    onProgress?: ProgressCallback;
}

const CONCURRENCY = 4;

export async function ingestCurrentFile(app: App, ctx: IngestContext): Promise<void> {
    const file = app.workspace.getActiveFile();
    if (!file || !isSupportedFile(file)) {
        new Notice("CleverParse: open a PDF, Office document or image first.");
        return;
    }
    await processBatch(app, [file], ctx);
}

export async function ingestSpecificFile(app: App, file: TFile, ctx: IngestContext): Promise<void> {
    if (!isSupportedFile(file)) return;
    await processBatch(app, [file], ctx);
}

export async function ingestFolder(app: App, ctx: IngestContext): Promise<void> {
    const folderPath = ctx.settings.defaultInputFolder.trim() || DEFAULT_SETTINGS.defaultInputFolder;
    const folder = app.vault.getAbstractFileByPath(folderPath);
    if (!(folder instanceof TFolder)) {
        new Notice(`CleverParse: input folder "${folderPath}" not found. Set it in settings.`);
        return;
    }

    const files = folder.children.filter((f): f is TFile => f instanceof TFile && isSupportedFile(f));
    if (files.length === 0) {
        new Notice(`CleverParse: no supported files in "${folderPath}".`);
        return;
    }
    await processBatch(app, files, ctx);
}

async function processBatch(app: App, files: TFile[], ctx: IngestContext): Promise<void> {
    const { settings, version, workDir, onProgress } = ctx;
    let cancelled = false;
    const modal = new ProgressModal(app, files.length, () => { cancelled = true; });
    modal.open();

    const startTime = Date.now();
    const queue = [...files];
    let succeeded = 0;
    let failed = 0;

    const worker = async () => {
        while (queue.length > 0 && !cancelled) {
            const file = queue.shift() as TFile;
            try {
                modal.log(`Processing ${file.name}...`);
                const absolutePath = getAbsolutePath(app, file.path);
                const result = await parseDocumentWithLiteParse(absolutePath, settings, workDir);
                const targetPath = targetNotePath(settings.defaultOutputFolder, file);
                const note = await createMarkdownNote(app, targetPath, file, result, settings, version);
                succeeded++;
                modal.addSuccessItem(file.name, note.path);

                if (files.length === 1 && settings.openNoteAfterIngest && !cancelled) {
                    await app.workspace.getLeaf(true).openFile(note);
                }
            } catch (err) {
                failed++;
                const message = err instanceof Error ? err.message : String(err);
                console.error(`CleverParse: ${file.path}:`, err);
                modal.addErrorItem(file.name, message);
            }
        }
    };

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));

    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    onProgress?.(`${succeeded} of ${files.length} files`, elapsed, true);

    if (cancelled) {
        new Notice(`CleverParse cancelled: ${succeeded} parsed, ${failed} failed, ${files.length - succeeded - failed} skipped.`);
    } else if (failed > 0) {
        new Notice(`CleverParse finished with errors: ${succeeded} parsed, ${failed} failed. See the progress window for details.`, 8000);
    } else {
        new Notice(`CleverParse: ${succeeded} file${succeeded === 1 ? "" : "s"} parsed in ${elapsed}s.`);
    }
}
