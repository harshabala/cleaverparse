import { App, Modal, Setting, TFile, ButtonComponent } from "obsidian";

export class ProgressModal extends Modal {
    private logContainer?: HTMLElement;
    private progressFill?: HTMLElement;
    private cancelBtn?: ButtonComponent;
    private finished = 0;
    private failed = 0;
    private closed = false;

    constructor(app: App, private totalFiles: number, private onCancel: () => void) {
        super(app);
    }

    onOpen() {
        const { contentEl, titleEl } = this;
        titleEl.setText("CleverParse progress");

        const container = contentEl.createDiv({ cls: "cleverparse-progress-container" });
        container.createEl("h4", { text: `Parsing ${this.totalFiles} document${this.totalFiles === 1 ? "" : "s"}...` });

        const progressBar = container.createDiv({
            cls: "cleverparse-progress-bar",
            attr: { role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(this.totalFiles), "aria-valuenow": "0", "aria-label": "Parsing progress" },
        });
        this.progressFill = progressBar.createDiv({ cls: "cleverparse-progress-fill" });
        this.progressFill.style.width = "0%";

        this.logContainer = container.createDiv({ cls: "cleverparse-log", attr: { role: "log", "aria-live": "polite" } });

        new Setting(contentEl).addButton(btn => {
            this.cancelBtn = btn;
            // onClose cancels the rest of the batch if it is still running.
            btn.setButtonText("Cancel").setWarning().onClick(() => this.close());
        });
    }

    onClose() {
        // Closing early (Esc or Cancel) stops queued files; the running ones finish.
        if (this.finished < this.totalFiles) this.onCancel();
        this.closed = true;
        this.contentEl.empty();
    }

    log(message: string) {
        if (this.closed || !this.logContainer) return;
        const entry = this.logContainer.createDiv({ cls: "cleverparse-log-entry", text: message });
        const index = this.logContainer.children.length;
        if (index <= 10) entry.style.animationDelay = `${index * 50}ms`;
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }

    addSuccessItem(fileName: string, notePath: string) {
        this.finished++;
        if (this.closed || !this.logContainer) return;

        const row = this.logContainer.createDiv({ cls: "cleverparse-result-row cleverparse-success-item" });
        row.createSpan({ text: `✅ ${fileName}` });
        const openBtn = row.createEl("button", { text: "Open note", cls: "mod-cta cleverparse-open-btn cleverparse-open-btn-enter" });
        openBtn.onclick = async () => {
            const file = this.app.vault.getAbstractFileByPath(notePath);
            if (file instanceof TFile) {
                await this.app.workspace.getLeaf(true).openFile(file);
                this.close();
            }
        };
        this.afterItem();
    }

    addErrorItem(fileName: string, errorMessage: string) {
        this.finished++;
        this.failed++;
        if (this.closed || !this.logContainer) return;
        this.logContainer.createDiv({ cls: "cleverparse-log-entry cleverparse-error-item", text: `❌ ${fileName}: ${errorMessage}` });
        this.afterItem();
    }

    private afterItem() {
        if (!this.logContainer || !this.progressFill) return;
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
        this.progressFill.style.width = `${(this.finished / this.totalFiles) * 100}%`;
        this.progressFill.parentElement?.setAttr("aria-valuenow", String(this.finished));

        if (this.finished >= this.totalFiles) {
            this.titleEl.setText(this.failed > 0 ? "CleverParse finished with errors" : "CleverParse finished");
            this.cancelBtn?.setButtonText("Close").setCta().buttonEl.removeClass("mod-warning");
        }
    }
}
