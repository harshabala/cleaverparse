import { describe, it, expect } from "vitest";
import { FileSystemAdapter } from "obsidian";
import { getAbsolutePath, isSupportedFile } from "../src/utils";

describe("isSupportedFile", () => {
    it("accepts documents and images in any case", () => {
        expect(isSupportedFile("a.PDF")).toBe(true);
        expect(isSupportedFile("deck.pptx")).toBe(true);
        expect(isSupportedFile("scan.jpeg")).toBe(true);
    });

    it("rejects notes and unknown types", () => {
        expect(isSupportedFile("note.md")).toBe(false);
        expect(isSupportedFile("noextension")).toBe(false);
    });
});

describe("getAbsolutePath", () => {
    it("keeps the leading slash of the vault path", () => {
        const app = { vault: { adapter: new FileSystemAdapter() } } as never;
        expect(getAbsolutePath(app, "_inbox/a.pdf")).toBe("/vault/_inbox/a.pdf");
    });

    it("refuses non-filesystem vaults", () => {
        const app = { vault: { adapter: {} } } as never;
        expect(() => getAbsolutePath(app, "a.pdf")).toThrow(/desktop/);
    });
});
