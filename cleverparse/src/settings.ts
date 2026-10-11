import { App, PluginSettingTab, Setting, Notice, TFolder } from "obsidian";
import CleverParsePlugin from "./main";
import { parseDocumentWithLiteParse } from "./parser";
import { getAbsolutePath, detectLiteParsePath } from "./utils";
import { FolderSuggest } from "./suggester";

export interface CleverParseSettings {
    liteParsePath: string; // full path to 'lit' if not in PATH
    defaultInputFolder: string;
    defaultOutputFolder: string;
    enableOCR: boolean;
    ocrLanguage: string;
    insertPageMarkers: boolean;
    enableSmartProperties: boolean;
    overwriteMode: boolean;
    saveJsonSidecar: boolean;
    templaterTemplateName: string;
    openNoteAfterIngest: boolean;
    // smart properties toggles
    enableDetectedTitle: boolean;
    enableDocumentAuthor: boolean;
    enableDocumentCreated: boolean;
    enableDocumentModified: boolean;
    enableLanguage: boolean;
    enableHasTables: boolean;
    enableConfidenceScore: boolean;
}

export const DEFAULT_SETTINGS: CleverParseSettings = {
    liteParsePath: "lit", // assumes global install
    defaultInputFolder: "_inbox/docs",
    defaultOutputFolder: "_parsed/docs",
    enableOCR: true,
    ocrLanguage: "eng",
    insertPageMarkers: true,
    enableSmartProperties: true,
    overwriteMode: false,
    saveJsonSidecar: false,
    templaterTemplateName: "",
    openNoteAfterIngest: true,
    enableDetectedTitle: true,
    enableDocumentAuthor: true,
    enableDocumentCreated: true,
    enableDocumentModified: true,
    enableLanguage: true,
    enableHasTables: true,
    enableConfidenceScore: true,
};

export class CleverParseSettingTab extends PluginSettingTab {
    plugin: CleverParsePlugin;

    constructor(app: App, plugin: CleverParsePlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        containerEl.createEl("h2", { text: "General Settings" });

        new Setting(containerEl)
            .setName("Test LiteParse")
            .setDesc("Runs a dry-run parse on a selected file to verify your 'lit' installation.")
            .addButton(btn => btn
                .setButtonText("Run Test")
                .setClass("cleverparse-btn-spring")
                .onClick(async () => {
                    const activeFile = this.app.workspace.getActiveFile();
                    if (!activeFile) {
                        new Notice("Please open a file to test parsing.");
                        return;
                    }
                    new Notice("Running dry-run test...");
                    try {
                        const absPath = await getAbsolutePath(this.app, activeFile.path);
                        const result = await parseDocumentWithLiteParse(activeFile.path, this.plugin.settings);
                        new Notice(`✅ LiteParse success! Detected pages: ${result.metadata.pageCount}`);
                    } catch (e: any) {
                        new Notice(`❌ LiteParse test failed: ${e.message}`);
                        console.error(e);
                    }
                }));

        this.addFolderSetting("Default Input Folder", "Folder to scan for the 'Ingest folder' command.", "defaultInputFolder");
        this.addFolderSetting("Default Output Folder", "Folder to store parsed Markdown notes.", "defaultOutputFolder");

        new Setting(containerEl)
            .setName("Enable OCR")
            .setDesc("Extract text from images within documents.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.enableOCR)
                .onChange(async (value) => {
                    this.plugin.settings.enableOCR = value;
                    await this.plugin.saveSettings();
                    this.display(); // re-render to hide/show OCR language
                }));

        if (this.plugin.settings.enableOCR) {
            new Setting(containerEl)
                .setName("OCR Language")
                .setDesc("Language code for Tesseract (e.g. eng, fra).")
                .addText(text => text
                    .setPlaceholder("eng")
                    .setValue(this.plugin.settings.ocrLanguage)
                    .onChange(async (value) => {
                        this.plugin.settings.ocrLanguage = value;
                        await this.plugin.saveSettings();
                    }));
        }

        new Setting(containerEl)
            .setName("Insert Page Markers")
            .setDesc("Add markdown headers (## Page N) for each page.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.insertPageMarkers)
                .onChange(async (value) => {
                    this.plugin.settings.insertPageMarkers = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Save JSON Sidecar")
            .setDesc("Save the raw LiteParse JSON as a .json file next to the Markdown note.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.saveJsonSidecar)
                .onChange(async (value) => {
                    this.plugin.settings.saveJsonSidecar = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Open Note After Ingest")
            .setDesc("Automatically open the newly created note after a single-file ingestion.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.openNoteAfterIngest)
                .onChange(async (value) => {
                    this.plugin.settings.openNoteAfterIngest = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Templater Template Name")
            .setDesc("Optional: Run this Templater template on the newly created note. (Requires Templater plugin)")
            .addText(text => text
                .setPlaceholder("Templates/MyTemplate")
                .setValue(this.plugin.settings.templaterTemplateName)
                .onChange(async (value) => {
                    this.plugin.settings.templaterTemplateName = value;
                    await this.plugin.saveSettings();
                }));

        const basesDetails = containerEl.createEl("details", { cls: "cleverparse-settings-details" });
        basesDetails.createEl("summary", { text: "Bases & Smart Properties", cls: "cleverparse-settings-summary" });
        const basesContainer = basesDetails.createDiv({ cls: "cleverparse-settings-content" });
        
        new Setting(basesContainer)
            .setName("Overwrite Mode")
            .setDesc("If enabled, existing notes will be fully overwritten instead of safely merging properties.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.overwriteMode)
                .onChange(async (value) => {
                    this.plugin.settings.overwriteMode = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(basesContainer)
            .setName("Enable Smart Properties")
            .setDesc("Automatically extract and append intelligent properties.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.enableSmartProperties)
                .onChange(async (value) => {
                    this.plugin.settings.enableSmartProperties = value;
                    await this.plugin.saveSettings();
                    this.display();
                }));

        if (this.plugin.settings.enableSmartProperties) {
            new Setting(basesContainer)
                .setName("Detected Title")
                .setDesc("Extract document title if available.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableDetectedTitle)
                    .onChange(async (v) => {
                        this.plugin.settings.enableDetectedTitle = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Document Author")
                .setDesc("Metadata: Author of the source file.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableDocumentAuthor)
                    .onChange(async (v) => {
                        this.plugin.settings.enableDocumentAuthor = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Document Created Date")
                .setDesc("Metadata: Creation timestamp from file.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableDocumentCreated)
                    .onChange(async (v) => {
                        this.plugin.settings.enableDocumentCreated = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Document Modified Date")
                .setDesc("Metadata: Last modified timestamp.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableDocumentModified)
                    .onChange(async (v) => {
                        this.plugin.settings.enableDocumentModified = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Language")
                .setDesc("Detected primary language of the document.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableLanguage)
                    .onChange(async (v) => {
                        this.plugin.settings.enableLanguage = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Has Tables")
                .setDesc("Inject a boolean if tables were detected.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableHasTables)
                    .onChange(async (v) => {
                        this.plugin.settings.enableHasTables = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Confidence Score")
                .setDesc("LiteParse extraction confidence (0.0 to 1.0).")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableConfidenceScore)
                    .onChange(async (v) => {
                        this.plugin.settings.enableConfidenceScore = v;
                        await this.plugin.saveSettings();
                    }));
        }

    }

    private addFolderSetting(name: string, desc: string, settingKey: keyof CleverParseSettings) {
        new Setting(this.containerEl)
            .setName(name)
            .setDesc(desc)
            .addText(text => {
                text.setPlaceholder("_inbox/docs")
                    .setValue(this.plugin.settings[settingKey] as string)
                    .onChange(async (value) => {
                        (this.plugin.settings as any)[settingKey] = value;
                        await this.plugin.saveSettings();
                    });
                
                new FolderSuggest(this.app, text.inputEl);
            });
    }
}


