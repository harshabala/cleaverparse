import { App, Modal, Setting } from "obsidian";
import { animateCSSVariable } from "./animation";
import type { CleverParseSettings } from "./core";

export class ProgressModal extends Modal {
    private logContainer!: HTMLElement;
    private progressBar!: HTMLElement;
    private cancelBtn!: HTMLButtonElement;
    private summaryEl!: HTMLElement;
    private parsedCount = 0;
    private opened = false;
    private closed = false;
    private finished = false;
    private cancelSpring?: () => void;

    constructor(
        app: App,
        private readonly totalFiles: number,
        private readonly onCancel: () => void,
        private readonly settings: Pick<CleverParseSettings, "disableAnimations">,
    ) {
        super(app);
    }

    onOpen() {
        this.opened = true;
        const { contentEl, titleEl } = this;
        titleEl.setText("CleverParse progress");
        contentEl.toggleClass("cleverparse-no-motion", this.settings.disableAnimations);

        const container = contentEl.createDiv({ cls: "cleverparse-progress-container" });
        this.summaryEl = container.createEl("h4", { text: `Parsing ${this.totalFiles} document(s)...` });

        this.progressBar = container.createDiv({ cls: "cleverparse-progress-bar" });
        this.progressBar.setAttribute("role", "progressbar");
        this.progressBar.setAttribute("aria-valuemin", "0");
        this.progressBar.setAttribute("aria-valuemax", String(this.totalFiles));
        this.progressBar.setAttribute("aria-valuenow", "0");
        this.progressBar.createDiv({ cls: "cleverparse-progress-fill" });

        this.logContainer = container.createDiv({ cls: "cleverparse-log" });
        this.logContainer.setAttribute("role", "log");
        this.logContainer.setAttribute("aria-live", "polite");

        new Setting(contentEl).addButton((btn) => {
            // mod-warning is set directly: setDestructive() needs Obsidian 1.13, but we support 1.7.2+.
            btn.buttonEl.addClass("mod-warning");
            btn.setButtonText("Cancel").onClick(() => {
                if (this.finished) {
                    this.close();
                    return;
                }
                this.log("Cancelling after the current files finish...");
                btn.setDisabled(true);
                this.onCancel();
            });
            this.cancelBtn = btn.buttonEl;
        });
    }

    onClose() {
        this.closed = true;
        this.cancelSpring?.();
        this.contentEl.empty();
    }

    private get live(): boolean {
        return this.opened && !this.closed;
    }

    private setProgress(done: number) {
        this.progressBar.setAttribute("aria-valuenow", String(done));
        const percent = (done / this.totalFiles) * 100;
        this.cancelSpring?.();
        if (this.settings.disableAnimations) {
            this.progressBar.setCssProps({ "--cleverparse-progress": String(percent) });
        } else {
            this.cancelSpring = animateCSSVariable(this.progressBar, "--cleverparse-progress", percent);
        }
    }

    log(message: string, isError = false) {
        if (!this.live) return;
        const entry = this.logContainer.createDiv({ cls: "cleverparse-log-entry", text: message });
        entry.toggleClass("cleverparse-error-text", isError);
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }

    addSuccessItem(fileName: string, targetPath: string) {
        this.parsedCount++;
        if (!this.live) return;
        this.setProgress(this.parsedCount);

        const row = this.logContainer.createDiv({ cls: "cleverparse-success-item cleverparse-result-row" });
        row.createSpan({ text: `Parsed: ${fileName}` });
        const openBtn = row.createEl("button", { text: "Open note", cls: "mod-cta cleverparse-open-btn cleverparse-open-btn-enter" });
        openBtn.addEventListener("click", () => {
            const file = this.app.vault.getFileByPath(targetPath);
            if (file) {
                void this.app.workspace.getLeaf(true).openFile(file);
                this.close();
            }
        });
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }

    addErrorItem(fileName: string, errorMessage: string) {
        this.parsedCount++;
        if (!this.live) return;
        this.setProgress(this.parsedCount);
        this.logContainer.createDiv({
            cls: "cleverparse-log-entry cleverparse-error-item cleverparse-error-text",
            text: `Failed: ${fileName} - ${errorMessage}`,
        });
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }

    markSkipped(fileName: string) {
        this.log(`Skipped (cancelled): ${fileName}`);
    }

    /** Called once all workers have stopped. */
    finish(cancelled: boolean) {
        this.finished = true;
        if (!this.live) return;
        const hasErrors = this.logContainer.querySelector(".cleverparse-error-item") !== null;
        this.titleEl.setText(cancelled ? "CleverParse cancelled" : hasErrors ? "CleverParse finished (with errors)" : "CleverParse finished");
        this.summaryEl.setText(cancelled ? "Cancelled." : `Processed ${this.parsedCount} of ${this.totalFiles} document(s).`);
        this.cancelBtn.disabled = false;
        this.cancelBtn.setText("Close");
        this.cancelBtn.removeClass("mod-warning");
        this.cancelBtn.addClass("mod-cta");
    }
}
