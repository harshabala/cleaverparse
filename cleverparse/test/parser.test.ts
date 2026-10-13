import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, CleverParseSettings } from "../src/core";
import { parseDocumentWithLiteParse, ParseAbortedError } from "../src/parser";

// These tests run the real child-process path against small fake `lit` scripts.
const posix = process.platform !== "win32";
const d = posix ? describe : describe.skip;

d("parseDocumentWithLiteParse (fake lit)", () => {
    let dir: string;

    beforeAll(() => {
        dir = mkdtempSync(join(tmpdir(), "cleverparse-test-"));
    });
    afterAll(() => rmSync(dir, { recursive: true, force: true }));

    function fakeLit(name: string, body: string, settings: Partial<CleverParseSettings> = {}): CleverParseSettings {
        const path = join(dir, name);
        writeFileSync(path, `#!/bin/sh\n${body}\n`);
        chmodSync(path, 0o755);
        return { ...DEFAULT_SETTINGS, liteParsePath: path, timeoutSeconds: 5, ...settings };
    }

    it("parses valid JSON output", async () => {
        const s = fakeLit("ok", `[ "$1" = "--version" ] && echo "lit 9.9.9" && exit 0
echo '{"text":"hello","pages":[{"text":"hello"}],"metadata":{"title":"Doc"}}'`);
        const r = await parseDocumentWithLiteParse("/some/file.pdf", s);
        expect(r.text).toBe("hello");
        expect(r.metadata.detectedTitle).toBe("Doc");
    });

    it("passes hostile file names as a single literal argument (no shell injection)", async () => {
        const marker = join(dir, "pwned");
        const argsFile = join(dir, "args.txt");
        const s = fakeLit("args", `[ "$1" = "--version" ] && echo v && exit 0
printf '%s' "$2" > "${argsFile}"
echo '{"text":"x"}'`);
        const evil = `/tmp/a"; touch ${marker}; echo ".pdf`;
        await parseDocumentWithLiteParse(evil, s);
        expect(readFileSync(argsFile, "utf8")).toBe(evil);
        expect(() => readFileSync(marker)).toThrow();
    });

    it("surfaces a clear error for empty output", async () => {
        const s = fakeLit("empty", `[ "$1" = "--version" ] && echo v && exit 0\nexit 0`);
        await expect(parseDocumentWithLiteParse("/f.pdf", s)).rejects.toThrow(/no output/);
    });

    it("surfaces a clear error for corrupt output", async () => {
        const s = fakeLit("corrupt", `[ "$1" = "--version" ] && echo v && exit 0\necho 'not json at all'`);
        await expect(parseDocumentWithLiteParse("/f.pdf", s)).rejects.toThrow(/not valid JSON/);
    });

    it("includes stderr detail when the process fails, after one retry", async () => {
        const counter = join(dir, "count");
        writeFileSync(counter, "");
        const s = fakeLit("fail", `[ "$1" = "--version" ] && echo v && exit 0
echo x >> "${counter}"
echo "boom: bad pdf" >&2
exit 3`);
        await expect(parseDocumentWithLiteParse("/f.pdf", s)).rejects.toThrow(/boom: bad pdf/);
        expect(readFileSync(counter, "utf8").trim().split("\n")).toHaveLength(2);
    });

    it("times out and does not retry", async () => {
        const s = fakeLit("slow", `[ "$1" = "--version" ] && echo v && exit 0\nsleep 10`, { timeoutSeconds: 1 });
        const start = Date.now();
        await expect(parseDocumentWithLiteParse("/f.pdf", s)).rejects.toThrow(/timed out/);
        expect(Date.now() - start).toBeLessThan(4000);
    }, 15000);

    it("stops promptly when aborted", async () => {
        const s = fakeLit("abortable", `[ "$1" = "--version" ] && echo v && exit 0\nsleep 10`);
        const controller = new AbortController();
        const p = parseDocumentWithLiteParse("/f.pdf", s, controller.signal);
        setTimeout(() => controller.abort(), 300);
        await expect(p).rejects.toBeInstanceOf(ParseAbortedError);
    }, 10000);
});
