import { describe, it, expect } from "vitest";
import { buildNoteBody, buildProperties, renderFrontmatter, targetNotePath, mergeProperties } from "../src/markdown";
import { mapLiteParseOutput } from "../src/parser";
import { DEFAULT_SETTINGS } from "../src/settings";

const source = { name: "Report Q1.pdf", basename: "Report Q1", extension: "pdf", path: "_inbox/docs/Report Q1.pdf" };
const result = mapLiteParseOutput({
    pages: [
        { page: 1, text: "First page text", textItems: [{ confidence: 0.9, fontName: "OCR" }] },
        { page: 2, text: "Second page", textItems: [{ confidence: 0.7, fontName: "OCR" }] },
    ],
});
const now = new Date("2026-10-19T10:00:00Z");

describe("buildProperties", () => {
    const props = buildProperties(source, result, DEFAULT_SETTINGS, "1.2.3", now);

    it("writes the core Bases columns", () => {
        expect(props).toMatchObject({
            title: "Report Q1",
            source_file: "Report Q1.pdf",
            source_path: "_inbox/docs/Report Q1.pdf",
            parsed_at: "2026-10-19T10:00:00.000Z",
            cleverparse_version: "1.2.3",
            tags: ["cleverparse", "parsed"],
            file_type: "pdf",
            page_count: 2,
            word_count: 5,
            has_ocr: true,
        });
    });

    it("includes smart properties when enabled", () => {
        expect(props.confidence_score).toBe(0.8);
    });

    it("omits smart properties when disabled", () => {
        const off = buildProperties(source, result, { ...DEFAULT_SETTINGS, enableSmartProperties: false }, "1", now);
        expect(off).not.toHaveProperty("confidence_score");
    });

    it("does not invent values LiteParse did not return", () => {
        expect(props).not.toHaveProperty("document_author");
        expect(props).not.toHaveProperty("has_tables");
    });

    it("counts zero words for an empty document", () => {
        const empty = mapLiteParseOutput({ pages: [{ page: 1, text: "  " }] });
        expect(buildProperties(source, empty, DEFAULT_SETTINGS, "1", now).word_count).toBe(0);
    });

    it("strips characters that are invalid in titles", () => {
        const odd = { ...source, basename: 'a/b:c*"d"' };
        expect(buildProperties(odd, result, DEFAULT_SETTINGS, "1", now).title).toBe("abcd");
    });
});

describe("renderFrontmatter", () => {
    it("produces YAML that survives quotes, colons and newlines", () => {
        const yaml = renderFrontmatter({ title: 'He said: "hi"', n: 3, ok: false, tags: ["a", "b"] });
        expect(yaml).toBe('---\ntitle: "He said: \\"hi\\""\nn: 3\nok: false\ntags: ["a","b"]\n---\n');
    });
});

describe("buildNoteBody", () => {
    it("adds page markers separated by rules", () => {
        expect(buildNoteBody("T", result, DEFAULT_SETTINGS)).toBe(
            "# T\n\n## Page 1\n\nFirst page text\n\n---\n\n## Page 2\n\nSecond page\n"
        );
    });

    it("joins pages without markers when disabled", () => {
        expect(buildNoteBody("T", result, { ...DEFAULT_SETTINGS, insertPageMarkers: false })).toBe(
            "# T\n\nFirst page text\n\nSecond page\n"
        );
    });
});

describe("mergeProperties", () => {
    it("keeps user properties and user tags", () => {
        const fm: Record<string, unknown> = { rating: 5, tags: ["reading"], title: "Old" };
        mergeProperties(fm, { title: "New", tags: ["cleverparse", "parsed"] });
        expect(fm).toEqual({ rating: 5, title: "New", tags: ["reading", "cleverparse", "parsed"] });
    });

    it("handles a single-string tags value", () => {
        const fm: Record<string, unknown> = { tags: "reading" };
        mergeProperties(fm, { tags: ["cleverparse"] });
        expect(fm.tags).toEqual(["reading", "cleverparse"]);
    });
});

describe("targetNotePath", () => {
    it("puts the note in the output folder", () => {
        expect(targetNotePath("_parsed/docs/", source)).toBe("_parsed/docs/Report Q1.md");
    });

    it("falls back to the default folder", () => {
        expect(targetNotePath("  ", source)).toBe("_parsed/docs/Report Q1.md");
    });
});
