import { App, PluginSettingTab, Setting } from "obsidian";
import type CleverParsePlugin from "./main";
import { CleverParseSettings, DEFAULT_SETTINGS, isValidOcrLanguage, sanitizeVaultFolder } from "./core";
import { FolderSuggest } from "./suggester";

export { DEFAULT_SETTINGS } from "./core";
export type { CleverParseSettings } from "./core";

type BooleanKey = {
    [K in keyof CleverParseSettings]: CleverParseSettings[K] extends boolean ? K : never;
}[keyof CleverParseSettings];

type StringKey = {
    [K in keyof CleverParseSettings]: CleverParseSettings[K] extends string ? K : never;
}[keyof CleverParseSettings];

type NumberKey = {
    [K in keyof CleverParseSettings]: CleverParseSettings[K] extends number ? K : never;
}[keyof CleverParseSettings];

export class CleverParseSettingTab extends PluginSettingTab {
    plugin: CleverParsePlugin;

    constructor(app: App, plugin: CleverParsePlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();
        const s = this.plugin.settings;

        new Setting(containerEl)
            .setName("Test LiteParse")
            .setDesc("Checks that the 'lit' command can be found and run.")
            .addButton((btn) => btn
                .setButtonText("Run test")
                .setClass("cleverparse-btn-spring")
                .onClick(() => { void this.plugin.testInstall(); }));

        new Setting(containerEl)
            .setName("LiteParse path")
            .setDesc("Path to the LiteParse executable. Leave the default if it is installed globally.")
            .addText((text) => text
                .setPlaceholder("lit")
                .setValue(s.liteParsePath)
                .onChange(async (value) => {
                    s.liteParsePath = value.trim() || DEFAULT_SETTINGS.liteParsePath;
                    await this.plugin.saveSettings();
                }));

        this.addFolderSetting("Default input folder", "Folder scanned by the 'Ingest default input folder' command.", "defaultInputFolder", "_inbox/docs");
        this.addFolderSetting("Default output folder", "Folder where parsed Markdown notes are stored.", "defaultOutputFolder", "_parsed/docs");

        this.addToggle(containerEl, "Enable OCR", "Extract text from images and scanned pages.", "enableOCR", true);

        if (s.enableOCR) {
            new Setting(containerEl)
                .setName("OCR language")
                .setDesc("Tesseract language code, for example eng, fra, chi_sim, or eng+deu.")
                .addText((text) => text
                    .setPlaceholder("eng")
                    .setValue(s.ocrLanguage)
                    .onChange(async (value) => {
                        const v = value.trim();
                        text.inputEl.toggleClass("mod-error", !isValidOcrLanguage(v));
                        if (!isValidOcrLanguage(v)) return;
                        s.ocrLanguage = v;
                        await this.plugin.saveSettings();
                    }));
        }

        this.addToggle(containerEl, "Insert page markers", "Add a '## Page N' heading for each page.", "insertPageMarkers");
        this.addToggle(containerEl, "Save JSON sidecar", "Save the raw LiteParse JSON next to the Markdown note.", "saveJsonSidecar");
        this.addToggle(containerEl, "Open note after ingest", "Open the new note after a single-file ingest.", "openNoteAfterIngest");

        new Setting(containerEl)
            .setName("Templater template")
            .setDesc("Optional. Vault path of a Templater template to run on each new note (requires the Templater plugin).")
            .addText((text) => text
                .setPlaceholder("Templates/MyTemplate")
                .setValue(s.templaterTemplateName)
                .onChange(async (value) => {
                    s.templaterTemplateName = value.trim();
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl).setName("Limits and reliability").setHeading();
        this.addNumber(containerEl, "Maximum file size (MB)", "Larger files are skipped with an error instead of being parsed.", "maxFileSizeMb", 1, 4096);
        this.addNumber(containerEl, "Timeout per file (seconds)", "A parse that runs longer than this is stopped.", "timeoutSeconds", 5, 3600);

        new Setting(containerEl).setName("Appearance").setHeading();
        this.addToggle(containerEl, "Disable animations", "Turns off all CleverParse animations. They are also turned off automatically when your system requests reduced motion.", "disableAnimations");

        new Setting(containerEl).setName("Bases and smart properties").setHeading();
        this.addToggle(containerEl, "Overwrite mode", "Fully replace existing notes instead of safely merging properties.", "overwriteMode");
        this.addToggle(containerEl, "Enable smart properties", "Add properties extracted from the document.", "enableSmartProperties", true);

        if (s.enableSmartProperties) {
            this.addToggle(containerEl, "Detected title", "Document title, if available.", "enableDetectedTitle");
            this.addToggle(containerEl, "Document author", "Author of the source file.", "enableDocumentAuthor");
            this.addToggle(containerEl, "Document created date", "Creation timestamp of the source file.", "enableDocumentCreated");
            this.addToggle(containerEl, "Document modified date", "Last modified timestamp of the source file.", "enableDocumentModified");
            this.addToggle(containerEl, "Language", "Detected primary language.", "enableLanguage");
            this.addToggle(containerEl, "Has tables", "Whether tables were detected.", "enableHasTables");
            this.addToggle(containerEl, "Confidence score", "LiteParse extraction confidence (0.0 to 1.0).", "enableConfidenceScore");
        }

        new Setting(containerEl).setName("Troubleshooting").setHeading();
        this.addToggle(containerEl, "Debug logging", "Write extra diagnostic lines to the developer console. Document content is never logged.", "debugLogging");
    }

    private addToggle(el: HTMLElement, name: string, desc: string, key: BooleanKey, rerender = false) {
        new Setting(el)
            .setName(name)
            .setDesc(desc)
            .addToggle((toggle) => toggle
                .setValue(this.plugin.settings[key])
                .onChange(async (value) => {
                    this.plugin.settings[key] = value;
                    await this.plugin.saveSettings();
                    if (rerender) this.display();
                }));
    }

    private addNumber(el: HTMLElement, name: string, desc: string, key: NumberKey, min: number, max: number) {
        new Setting(el)
            .setName(name)
            .setDesc(desc)
            .addText((text) => text
                .setValue(String(this.plugin.settings[key]))
                .onChange(async (value) => {
                    const n = Number(value);
                    const valid = Number.isFinite(n) && n >= min && n <= max;
                    text.inputEl.toggleClass("mod-error", !valid);
                    if (!valid) return;
                    this.plugin.settings[key] = Math.round(n);
                    await this.plugin.saveSettings();
                }));
    }

    private addFolderSetting(name: string, desc: string, key: StringKey, placeholder: string) {
        new Setting(this.containerEl)
            .setName(name)
            .setDesc(desc)
            .addText((text) => {
                text.setPlaceholder(placeholder)
                    .setValue(this.plugin.settings[key])
                    .onChange(async (value) => {
                        const ok = sanitizeVaultFolder(value, placeholder) !== null;
                        text.inputEl.toggleClass("mod-error", !ok);
                        if (!ok) return;
                        this.plugin.settings[key] = value.trim();
                        await this.plugin.saveSettings();
                    });
                new FolderSuggest(this.app, text.inputEl);
            });
    }
}
