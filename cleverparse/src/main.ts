import { Plugin, TFile, TAbstractFile, Menu } from "obsidian";
import { CleverParseSettings, DEFAULT_SETTINGS } from "./settings";
import { CleverParseSettingTab } from "./settings-tab";
import { IngestContext, ingestCurrentFile, ingestFolder, ingestSpecificFile } from "./commands";
import { getAbsolutePath, isSupportedFile } from "./utils";

// Styles live in styles.css next to main.js; Obsidian loads and unloads them.
export default class CleverParsePlugin extends Plugin {
    settings!: CleverParseSettings;
    statusBarItem!: HTMLElement;

    async onload() {
        await this.loadSettings();
        const getSettings = () => this.settings;
        const ctx: IngestContext = {
            // Read at call time so settings changes apply without a reload.
            get settings() { return getSettings(); },
            version: this.manifest.version,
            workDir: this.liteParseWorkDir(),
            onProgress: this.updateStatusBar.bind(this),
        };

        this.statusBarItem = this.addStatusBarItem();
        this.updateStatusBar("Ready", 0);

        this.addRibbonIcon("file-digit", "CleverParse: Ingest current file", () => {
            void ingestCurrentFile(this.app, ctx);
        });

        // No default hotkeys (Obsidian plugin guidelines); users can assign their own.
        this.addCommand({
            id: "ingest-current-file",
            name: "Ingest current file",
            checkCallback: (checking: boolean) => {
                const file = this.app.workspace.getActiveFile();
                if (!file || !isSupportedFile(file)) return false;
                if (!checking) void ingestCurrentFile(this.app, ctx);
                return true;
            },
        });

        this.addCommand({
            id: "ingest-folder-batch",
            name: "Ingest default folder (batch)",
            callback: () => {
                void ingestFolder(this.app, ctx);
            },
        });

        this.registerEvent(
            this.app.workspace.on("file-menu", (menu: Menu, file: TAbstractFile) => {
                if (file instanceof TFile && isSupportedFile(file)) {
                    menu.addItem((item) => {
                        item.setTitle("CleverParse: Ingest this file")
                            .setIcon("file-digit")
                            .onClick(() => ingestSpecificFile(this.app, file, ctx));
                    });
                }
            })
        );

        this.addSettingTab(new CleverParseSettingTab(this.app, this));
    }

    /** Absolute path of this plugin's folder, used as LiteParse's working directory. */
    liteParseWorkDir(): string | undefined {
        try {
            return this.manifest.dir ? getAbsolutePath(this.app, this.manifest.dir) : undefined;
        } catch {
            return undefined;
        }
    }

    private triggerStatusPulse() {
        const el = this.statusBarItem;
        el.classList.remove("cleverparse-status-pulse");
        void el.offsetWidth;
        el.classList.add("cleverparse-status-pulse");
    }

    updateStatusBar(status: string, secondsAgo: number, pulse?: boolean) {
        if (status === "Ready") {
            this.statusBarItem.setText("CleverParse: Ready");
        } else {
            this.statusBarItem.setText(`CleverParse: Last parsed ${status} • ${secondsAgo}s`);
        }
        if (pulse) this.triggerStatusPulse();
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }
}
