import { App, PluginSettingTab, Setting, Notice } from "obsidian";
import { DEFAULT_SETTINGS } from "./settings";
import CleverParsePlugin from "./main";
import { parseDocumentWithLiteParse } from "./parser";
import { getAbsolutePath, getLiteParseVersion, isSupportedFile } from "./utils";
import { FolderSuggest } from "./suggester";

export class CleverParseSettingTab extends PluginSettingTab {
    plugin: CleverParsePlugin;

    constructor(app: App, plugin: CleverParsePlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        new Setting(containerEl)
            .setName("LiteParse path")
            .setDesc("Leave as \"lit\" to search PATH and the usual install folders, or enter the full path to the lit binary.")
            .addText(text => text
                .setPlaceholder("lit")
                .setValue(this.plugin.settings.liteParsePath)
                .onChange(async (value) => {
                    this.plugin.settings.liteParsePath = value.trim() || "lit";
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Check LiteParse")
            .setDesc("Finds lit and shows its version. If a supported file is open, also parses it (nothing is written).")
            .addButton(btn => btn
                .setButtonText("Check")
                .setClass("cleverparse-btn-spring")
                .onClick(() => this.checkLiteParse()));

        this.addFolderSetting("Default input folder", "Folder to scan for the 'Ingest folder' command.", "defaultInputFolder");
        this.addFolderSetting("Default output folder", "Folder to store parsed Markdown notes.", "defaultOutputFolder");

        new Setting(containerEl)
            .setName("OCR")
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
                .setName("OCR language")
                .setDesc("Tesseract language code, e.g. eng or fra. Use + for several: eng+fra.")
                .addText(text => text
                    .setPlaceholder("eng")
                    .setValue(this.plugin.settings.ocrLanguage)
                    .onChange(async (value) => {
                        this.plugin.settings.ocrLanguage = value;
                        await this.plugin.saveSettings();
                    }));
        }

        new Setting(containerEl)
            .setName("Page markers")
            .setDesc("Add markdown headers (## Page N) for each page.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.insertPageMarkers)
                .onChange(async (value) => {
                    this.plugin.settings.insertPageMarkers = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Save JSON sidecar")
            .setDesc("Save the raw LiteParse JSON as a .json file next to the Markdown note.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.saveJsonSidecar)
                .onChange(async (value) => {
                    this.plugin.settings.saveJsonSidecar = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Open note after ingest")
            .setDesc("Automatically open the newly created note after a single-file ingestion.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.openNoteAfterIngest)
                .onChange(async (value) => {
                    this.plugin.settings.openNoteAfterIngest = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName("Templater template")
            .setDesc("Optional. Path of a template to run on each new note, e.g. Templates/Parsed. Requires the Templater plugin.")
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
            .setName("Overwrite mode")
            .setDesc("Off: re-parsing updates only CleverParse properties and keeps your edits. On: the whole note is replaced.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.overwriteMode)
                .onChange(async (value) => {
                    this.plugin.settings.overwriteMode = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(basesContainer)
            .setName("Smart properties")
            .setDesc("Add the optional properties below when LiteParse provides them.")
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.enableSmartProperties)
                .onChange(async (value) => {
                    this.plugin.settings.enableSmartProperties = value;
                    await this.plugin.saveSettings();
                    this.display();
                }));

        if (this.plugin.settings.enableSmartProperties) {
            new Setting(basesContainer)
                .setName("Detected title")
                .setDesc("Title from document metadata. LiteParse 1.5 does not report it yet.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableDetectedTitle)
                    .onChange(async (v) => {
                        this.plugin.settings.enableDetectedTitle = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Document author")
                .setDesc("Author from document metadata. LiteParse 1.5 does not report it yet.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableDocumentAuthor)
                    .onChange(async (v) => {
                        this.plugin.settings.enableDocumentAuthor = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Document created date")
                .setDesc("Creation date from document metadata. LiteParse 1.5 does not report it yet.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableDocumentCreated)
                    .onChange(async (v) => {
                        this.plugin.settings.enableDocumentCreated = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Document modified date")
                .setDesc("Modified date from document metadata. LiteParse 1.5 does not report it yet.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableDocumentModified)
                    .onChange(async (v) => {
                        this.plugin.settings.enableDocumentModified = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Language")
                .setDesc("Primary language. LiteParse 1.5 does not report it yet.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableLanguage)
                    .onChange(async (v) => {
                        this.plugin.settings.enableLanguage = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Has tables")
                .setDesc("Whether tables were detected. LiteParse 1.5 does not report it yet.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableHasTables)
                    .onChange(async (v) => {
                        this.plugin.settings.enableHasTables = v;
                        await this.plugin.saveSettings();
                    }));

            new Setting(basesContainer)
                .setName("Confidence score")
                .setDesc("Average LiteParse text confidence, 0 to 1.")
                .addToggle(toggle => toggle
                    .setValue(this.plugin.settings.enableConfidenceScore)
                    .onChange(async (v) => {
                        this.plugin.settings.enableConfidenceScore = v;
                        await this.plugin.saveSettings();
                    }));
        }

    }

    private async checkLiteParse(): Promise<void> {
        const found = await getLiteParseVersion(this.plugin.settings.liteParsePath);
        if (!found) {
            new Notice("❌ LiteParse not found. Install it with \"npm i -g @llamaindex/liteparse\" or set the full path above.", 8000);
            return;
        }
        const file = this.app.workspace.getActiveFile();
        if (!file || !isSupportedFile(file)) {
            new Notice(`✅ Found LiteParse ${found.version} at ${found.binary}. Open a PDF to test a parse.`, 6000);
            return;
        }
        new Notice(`Found LiteParse ${found.version}. Test-parsing ${file.name}...`);
        try {
            const result = await parseDocumentWithLiteParse(getAbsolutePath(this.app, file.path), this.plugin.settings, this.plugin.liteParseWorkDir());
            new Notice(`✅ Parsed ${file.name}: ${result.metadata.pageCount} page(s), ${result.text.length} characters.`, 6000);
        } catch (e) {
            new Notice(`❌ Test parse failed: ${e instanceof Error ? e.message : String(e)}`, 8000);
        }
    }

    private addFolderSetting(name: string, desc: string, settingKey: "defaultInputFolder" | "defaultOutputFolder") {
        new Setting(this.containerEl)
            .setName(name)
            .setDesc(desc)
            .addText(text => {
                text.setPlaceholder(DEFAULT_SETTINGS[settingKey])
                    .setValue(this.plugin.settings[settingKey])
                    .onChange(async (value) => {
                        this.plugin.settings[settingKey] = value.trim();
                        await this.plugin.saveSettings();
                    });
                
                new FolderSuggest(this.app, text.inputEl);
            });
    }
}


