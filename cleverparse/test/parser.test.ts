import { describe, it, expect } from "vitest";
import { execFileSync } from "child_process";
import { mkdtempSync, writeFileSync, rmSync, readdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { buildLiteParseArgs, mapLiteParseOutput, parseDocumentWithLiteParse } from "../src/parser";
import { DEFAULT_SETTINGS } from "../src/settings";

describe("buildLiteParseArgs", () => {
    it("passes the file as its own argument, never through a shell", () => {
        const path = '/vault/a "b" $(touch x).pdf';
        const args = buildLiteParseArgs(path, DEFAULT_SETTINGS);
        expect(args[0]).toBe("parse");
        expect(args[1]).toBe(path);
    });

    it("asks for quiet JSON output", () => {
        const args = buildLiteParseArgs("/a.pdf", DEFAULT_SETTINGS);
        expect(args).toEqual(expect.arrayContaining(["--format", "json", "-q"]));
    });

    it("never sends the non-existent --ocr flag", () => {
        expect(buildLiteParseArgs("/a.pdf", DEFAULT_SETTINGS)).not.toContain("--ocr");
    });

    it("passes the OCR language when OCR is on", () => {
        const args = buildLiteParseArgs("/a.pdf", { ...DEFAULT_SETTINGS, enableOCR: true, ocrLanguage: "fra" });
        expect(args).toEqual(expect.arrayContaining(["--ocr-language", "fra"]));
        expect(args).not.toContain("--no-ocr");
    });

    it("omits an empty OCR language", () => {
        const args = buildLiteParseArgs("/a.pdf", { ...DEFAULT_SETTINGS, enableOCR: true, ocrLanguage: "  " });
        expect(args).not.toContain("--ocr-language");
    });

    it("disables OCR with --no-ocr", () => {
        const args = buildLiteParseArgs("/a.pdf", { ...DEFAULT_SETTINGS, enableOCR: false });
        expect(args).toContain("--no-ocr");
        expect(args).not.toContain("--ocr-language");
    });
});

describe("mapLiteParseOutput", () => {
    const raw = {
        pages: [
            { page: 1, text: "Hello world", textItems: [{ text: "Hello", confidence: 1, fontName: "f1" }, { text: "world", confidence: 1, fontName: "f1" }] },
            { page: 2, text: "Scanned", textItems: [{ text: "Scanned", confidence: 0.8, fontName: "OCR" }] },
        ],
    };

    it("joins page texts into the body", () => {
        expect(mapLiteParseOutput(raw).text).toBe("Hello world\n\nScanned");
    });

    it("keeps the pages", () => {
        const r = mapLiteParseOutput(raw);
        expect(r.pages).toEqual([{ number: 1, text: "Hello world" }, { number: 2, text: "Scanned" }]);
        expect(r.metadata.pageCount).toBe(2);
    });

    it("averages text item confidence", () => {
        expect(mapLiteParseOutput(raw).metadata.confidence).toBeCloseTo((1 + 1 + 0.8) / 3, 5);
    });

    it("reports OCR use from OCR text items", () => {
        expect(mapLiteParseOutput(raw).metadata.usedOcr).toBe(true);
        expect(mapLiteParseOutput({ pages: [raw.pages[0]] }).metadata.usedOcr).toBe(false);
    });

    it("leaves confidence undefined when there are no text items", () => {
        expect(mapLiteParseOutput({ pages: [{ page: 1, text: "" }] }).metadata.confidence).toBeUndefined();
    });

    it("rejects output without pages", () => {
        expect(() => mapLiteParseOutput({ text: "x" })).toThrow(/unexpected/i);
    });
});

function liteParseAvailable(): boolean {
    try { execFileSync("lit", ["--version"], { stdio: "ignore" }); return true; } catch { return false; }
}

function makePdf(dir: string): string | null {
    // macOS ships cupsfilter, which turns plain text into a PDF.
    try {
        const txt = join(dir, "sample.txt");
        writeFileSync(txt, "Hello CleverParse\n\nSecond paragraph.\n");
        const pdf = join(dir, "sample $(echo pwned).pdf");
        writeFileSync(pdf, execFileSync("cupsfilter", [txt], { stdio: ["ignore", "pipe", "ignore"] }));
        return pdf;
    } catch { return null; }
}

describe.runIf(liteParseAvailable())("parseDocumentWithLiteParse (real lit)", () => {
    it("parses a PDF whose name contains shell syntax", async () => {
        const dir = mkdtempSync(join(tmpdir(), "cleverparse-"));
        try {
            const pdf = makePdf(dir);
            if (!pdf) return;
            const before = readdirSync(process.cwd());
            for (const enableOCR of [true, false]) {
                const r = await parseDocumentWithLiteParse(pdf, { ...DEFAULT_SETTINGS, enableOCR }, dir);
                expect(r.text).toContain("Hello");
                expect(r.text).toContain("Second paragraph.");
                expect(r.metadata.pageCount).toBe(1);
            }
            // OCR language data must land in workDir, not in the process cwd.
            expect(readdirSync(process.cwd())).toEqual(before);
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    }, 60000);
});
