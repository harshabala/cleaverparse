import { describe, expect, it } from "vitest";
import {
    buildLiteParseArgs, buildNoteContent, buildPageContent, checkFileSize, countWords, DEFAULT_SETTINGS,
    formatStatus, getExtension, isSupportedPath, isValidOcrLanguage, parseLiteParseOutput, sanitizeSettings,
    sanitizeTitle, sanitizeVaultFolder, summarize, yamlEscape,
} from "../src/core";

describe("file type detection", () => {
    it("extracts lowercase extensions from paths and names", () => {
        expect(getExtension("a/b/Report.PDF")).toBe("pdf");
        expect(getExtension("archive.tar.gz")).toBe("gz");
        expect(getExtension("noext")).toBe("");
        expect(getExtension(".hidden")).toBe("");
        expect(getExtension("dir.v2/file")).toBe("");
        expect(getExtension("C:\\docs\\scan.TIFF")).toBe("tiff");
    });

    it("accepts supported documents and rejects others", () => {
        for (const f of ["a.pdf", "a.DOCX", "x/y.pptx", "z.xlsx", "s.jpeg", "s.png", "s.tiff"]) {
            expect(isSupportedPath(f)).toBe(true);
        }
        for (const f of ["a.md", "a.txt", "a", "a.pdf.exe", "a.gif"]) {
            expect(isSupportedPath(f)).toBe(false);
        }
    });
});

describe("yamlEscape", () => {
    it("returns an empty quoted string for empty input", () => {
        expect(yamlEscape("")).toBe('""');
    });
    it("escapes quotes and backslashes", () => {
        expect(yamlEscape('He said "hi" \\ bye')).toBe('"He said \\"hi\\" \\\\ bye"');
    });
    it("flattens newlines and strips control characters so frontmatter cannot be broken", () => {
        const out = yamlEscape("a\nb\r\nc\u0000d");
        expect(out).toBe('"a b cd"');
        expect(out.includes("\n")).toBe(false);
    });
});

describe("sanitizeTitle", () => {
    it("removes characters invalid in file names", () => {
        expect(sanitizeTitle('a/b\\c:d*e?f"g<h>i|j')).toBe("abcdefghij");
    });
    it("collapses whitespace", () => {
        expect(sanitizeTitle("  Annual   Report \n 2024 ")).toBe("Annual Report 2024");
    });
});

describe("sanitizeVaultFolder", () => {
    it("normalizes ordinary folders", () => {
        expect(sanitizeVaultFolder("_parsed/docs/", "x")).toBe("_parsed/docs");
        expect(sanitizeVaultFolder("a\\b", "x")).toBe("a/b");
        expect(sanitizeVaultFolder("./a//b", "x")).toBe("a/b");
    });
    it("falls back when empty", () => {
        expect(sanitizeVaultFolder("  ", "fallback")).toBe("fallback");
        expect(sanitizeVaultFolder("./", "fallback")).toBe("fallback");
    });
    it("rejects traversal and absolute paths", () => {
        expect(sanitizeVaultFolder("../outside", "x")).toBeNull();
        expect(sanitizeVaultFolder("a/../../b", "x")).toBeNull();
        expect(sanitizeVaultFolder("/etc", "x")).toBeNull();
        expect(sanitizeVaultFolder("C:\\Windows", "x")).toBeNull();
    });
});

describe("text helpers", () => {
    it("summarizes with an ellipsis only when truncated", () => {
        expect(summarize("short text")).toBe("short text");
        const long = "word ".repeat(100);
        const s = summarize(long);
        expect(s.endsWith("...")).toBe(true);
        expect(s.length).toBe(203);
    });
    it("counts words, treating blank text as zero", () => {
        expect(countWords("")).toBe(0);
        expect(countWords("   \n ")).toBe(0);
        expect(countWords(" one two\nthree ")).toBe(3);
    });
    it("builds page content with markers or falls back to plain text", () => {
        const pages = [{ text: "A" }, { text: "B" }];
        expect(buildPageContent(pages, "AB", true)).toBe("## Page 1\n\nA\n\n## Page 2\n\nB");
        expect(buildPageContent(pages, "AB", false)).toBe("AB");
        expect(buildPageContent([], "plain", true)).toBe("plain");
    });
    it("formats status with correct pluralization", () => {
        expect(formatStatus(1, 3)).toContain("1 file ");
        expect(formatStatus(2, 3)).toContain("2 files");
    });
});

describe("parseLiteParseOutput", () => {
    it("maps a well-formed document", () => {
        const r = parseLiteParseOutput(JSON.stringify({
            text: "Hello world",
            pages: [{ text: "Hello" }, { text: "world" }],
            metadata: { title: "T", author: "A", created: "2020-01-01", language: "en" },
            hasTables: true,
            averageConfidence: 0.8,
        }));
        expect(r.text).toBe("Hello world");
        expect(r.pages).toHaveLength(2);
        expect(r.metadata).toMatchObject({ pageCount: 2, detectedTitle: "T", author: "A", created: "2020-01-01", language: "en", hasTables: true, confidence: 0.8 });
    });
    it("derives text from pages when the top-level text is missing", () => {
        const r = parseLiteParseOutput(JSON.stringify({ pages: [{ text: "a" }, { text: "b" }] }));
        expect(r.text).toBe("a\n\nb");
    });
    it("tolerates wrong field types", () => {
        const r = parseLiteParseOutput(JSON.stringify({ text: 5, pages: "no", metadata: [], averageConfidence: "high", hasTables: "yes" }));
        expect(r.text).toBe("");
        expect(r.pages).toEqual([]);
        expect(r.metadata.confidence).toBe(1);
        expect(r.metadata.hasTables).toBe(false);
    });
    it("handles the real lit 1.x shape: pages only, per-item confidence", () => {
        const r = parseLiteParseOutput(JSON.stringify({
            pages: [{ page: 1, text: "Hello", textItems: [{ text: "Hello", confidence: 1 }, { text: "x", confidence: 0.5 }] }],
        }));
        expect(r.text).toBe("Hello");
        expect(r.metadata.pageCount).toBe(1);
        expect(r.metadata.confidence).toBeCloseTo(0.75);
    });
    it("clamps confidence to 0..1", () => {
        expect(parseLiteParseOutput('{"averageConfidence": 7}').metadata.confidence).toBe(1);
        expect(parseLiteParseOutput('{"averageConfidence": -2}').metadata.confidence).toBe(0);
    });
    it("rejects empty, corrupt and non-object output with readable errors", () => {
        expect(() => parseLiteParseOutput("")).toThrow(/no output/);
        expect(() => parseLiteParseOutput("   \n")).toThrow(/no output/);
        expect(() => parseLiteParseOutput("{not json")).toThrow(/not valid JSON/);
        expect(() => parseLiteParseOutput("[1,2]")).toThrow(/unexpected JSON shape/);
        expect(() => parseLiteParseOutput("null")).toThrow(/unexpected JSON shape/);
    });
});

describe("OCR language validation", () => {
    it("accepts tesseract codes", () => {
        for (const l of ["eng", "fra", "chi_sim", "eng+deu", "srp_latn"]) expect(isValidOcrLanguage(l)).toBe(true);
    });
    it("rejects shell metacharacters and junk", () => {
        for (const l of ["", "en", "eng; rm -rf /", "$(id)", "eng deu", "eng+", "a".repeat(100)]) expect(isValidOcrLanguage(l)).toBe(false);
    });
});

describe("buildLiteParseArgs", () => {
    it("passes the path as a single argument, untouched", () => {
        const evil = 'my "file" $(touch pwned).pdf';
        const args = buildLiteParseArgs(evil, { enableOCR: true, ocrLanguage: "eng" });
        expect(args).toEqual(["parse", evil, "--format", "json", "--quiet", "--ocr-language", "eng"]);
    });
    it("uses --no-ocr (and no language) when OCR is disabled", () => {
        expect(buildLiteParseArgs("a.pdf", { enableOCR: false, ocrLanguage: "eng" })).toEqual(["parse", "a.pdf", "--format", "json", "--quiet", "--no-ocr"]);
    });
    it("replaces an invalid language with the default", () => {
        const args = buildLiteParseArgs("a.pdf", { enableOCR: true, ocrLanguage: "x; y" });
        expect(args).toContain("eng");
        expect(args.join(" ")).not.toContain(";");
    });
});

describe("checkFileSize", () => {
    it("rejects empty and oversized files", () => {
        expect(checkFileSize(0, 10)).toMatchObject({ ok: false });
        expect(checkFileSize(NaN, 10)).toMatchObject({ ok: false });
        const big = checkFileSize(11 * 1024 * 1024, 10);
        expect(big.ok).toBe(false);
        if (!big.ok) expect(big.reason).toContain("10 MB");
    });
    it("accepts files within the limit, including exactly at it", () => {
        expect(checkFileSize(1, 10)).toEqual({ ok: true });
        expect(checkFileSize(10 * 1024 * 1024, 10)).toEqual({ ok: true });
    });
});

describe("sanitizeSettings", () => {
    it("returns defaults for null, arrays and garbage", () => {
        expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
        expect(sanitizeSettings([1, 2])).toEqual(DEFAULT_SETTINGS);
        expect(sanitizeSettings("x")).toEqual(DEFAULT_SETTINGS);
    });
    it("keeps valid values and migrates old data missing new keys", () => {
        const s = sanitizeSettings({ enableOCR: false, ocrLanguage: "fra", defaultOutputFolder: "out" });
        expect(s.enableOCR).toBe(false);
        expect(s.ocrLanguage).toBe("fra");
        expect(s.defaultOutputFolder).toBe("out");
        expect(s.timeoutSeconds).toBe(DEFAULT_SETTINGS.timeoutSeconds);
        expect(s.disableAnimations).toBe(false);
    });
    it("drops wrong-typed and out-of-range values", () => {
        const s = sanitizeSettings({ enableOCR: "yes", ocrLanguage: "$(id)", maxFileSizeMb: -5, timeoutSeconds: 1e9, liteParsePath: "  " });
        expect(s.enableOCR).toBe(DEFAULT_SETTINGS.enableOCR);
        expect(s.ocrLanguage).toBe("eng");
        expect(s.maxFileSizeMb).toBe(1);
        expect(s.timeoutSeconds).toBe(3600);
        expect(s.liteParsePath).toBe("lit");
    });
});

describe("buildNoteContent", () => {
    const source = { name: "Q1 Report.pdf", path: "inbox/Q1 Report.pdf", basename: "Q1 Report", extension: "pdf" };
    const result = parseLiteParseOutput(JSON.stringify({ text: "Body text here", pages: [{ text: "Body text here" }], metadata: { title: 'Q1: "Plan"' } }));
    const now = new Date("2026-01-02T03:04:05.000Z");

    it("produces well-formed frontmatter and a heading", () => {
        const { content, fields } = buildNoteContent(source, result, "Body text here", { enableOCR: true }, now);
        expect(fields.title).toBe("Q1 Plan");
        expect(fields.wordCount).toBe(3);
        const lines = content.split("\n");
        expect(lines[0]).toBe("---");
        expect(content).toContain('title: "Q1 Plan"');
        expect(content).toContain('source_path: "inbox/Q1 Report.pdf"');
        expect(content).toContain('original_file_link: "[[inbox/Q1 Report.pdf]]"');
        expect(content).toContain('parsed_at: "2026-01-02T03:04:05.000Z"');
        expect(content).toContain("page_count: 1");
        expect(content).toContain("has_ocr: true");
        expect(content).toContain("\n---\n\n# Q1 Plan\n\nBody text here");
    });
    it("falls back to the file name when the detected title sanitizes to nothing", () => {
        const r = parseLiteParseOutput(JSON.stringify({ text: "x", metadata: { title: "///" } }));
        expect(buildNoteContent(source, r, "x", { enableOCR: false }, now).fields.title).toBe("Q1 Report");
    });
    it("cannot be broken out of the frontmatter by hostile metadata", () => {
        const r = parseLiteParseOutput(JSON.stringify({ text: "x", metadata: { title: "a\n---\nevil: true" } }));
        const { content } = buildNoteContent(source, r, "x", { enableOCR: false }, now);
        const fm = content.split("\n---\n")[0];
        expect(fm.split("\n").filter((l) => l === "---")).toHaveLength(1);
    });
});
