// Minimal runtime stand-ins for the parts of the Obsidian API the pure modules touch.
export class TAbstractFile { path = ""; name = ""; }
export class TFile extends TAbstractFile { basename = ""; extension = ""; }
export class TFolder extends TAbstractFile { children: TAbstractFile[] = []; }
export function normalizePath(p: string): string {
    return p.replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/|\/$/g, "");
}
export class Notice { constructor(public message?: string) {} }
export class FileSystemAdapter { getFullPath(p: string): string { return "/vault/" + p; } }
