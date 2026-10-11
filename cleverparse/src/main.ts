import { App, Plugin, Notice, TFile, TFolder, Menu } from "obsidian";
import { CleverParseSettings, DEFAULT_SETTINGS, CleverParseSettingTab } from "./settings";
import { ingestCurrentFile, ingestFolder, ingestSpecificFile } from "./commands";
import { isSupportedFile } from "./utils";

export default class CleverParsePlugin extends Plugin {
    settings!: CleverParseSettings;
    statusBarItem!: HTMLElement;

    async onload() {
        await this.loadSettings();

        // 0. Inject styles
        const style = document.createElement('style');
        const cssContent = (await import('./styles.css')).default;
        style.textContent = cssContent;
        document.head.appendChild(style);
        this.register(() => style.remove());

        // 1. Status Bar
        this.statusBarItem = this.addStatusBarItem();
        this.updateStatusBar("Ready", 0);

        // 2. Ribbon Icon
        this.addRibbonIcon('file-digit', 'CleverParse: Ingest Current File', (evt: MouseEvent) => {
            ingestCurrentFile(this.app, this.settings, false, this.updateStatusBar.bind(this));
        });

        // 3. Register Hotkeys for Commands
        this.addCommand({
            id: "ingest-current-file",
            name: "Ingest current file",
            hotkeys: [{ modifiers: ["Mod", "Shift"], key: "c" }],
            checkCallback: (checking: boolean) => {
                if (checking) {
                    const file = this.app.workspace.getActiveFile();
                    return file !== null && isSupportedFile(file);
                }
                ingestCurrentFile(this.app, this.settings, false, this.updateStatusBar.bind(this));
            }
        });

        this.addCommand({
            id: "ingest-folder-batch",
            name: "Ingest default folder (Batch)",
            hotkeys: [{ modifiers: ["Mod", "Shift", "Alt"], key: "c" }],
            checkCallback: (checking: boolean) => {
                if (checking) {
                    const folder = this.app.vault.getAbstractFileByPath(this.settings.defaultInputFolder || "_inbox/docs");
                    return folder instanceof TFolder;
                }
                ingestFolder(this.app, this.settings, false, this.updateStatusBar.bind(this));
            }
        });

        // 4. Context Menu (Right-click)
        this.registerEvent(
            this.app.workspace.on("file-menu", (menu: Menu, file: import("obsidian").TAbstractFile) => {
                if (file instanceof TFile && isSupportedFile(file)) {
                    menu.addItem((item) => {
                        item.setTitle("CleverParse: Ingest this file")
                            .setIcon("file-digit")
                            .onClick(() => ingestSpecificFile(this.app, file, this.settings, this.updateStatusBar.bind(this)));
                    });
                }
            })
        );

        // Add settings tab
        this.addSettingTab(new CleverParseSettingTab(this.app, this));
        new Notice("✅ CleverParse loaded – ready to refine your documents!", 3000);
    }

    triggerStatusPulse() {
        const el = this.statusBarItem;
        el.classList.remove('cleverparse-status-pulse');
        void el.offsetWidth;
        el.classList.add('cleverparse-status-pulse');
    }

    updateStatusBar(status: string, secondsAgo: number, pulse?: boolean) {
        if (status === "Ready") {
            this.statusBarItem.setText(`CleverParse: Ready`);
        } else {
            this.statusBarItem.setText(`CleverParse: Last parsed ${status} • ${secondsAgo}s ago`);
        }
        if (pulse) {
            this.triggerStatusPulse();
        }
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }
}

