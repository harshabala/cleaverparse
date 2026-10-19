import { describe, it, expect } from "vitest";
import { execFileSync } from "child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync, readdirSync } from "fs";
import { tmpdir } from "os";
import { join, dirname, basename, extname } from "path";
import { FileSystemAdapter, TFile, TFolder } from "obsidian";
import CleverParsePlugin from "../src/main";

function available(cmd: string, args: string[]): boolean {
    try { execFileSync(cmd, args, { stdio: "ignore" }); return true; } catch { return false; }
}

/** Minimal in-memory view over a real folder, shaped like Obsidian's App. */
function fakeApp(root: string) {
    const adapter = new FileSystemAdapter();
    adapter.getFullPath = (p: string) => join(root, p);

    const lookup = (path: string): TFile | TFolder | null => {
        const full = join(root, path);
        if (!existsSync(full)) return null;
        if (readdirSafe(full)) {
            const folder = Object.assign(new TFolder(), { path, name: basename(path) });
            folder.children = readdirSync(full).map(n => lookup(path ? `${path}/${n}` : n)).filter(Boolean) as TFile[];
            return folder;
        }
        const ext = extname(path).slice(1);
        return Object.assign(new TFile(), { path, name: basename(path), basename: basename(path, "." + ext), extension: ext });
    };
    const readdirSafe = (p: string) => { try { readdirSync(p); return true; } catch { return false; } };

    const vault = {
        adapter,
        getAbstractFileByPath: lookup,
        createFolder: async (p: string) => { mkdirSync(join(root, p), { recursive: true }); },
        create: async (p: string, data: string) => { writeFileSync(join(root, p), data); return lookup(p); },
        modify: async (f: TFile, data: string) => { writeFileSync(join(root, f.path), data); },
    };
    const opened: string[] = [];
    return {
        vault,
        opened,
        workspace: { getActiveFile: () => null, getLeaf: () => ({ openFile: async (f: TFile) => { opened.push(f.path); } }), on: () => ({}) },
        fileManager: {
            processFrontMatter: async (f: TFile, fn: (fm: Record<string, unknown>) => void) => {
                const text = readFileSync(join(root, f.path), "utf8");
                const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
                const fm: Record<string, unknown> = {};
                for (const line of (m?.[1] ?? "").split("\n")) {
                    const i = line.indexOf(": ");
                    if (i > 0) fm[line.slice(0, i)] = JSON.parse(line.slice(i + 2));
                }
                fn(fm);
                const yaml = Object.entries(fm).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join("\n");
                writeFileSync(join(root, f.path), `---\n${yaml}\n---\n` + text.slice(m ? m[0].length : 0));
            },
        },
    };
}

const canRun = available("lit", ["--version"]) && available("which", ["cupsfilter"]);

describe.runIf(canRun)("plugin end to end (real lit)", () => {
    it("batch-ingests the inbox into notes, then merges without losing user edits", async () => {
        const root = mkdtempSync(join(tmpdir(), "cleverparse-vault-"));
        try {
            mkdirSync(join(root, "_inbox/docs"), { recursive: true });
            mkdirSync(join(root, ".obsidian/plugins/cleverparse"), { recursive: true });
            const txt = join(root, "src.txt");
            writeFileSync(txt, "Quarterly report\n\nRevenue grew.\n");
            writeFileSync(join(root, "_inbox/docs/Q1 $(x).pdf"), execFileSync("cupsfilter", [txt], { stdio: ["ignore", "pipe", "ignore"] }));
            writeFileSync(join(root, "_inbox/docs/ignore.md"), "# not a document");

            const app = fakeApp(root);
            const plugin = new CleverParsePlugin(app as never, { version: "9.9.9", dir: ".obsidian/plugins/cleverparse" } as never);
            await plugin.onload();

            const batch = (plugin as unknown as { commands: { id: string; callback: () => void }[] }).commands.find(c => c.id === "ingest-folder-batch");
            await batch!.callback();
            // callback fires the async batch without awaiting; poll for the note.
            const notePath = join(root, "_parsed/docs/Q1 $(x).md");
            for (let i = 0; i < 300 && !existsSync(notePath); i++) await new Promise(r => setTimeout(r, 100));

            const note = readFileSync(notePath, "utf8");
            expect(note).toContain('cleverparse_version: "9.9.9"');
            expect(note).toContain("page_count: 1");
            expect(note).toContain("## Page 1");
            expect(note).toContain("Revenue grew.");
            expect(readdirSync(join(root, "_parsed/docs"))).toEqual(["Q1 $(x).md"]);
            expect(dirname(notePath)).toBe(join(root, "_parsed/docs"));

            // User edits a property and the body, then re-ingests: merge keeps both.
            writeFileSync(notePath, note.replace("---\n\n#", 'rating: 5\n---\n\n# My edit\n#'));
            const mtime = readFileSync(notePath, "utf8");
            await batch!.callback();
            for (let i = 0; i < 300 && readFileSync(notePath, "utf8") === mtime; i++) await new Promise(r => setTimeout(r, 100));
            const merged = readFileSync(notePath, "utf8");
            expect(merged).toContain("rating: 5");
            expect(merged).toContain("# My edit");
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    }, 90000);
});
