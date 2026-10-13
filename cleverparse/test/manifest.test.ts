import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PLUGIN_VERSION } from "../src/core";

const root = join(__dirname, "..");
const json = (f: string) => JSON.parse(readFileSync(join(root, f), "utf8")) as Record<string, string | boolean>;

describe("release metadata", () => {
    const manifest = json("manifest.json");
    const pkg = json("package.json");
    const versions = json("versions.json");

    it("has the fields Obsidian requires", () => {
        for (const k of ["id", "name", "version", "minAppVersion", "description", "author"]) {
            expect(typeof manifest[k]).toBe("string");
            expect((manifest[k] as string).length).toBeGreaterThan(0);
        }
        expect(manifest.id).toMatch(/^[a-z0-9-]+$/);
        expect(manifest.id).not.toContain("obsidian");
    });
    it("is desktop-only because it spawns a local process", () => {
        expect(manifest.isDesktopOnly).toBe(true);
    });
    it("has no placeholders in the author URL", () => {
        expect(manifest.authorUrl).toBe("https://github.com/harshabala");
    });
    it("keeps manifest, package.json, versions.json and code in sync", () => {
        expect(manifest.version).toBe(pkg.version);
        expect(PLUGIN_VERSION).toBe(manifest.version);
        expect(versions[manifest.version as string]).toBe(manifest.minAppVersion);
    });
});
