// Minimal runtime stand-ins for the parts of the Obsidian API the pure modules touch.
export class TAbstractFile { path = ""; name = ""; }
export class TFile extends TAbstractFile { basename = ""; extension = ""; }
export class TFolder extends TAbstractFile { children: TAbstractFile[] = []; }
export function normalizePath(p: string): string {
    return p.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/|\/$/g, "");
}
export class Notice { constructor(public message?: string) {} }
export class FileSystemAdapter { getFullPath(p: string): string { return "/vault/" + p; } }

// UI classes: enough for the plugin to load and run headless in tests.
export class Modal {
    constructor(public app: unknown) {}
    open() { /* not rendered in tests */ }
    close() { (this as unknown as { onClose?: () => void }).onClose?.(); }
}
export class PluginSettingTab { constructor(public app: unknown, public plugin: unknown) {} }
export class Setting {}
export class ButtonComponent {}
export class AbstractInputSuggest {}
export class Menu {}
export class Plugin {
    commands: { id: string; callback?: () => unknown; checkCallback?: (checking: boolean) => unknown }[] = [];
    data: unknown = null;
    constructor(public app: unknown, public manifest: { version: string; dir?: string }) {}
    async loadData() { return this.data; }
    async saveData(d: unknown) { this.data = d; }
    addStatusBarItem() {
        return { setText(t: string) { (this as { text?: string }).text = t; }, classList: { add() {}, remove() {} }, offsetWidth: 0 };
    }
    addRibbonIcon() {}
    addCommand(c: Plugin["commands"][number]) { this.commands.push(c); }
    registerEvent() {}
    addSettingTab() {}
}
