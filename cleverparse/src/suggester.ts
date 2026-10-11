import { TFolder, App, TAbstractFile, AbstractInputSuggest } from "obsidian";

export class FolderSuggest extends AbstractInputSuggest<TFolder> {
    constructor(app: App, inputEl: HTMLInputElement) {
        super(app, inputEl);
    }

    getSuggestions(query: string): TFolder[] {
        const folders: TFolder[] = [];
        const lowerCaseQuery = query.toLowerCase();

        this.app.vault.getAllLoadedFiles().forEach((file: TAbstractFile) => {
            if (file instanceof TFolder && file.path.toLowerCase().includes(lowerCaseQuery)) {
                // Don't include the root folder if query is present
                if (file.path === "/" && query.length > 0) return;
                folders.push(file);
            }
        });

        return folders.sort((a, b) => a.path.localeCompare(b.path)).slice(0, 50);
    }

    renderSuggestion(file: TFolder, el: HTMLElement): void {
        el.setText(file.path);
    }

    selectSuggestion(file: TFolder): void {
        const inputEl = (this as any).inputEl as HTMLInputElement;
        inputEl.value = file.path;
        inputEl.trigger("input");
        this.close();
    }
}


