import { App, Notice, TFile, TFolder, normalizePath } from "obsidian";
import { CleverParseSettings } from "./settings";
import { parseDocumentWithLiteParse } from "./parser";
import { createMarkdownNote } from "./markdown";
import { getAbsolutePath, isSupportedFile } from "./utils";
import { ProgressModal } from "./modal";

let isCancelled = false;

export async function ingestCurrentFile(app: App, settings: CleverParseSettings, checking: boolean, onProgress?: (status: string, secondsAgo: number, pulse?: boolean) => void): Promise<boolean> {
    const file = app.workspace.getActiveFile();
    if (!file || !isSupportedFile(file)) return false;
    if (checking) return true;

    await processBatch(app, [file], settings, onProgress);
    return true;
}

export async function ingestSpecificFile(app: App, file: TFile, settings: CleverParseSettings, onProgress?: (status: string, secondsAgo: number, pulse?: boolean) => void) {
    if (!isSupportedFile(file)) return;
    await processBatch(app, [file], settings, onProgress);
}

export async function ingestFolder(app: App, settings: CleverParseSettings, checking: boolean, onProgress?: (status: string, secondsAgo: number, pulse?: boolean) => void): Promise<boolean> {
    const folderPath = settings.defaultInputFolder || "_inbox/docs";
    const folder = app.vault.getAbstractFileByPath(folderPath);
    if (!(folder instanceof TFolder)) {
        new Notice("❌ Default input folder not found. Please set it in settings.");
        return false;
    }
    if (checking) return true;

    const files = folder.children.filter(f => f instanceof TFile && isSupportedFile(f)) as TFile[];
    if (files.length === 0) {
        new Notice("No supported files found in folder.");
        return true;
    }

    await processBatch(app, files, settings, onProgress);
    return true;
}

async function processBatch(app: App, files: TFile[], settings: CleverParseSettings, onProgress?: (status: string, secondsAgo: number, pulse?: boolean) => void) {
    isCancelled = false;
    const modal = new ProgressModal(app, files.length, () => {
        isCancelled = true;
    });
    modal.open();

    const startTime = Date.now();
    const concurrencyLimit = 4;
    const queue = [...files];
    const activePromises: Promise<void>[] = [];

    const worker = async () => {
        while (queue.length > 0 && !isCancelled) {
            const file = queue.shift()!;
            try {
                modal.log(`Processing: ${file.name}...`);

                const absoluteInputPath = await getAbsolutePath(app, file.path);
                const parseResult = await parseDocumentWithLiteParse(absoluteInputPath, settings);

                const outputFolder = settings.defaultOutputFolder || "_parsed/docs";
                const targetFileName = file.basename + ".md";
                const targetPath = normalizePath(outputFolder + "/" + targetFileName);

                const targetFile = await createMarkdownNote(app, targetPath, file, parseResult, settings);

                modal.addSuccessItem(file.name, targetPath);

                // Auto-open if it was a single file ingest (ribbon/command)
                if (files.length === 1 && settings.openNoteAfterIngest && targetFile instanceof TFile) {
                    await app.workspace.getLeaf(true).openFile(targetFile);
                }
                
            } catch (err: any) {
                console.error(err);
                modal.addErrorItem(file.name, err.message || err.toString());
            }
        }
    };

    // Start workers
    for (let i = 0; i < Math.min(concurrencyLimit, files.length); i++) {
        activePromises.push(worker());
    }

    await Promise.all(activePromises);

    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    if (onProgress) {
        onProgress(`${files.length} files`, elapsed, true);
    }
    
    if (isCancelled) {
        new Notice("CleverParse operation cancelled.");
    } else {
        new Notice(`✅ CleverParse finished: ${files.length} files in ${elapsed}s`);
    }
}


