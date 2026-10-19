import { App, TFile, TFolder, normalizePath } from "obsidian";
import { ParseResult } from "./parser";
import { CleverParseSettings, DEFAULT_SETTINGS } from "./settings";

export type Properties = Record<string, unknown>;

/** The parts of a TFile the note builder needs (keeps it testable). */
export interface SourceInfo {
    name: string;
    basename: string;
    extension: string;
    path: string;
}

const CLEVERPARSE_TAGS = ["cleverparse", "parsed"];

export function targetNotePath(outputFolder: string, source: SourceInfo): string {
    const folder = outputFolder.trim() || DEFAULT_SETTINGS.defaultOutputFolder;
    return normalizePath(`${folder}/${source.basename}.md`);
}

function countWords(text: string): number {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** Properties CleverParse owns. Used both for new notes and when merging into existing ones. */
export function buildProperties(
    source: SourceInfo,
    result: ParseResult,
    settings: CleverParseSettings,
    version: string,
    now: Date = new Date()
): Properties {
    const title = (result.metadata.detectedTitle || source.basename).replace(/[\\/:*?"<>|]/g, "").trim() || source.basename;
    const flat = result.text.replace(/\s+/g, " ").trim();
    const summary = flat.length > 200 ? flat.substring(0, 200) + "..." : flat;
    const meta = result.metadata;

    const props: Properties = {
        title,
        aliases: [title],
        source_file: source.name,
        source_path: source.path,
        original_file_link: `[[${source.path}]]`,
        parsed_at: now.toISOString(),
        cleverparse_version: version,
        tags: [...CLEVERPARSE_TAGS],
        file_type: source.extension.toLowerCase(),
        summary,
        page_count: meta.pageCount,
        word_count: countWords(result.text),
        has_ocr: meta.usedOcr,
    };

    if (settings.enableSmartProperties) {
        if (settings.enableDetectedTitle && meta.detectedTitle) props.detected_title = meta.detectedTitle;
        if (settings.enableDocumentAuthor && meta.author) props.document_author = meta.author;
        if (settings.enableDocumentCreated && meta.created) props.document_created = meta.created;
        if (settings.enableDocumentModified && meta.modified) props.document_modified = meta.modified;
        if (settings.enableLanguage && meta.language) props.language = meta.language;
        if (settings.enableHasTables && meta.hasTables !== undefined) props.has_tables = meta.hasTables;
        if (settings.enableConfidenceScore && meta.confidence !== undefined) {
            props.confidence_score = Math.round(meta.confidence * 1000) / 1000;
        }
    }
    return props;
}

/** Renders properties as a YAML frontmatter block. JSON scalars and flow lists are valid YAML. */
export function renderFrontmatter(props: Properties): string {
    const lines = Object.entries(props).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
    return `---\n${lines.join("\n")}\n---\n`;
}

export function buildNoteBody(title: string, result: ParseResult, settings: CleverParseSettings): string {
    const content = settings.insertPageMarkers && result.pages.length > 0
        ? result.pages.map(p => `## Page ${p.number}\n\n${p.text}`.trim()).join("\n\n---\n\n")
        : result.text;
    return `# ${title}\n\n${content}\n`;
}

/** Updates CleverParse-owned keys in place; user properties and user tags are kept. */
export function mergeProperties(frontmatter: Properties, props: Properties): void {
    const existing = frontmatter.tags;
    const userTags = Array.isArray(existing) ? existing.map(String) : typeof existing === "string" ? [existing] : [];
    Object.assign(frontmatter, props);
    if (Array.isArray(props.tags)) {
        frontmatter.tags = Array.from(new Set([...userTags, ...props.tags.map(String)]));
    }
}

async function ensureFolder(app: App, folderPath: string): Promise<void> {
    if (!folderPath || app.vault.getAbstractFileByPath(folderPath) instanceof TFolder) return;
    await app.vault.createFolder(folderPath);
}

async function writeFile(app: App, path: string, data: string): Promise<TFile> {
    const existing = app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) {
        await app.vault.modify(existing, data);
        return existing;
    }
    return app.vault.create(path, data);
}

export async function createMarkdownNote(
    app: App,
    targetPath: string,
    sourceFile: TFile,
    result: ParseResult,
    settings: CleverParseSettings,
    version: string
): Promise<TFile> {
    const props = buildProperties(sourceFile, result, settings, version);
    const fullContent = renderFrontmatter(props) + "\n" + buildNoteBody(String(props.title), result, settings);

    await ensureFolder(app, targetPath.split("/").slice(0, -1).join("/"));

    if (settings.saveJsonSidecar) {
        await writeFile(app, targetPath.replace(/\.md$/, ".json"), JSON.stringify(result.json, null, 2));
    }

    const existing = app.vault.getAbstractFileByPath(targetPath);
    let targetFile: TFile;
    if (existing instanceof TFile && !settings.overwriteMode) {
        await app.fileManager.processFrontMatter(existing, (fm: Properties) => mergeProperties(fm, props));
        targetFile = existing;
    } else if (existing && !(existing instanceof TFile)) {
        throw new Error(`Cannot write note: "${targetPath}" is a folder.`);
    } else {
        targetFile = await writeFile(app, targetPath, fullContent);
    }

    if (settings.templaterTemplateName) {
        await runTemplater(app, settings.templaterTemplateName, targetFile);
    }
    return targetFile;
}

interface TemplaterPlugin {
    // Same call the plugin made before; not verified against a current Templater release.
    templater?: { overwriteTemplate?: (template: TFile, target: TFile) => Promise<void> };
}

async function runTemplater(app: App, templatePath: string, target: TFile): Promise<void> {
    const plugins = (app as unknown as { plugins?: { plugins?: Record<string, TemplaterPlugin> } }).plugins?.plugins;
    const templater = plugins?.["templater-obsidian"]?.templater;
    const path = normalizePath(templatePath.endsWith(".md") ? templatePath : `${templatePath}.md`);
    const template = app.vault.getAbstractFileByPath(path);
    if (!templater?.overwriteTemplate || !(template instanceof TFile)) {
        console.warn(`CleverParse: Templater or template "${path}" not found; skipped.`);
        return;
    }
    try {
        await templater.overwriteTemplate(template, target);
    } catch (e) {
        console.error("CleverParse: Templater failed:", e);
    }
}
