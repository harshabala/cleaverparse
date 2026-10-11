import { App, Modal, Setting } from "obsidian";

export class ProgressModal extends Modal {
    contentContainer!: HTMLElement;
    logContainer!: HTMLElement;
    cancelBtn!: HTMLButtonElement;
    progressFill!: HTMLElement;
    onCancel: () => void;
    totalFiles: number;
    parsedCount: number;

    constructor(app: App, totalFiles: number, onCancel: () => void) {
        super(app);
        this.totalFiles = totalFiles;
        this.parsedCount = 0;
        this.onCancel = onCancel;
    }

    onOpen() {
        const { contentEl, titleEl } = this;
        titleEl.setText("CleverParse Progress");

        this.contentContainer = contentEl.createDiv({ cls: "cleverparse-progress-container" });
        
        const summary = this.contentContainer.createEl("h4");
        summary.setText(`Parsing ${this.totalFiles} document(s)...`);

        const progressBar = this.contentContainer.createDiv({ cls: "cleverparse-progress-bar" });
        this.progressFill = progressBar.createDiv({ cls: "cleverparse-progress-fill" });
        this.progressFill.style.width = "0%";

        this.logContainer = this.contentContainer.createDiv({ cls: "cleverparse-log", attr: { style: "max-height: 200px; overflow-y: auto; margin: 10px 0; padding: 10px; background: var(--background-secondary); border-radius: 4px;" } });

        new Setting(contentEl)
            .addButton(btn => {
                btn.setButtonText("Cancel")
                   .setWarning()
                   .onClick(() => {
                       this.log("Cancelling operation...");
                       this.onCancel();
                       this.close();
                   });
                this.cancelBtn = btn.buttonEl;
            });
    }

    onClose() {
        const { contentEl } = this;
        contentEl.empty();
    }

    updateProgress(percent: number) {
        if (this.progressFill) {
            this.progressFill.style.width = `${Math.min(100, Math.max(0, percent))}%`;
        }
    }

    log(message: string, isError: boolean = false) {
        if (!this.logContainer) return;
        const entryCount = this.logContainer.children.length;
        const entry = this.logContainer.createDiv({ cls: "cleverparse-log-entry" });
        if (entryCount <= 10) {
            entry.style.animationDelay = `${entryCount * 50}ms`;
        }
        entry.setText(message);
        if (isError) {
            entry.style.color = "var(--text-error)";
        } else {
            entry.style.color = "var(--text-muted)";
        }
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }

    addSuccessItem(fileName: string, targetPath: string) {
        this.parsedCount++;
        this.log(`✅ ${fileName} parsed successfully.`);
        
        const percent = (this.parsedCount / this.totalFiles) * 100;
        this.updateProgress(percent);
        
        const entries = this.logContainer.querySelectorAll('.cleverparse-log-entry');
        const lastEntry = entries[entries.length - 1];
        if (lastEntry) {
            lastEntry.classList.add('cleverparse-success-item');
            const checkmark = lastEntry.querySelector('span');
            if (checkmark) {
                setTimeout(() => {
                    checkmark.classList.add('cleverparse-check-pulse');
                }, 50);
            }
        }
        
        const itemRow = this.logContainer.createDiv({ 
            cls: "cleverparse-success-item",
            attr: { style: "display: flex; justify-content: space-between; align-items: center; margin-top: 5px;" }
        });
        itemRow.style.animationDelay = '100ms';
        
        const fileSpan = itemRow.createSpan({ text: `Parsed: ${fileName}` });
        
        const openBtn = itemRow.createEl("button", { 
            text: "Open note", 
            cls: "mod-cta cleverparse-open-btn cleverparse-open-btn-enter" 
        });
        openBtn.style.animationDelay = '200ms';
        openBtn.style.padding = "4px 12px";
        openBtn.style.fontSize = "0.8em";
        openBtn.onclick = async () => {
            const file = this.app.vault.getAbstractFileByPath(targetPath);
            if (file) {
                await this.app.workspace.getLeaf(true).openFile(file as any);
                this.close();
            }
        };

        if (this.parsedCount >= this.totalFiles) {
            this.titleEl.setText("CleverParse Finished");
            this.cancelBtn.innerText = "Close";
            this.cancelBtn.className = "mod-cta";
            this.cancelBtn.onclick = () => this.close();
        }
    }

    addErrorItem(fileName: string, errorMessage: string) {
        this.parsedCount++;
        
        const percent = (this.parsedCount / this.totalFiles) * 100;
        this.updateProgress(percent);
        
        const entry = this.logContainer.createDiv({ 
            cls: "cleverparse-log-entry cleverparse-error-item",
            attr: { style: "color: var(--text-error);" }
        });
        entry.setText(`❌ Failed: ${fileName} - ${errorMessage}`);
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
        
        if (this.parsedCount >= this.totalFiles) {
            this.titleEl.setText("CleverParse Finished (with errors)");
            this.cancelBtn.innerText = "Close";
            this.cancelBtn.onclick = () => this.close();
        }
    }
}
