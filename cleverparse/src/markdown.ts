import { App, TFile, normalizePath } from "obsidian";
import { ParseResult } from "./parser";
import { CleverParseSettings } from "./settings";
import { yamlEscape } from "./utils";

export async function createMarkdownNote(
    app: App,
    targetPath: string,
    sourceFile: TFile,
    parseResult: ParseResult,
    settings: CleverParseSettings
): Promise<TFile | null> {
    let content = parseResult.text;

    if (settings.insertPageMarkers && parseResult.json?.pages) {
        let pageContent = "";
        parseResult.json.pages.forEach((page: any, i: number) => {
            pageContent += `\n\n## Page ${i + 1}\n\n${page.text || ""}\n`;
        });
        content = pageContent.trim();
    }

    const summary = content.substring(0, 200).replace(/\n/g, " ") + (content.length > 200 ? "..." : "");
    const cleanedTitle = (parseResult.metadata.detectedTitle || sourceFile.basename).replace(/[\\/:*?"<>|]/g, "");

    const frontmatterTemplate = `---
title: ${yamlEscape(cleanedTitle)}
aliases: [${yamlEscape(cleanedTitle)}]
source_file: ${yamlEscape(sourceFile.name)}
source_path: ${yamlEscape(sourceFile.path)}
original_file_link: "[[${sourceFile.path}]]"
parsed_at: "${new Date().toISOString()}"
cleverparse_version: "1.0.0"
tags: ["cleverparse", "parsed"]
file_type: "${sourceFile.extension}"
summary: ${yamlEscape(summary)}
page_count: ${parseResult.metadata.pageCount}
word_count: ${content.trim().split(/\s+/).length}
has_ocr: ${settings.enableOCR}
`;

    let fullContent = frontmatterTemplate + "---\n\n# " + cleanedTitle + "\n\n" + content;

    // Save JSON sidecar if enabled
    if (settings.saveJsonSidecar && parseResult.json) {
        const jsonPath = targetPath.replace(/\.md$/, ".json");
        const existingJson = app.vault.getAbstractFileByPath(jsonPath);
        if (existingJson) await app.vault.modify(existingJson as TFile, JSON.stringify(parseResult.json, null, 2));
        else await app.vault.create(jsonPath, JSON.stringify(parseResult.json, null, 2));
    }

    let targetFile = app.vault.getAbstractFileByPath(targetPath);

    if (!targetFile) {
        targetFile = await app.vault.create(targetPath, fullContent);
    } else if (targetFile instanceof TFile) {
        if (settings.overwriteMode) {
            await app.vault.modify(targetFile, fullContent);
        } else {
            await app.fileManager.processFrontMatter(targetFile, (fm: any) => {
                fm.title = cleanedTitle;
                fm.aliases = [cleanedTitle];
                fm.source_file = sourceFile.name;
                fm.source_path = sourceFile.path;
                fm.original_file_link = `[[${sourceFile.path}]]`;
                fm.parsed_at = new Date().toISOString();
                fm.cleverparse_version = "1.0.0";
                fm.tags = Array.from(new Set([...(fm.tags || []), "cleverparse", "parsed"]));
                fm.file_type = sourceFile.extension;
                fm.summary = summary;
                fm.page_count = parseResult.metadata.pageCount;
                fm.word_count = content.trim().split(/\s+/).length;
                fm.has_ocr = settings.enableOCR;

                if (settings.enableSmartProperties) {
                    if (settings.enableDetectedTitle && parseResult.metadata.detectedTitle) fm.detected_title = parseResult.metadata.detectedTitle;
                    if (settings.enableDocumentAuthor && parseResult.metadata.author) fm.document_author = parseResult.metadata.author;
                    if (settings.enableDocumentCreated && parseResult.metadata.created) fm.document_created = parseResult.metadata.created;
                    if (settings.enableDocumentModified && parseResult.metadata.modified) fm.document_modified = parseResult.metadata.modified;
                    if (settings.enableLanguage && parseResult.metadata.language) fm.language = parseResult.metadata.language;
                    if (settings.enableHasTables) fm.has_tables = parseResult.metadata.hasTables;
                    if (settings.enableConfidenceScore) fm.confidence_score = parseResult.metadata.confidence;
                }
            });
        }
    }

    if (targetFile instanceof TFile) {
        // Trigger cache refresh
        app.metadataCache.trigger("changed", targetFile);
        app.metadataCache.trigger("resolve", targetFile);

        // Run Templater if configured and plugin exists
        if (settings.templaterTemplateName) {
            const templater = (app as any).plugins.plugins["templater-obsidian"];
            if (templater) {
                const template = app.vault.getAbstractFileByPath(settings.templaterTemplateName);
                if (template instanceof TFile) {
                    try {
                        await templater.templater.overwriteTemplate(template, targetFile);
                    } catch (e) {
                        console.error("Templater failed:", e);
                    }
                }
            }
        }

        return targetFile;
    }
    return null;
}


