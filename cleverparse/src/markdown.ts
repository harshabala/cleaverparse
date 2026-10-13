import { App, TFile, normalizePath } from "obsidian";
import { buildNoteContent, buildPageContent, CleverParseSettings, countWords, ParseResult, summarize, PLUGIN_VERSION } from "./core";
import { logError } from "./log";

interface TemplaterApi {
    templater?: { overwrite_file_commands?: (file: TFile) => Promise<void>; overwriteTemplate?: (template: TFile, target: TFile) => Promise<void> };
}

/** Creates every missing parent folder of `filePath`. */
async function ensureParentFolder(app: App, filePath: string): Promise<void> {
    const parts = normalizePath(filePath).split("/").slice(0, -1);
    let current = "";
    for (const part of parts) {
        current = current ? `${current}/${part}` : part;
        if (!app.vault.getAbstractFileByPath(current)) {
            try {
                await app.vault.createFolder(current);
            } catch (e) {
                // A concurrent worker may have created it in the meantime.
                if (!app.vault.getAbstractFileByPath(current)) throw e;
            }
        }
    }
}

async function writeText(app: App, path: string, data: string): Promise<TFile> {
    const existing = app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
        await app.vault.modify(existing, data);
        return existing;
    }
    if (existing) throw new Error(`A folder already exists at ${path}.`);
    await ensureParentFolder(app, path);
    return app.vault.create(path, data);
}

export async function createMarkdownNote(
    app: App,
    targetPath: string,
    sourceFile: TFile,
    parseResult: ParseResult,
    settings: CleverParseSettings,
): Promise<TFile | null> {
    const body = buildPageContent(parseResult.pages, parseResult.text, settings.insertPageMarkers);
    if (body.trim() === "") {
        throw new Error(settings.enableOCR
            ? "No text could be extracted from this file."
            : "No text could be extracted. If this is a scanned document, enable OCR in CleverParse settings.");
    }

    const existing = app.vault.getAbstractFileByPath(targetPath);
    const { content, fields } = buildNoteContent(sourceFile, parseResult, body, settings);

    // Write the note first so a failure never leaves an orphaned sidecar behind.
    let targetFile: TFile;
    if (existing instanceof TFile && !settings.overwriteMode) {
        targetFile = existing;
        await app.fileManager.processFrontMatter(targetFile, (fm: Record<string, unknown>) => {
            fm.title = fields.title;
            fm.aliases = [fields.title];
            fm.source_file = sourceFile.name;
            fm.source_path = sourceFile.path;
            fm.original_file_link = `[[${sourceFile.path}]]`;
            fm.parsed_at = fields.parsedAt;
            fm.cleverparse_version = PLUGIN_VERSION;
            fm.tags = Array.from(new Set([...(Array.isArray(fm.tags) ? fm.tags as string[] : []), "cleverparse", "parsed"]));
            fm.file_type = sourceFile.extension;
            fm.summary = summarize(body);
            fm.page_count = parseResult.metadata.pageCount;
            fm.word_count = countWords(body);
            fm.has_ocr = settings.enableOCR;

            if (settings.enableSmartProperties) {
                const m = parseResult.metadata;
                if (settings.enableDetectedTitle && m.detectedTitle) fm.detected_title = m.detectedTitle;
                if (settings.enableDocumentAuthor && m.author) fm.document_author = m.author;
                if (settings.enableDocumentCreated && m.created) fm.document_created = m.created;
                if (settings.enableDocumentModified && m.modified) fm.document_modified = m.modified;
                if (settings.enableLanguage && m.language) fm.language = m.language;
                if (settings.enableHasTables) fm.has_tables = m.hasTables;
                if (settings.enableConfidenceScore) fm.confidence_score = m.confidence;
            }
        });
    } else {
        targetFile = await writeText(app, targetPath, content);
    }

    if (settings.saveJsonSidecar && parseResult.json) {
        await writeText(app, targetPath.replace(/\.md$/, ".json"), JSON.stringify(parseResult.json, null, 2));
    }

    await runTemplater(app, settings.templaterTemplateName, targetFile);
    return targetFile;
}

async function runTemplater(app: App, templatePath: string, targetFile: TFile): Promise<void> {
    if (!templatePath) return;
    const plugins = (app as unknown as { plugins?: { plugins?: Record<string, TemplaterApi> } }).plugins?.plugins;
    const templater = plugins?.["templater-obsidian"]?.templater;
    const template = app.vault.getAbstractFileByPath(normalizePath(templatePath));
    if (!templater?.overwriteTemplate || !(template instanceof TFile)) return;
    try {
        await templater.overwriteTemplate(template, targetFile);
    } catch (e) {
        // The note itself was written successfully; a template failure is not fatal.
        logError("Templater failed", e);
    }
}
