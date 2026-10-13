import { Menu, Notice, Plugin, Platform, TAbstractFile, TFile, TFolder, normalizePath } from "obsidian";
import { CleverParseSettingTab } from "./settings";
import { ingestCurrentFile, ingestFolder, ingestSpecificFile, IngestContext } from "./commands";
import { isSupportedFile, getLiteParseVersion } from "./utils";
import { CleverParseSettings, DEFAULT_INPUT_FOLDER, PLUGIN_VERSION, sanitizeSettings, sanitizeVaultFolder } from "./core";
import { logError } from "./log";

const NO_MOTION_CLASS = "cleverparse-no-motion";

export default class CleverParsePlugin extends Plugin {
    declare settings: CleverParseSettings;
    statusBarItem!: HTMLElement;
    private readonly activeControllers = new Set<AbortController>();

    async onload() {
        await this.loadSettings();

        this.statusBarItem = this.addStatusBarItem();
        this.statusBarItem.setText("CleverParse: Ready");
        this.applyMotionSetting();

        this.addRibbonIcon("file-digit", "CleverParse: ingest current file", () => {
            void ingestCurrentFile(this.context());
        });

        this.addCommand({
            id: "ingest-current-file",
            name: "Ingest current file",
            checkCallback: (checking: boolean) => {
                const file = this.app.workspace.getActiveFile();
                const ok = file !== null && isSupportedFile(file);
                if (ok && !checking) void ingestCurrentFile(this.context());
                return ok;
            },
        });

        this.addCommand({
            id: "ingest-folder-batch",
            name: "Ingest default input folder",
            checkCallback: (checking: boolean) => {
                const path = sanitizeVaultFolder(this.settings.defaultInputFolder, DEFAULT_INPUT_FOLDER);
                const ok = path !== null && this.app.vault.getAbstractFileByPath(normalizePath(path)) instanceof TFolder;
                if (ok && !checking) void ingestFolder(this.context());
                return ok;
            },
        });

        this.addCommand({
            id: "test-liteparse",
            name: "Test LiteParse installation",
            callback: () => { void this.testInstall(); },
        });

        this.addCommand({
            id: "copy-diagnostics",
            name: "Copy diagnostics to clipboard",
            callback: () => { void this.copyDiagnostics(); },
        });

        this.registerEvent(
            this.app.workspace.on("file-menu", (menu: Menu, file: TAbstractFile) => {
                if (file instanceof TFile && isSupportedFile(file)) {
                    menu.addItem((item) => {
                        item.setTitle("CleverParse: ingest this file")
                            .setIcon("file-digit")
                            .onClick(() => { void ingestSpecificFile(this.context(), file); });
                    });
                }
            }),
        );

        this.addSettingTab(new CleverParseSettingTab(this.app, this));
    }

    onunload() {
        // Abort in-flight parses (kills the child processes) and undo DOM changes.
        for (const c of this.activeControllers) c.abort();
        this.activeControllers.clear();
        document.body.classList.remove(NO_MOTION_CLASS);
    }

    private context(): IngestContext {
        return {
            app: this.app,
            settings: this.settings,
            onProgress: (text, pulse) => this.updateStatusBar(text, pulse),
            registerAbort: (controller) => {
                this.activeControllers.add(controller);
                return () => this.activeControllers.delete(controller);
            },
        };
    }

    applyMotionSetting() {
        document.body.classList.toggle(NO_MOTION_CLASS, this.settings.disableAnimations);
    }

    updateStatusBar(text: string, pulse = false) {
        this.statusBarItem.setText(text);
        if (pulse && !this.settings.disableAnimations) {
            const el = this.statusBarItem;
            el.classList.remove("cleverparse-status-pulse");
            void el.offsetWidth; // restart the CSS animation
            el.classList.add("cleverparse-status-pulse");
        }
    }

    async testInstall() {
        const version = await getLiteParseVersion(this.settings.liteParsePath);
        new Notice(version
            ? `LiteParse found: ${version}`
            : "LiteParse 'lit' not found. Install it or set its path in CleverParse settings.");
    }

    async copyDiagnostics() {
        const version = await getLiteParseVersion(this.settings.liteParsePath);
        const rest: Partial<CleverParseSettings> = { ...this.settings };
        // Paths and template names can contain personal information; keep them out of the report.
        delete rest.liteParsePath;
        delete rest.defaultInputFolder;
        delete rest.defaultOutputFolder;
        delete rest.templaterTemplateName;
        const report = {
            cleverparse: PLUGIN_VERSION,
            liteParse: version ?? "not found",
            platform: Platform.isMacOS ? "macOS" : Platform.isWin ? "windows" : Platform.isLinux ? "linux" : "other",
            customLiteParsePath: this.settings.liteParsePath !== "lit",
            hasTemplater: this.settings.templaterTemplateName !== "",
            settings: rest,
        };
        try {
            await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
            new Notice("CleverParse diagnostics copied (no paths or document content included).");
        } catch (e) {
            logError("Clipboard unavailable", e);
            new Notice("Could not copy diagnostics to the clipboard.");
        }
    }

    async loadSettings() {
        try {
            this.settings = sanitizeSettings(await this.loadData());
        } catch (e) {
            logError("Could not read saved settings, using defaults", e);
            this.settings = sanitizeSettings(null);
        }
    }

    async saveSettings() {
        await this.saveData(this.settings);
        this.applyMotionSetting();
    }
}
