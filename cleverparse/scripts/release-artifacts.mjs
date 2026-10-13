// Assembles the three files Obsidian needs (main.js, manifest.json, styles.css)
// into ./release after validating that versions agree. It does NOT tag, publish
// or upload anything.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => JSON.parse(readFileSync(join(root, f), "utf8"));

const pkg = read("package.json");
const manifest = read("manifest.json");
const versions = read("versions.json");

const errors = [];
if (manifest.version !== pkg.version) errors.push(`manifest.json version ${manifest.version} != package.json version ${pkg.version}`);
if (versions[manifest.version] !== manifest.minAppVersion) errors.push(`versions.json must map ${manifest.version} -> ${manifest.minAppVersion}`);
if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) errors.push("version must be x.y.z");
if (/YOURUSERNAME/.test(JSON.stringify(manifest))) errors.push("manifest.json still contains a placeholder");
for (const f of ["main.js", "styles.css", "manifest.json"]) {
    if (!existsSync(join(root, f))) errors.push(`${f} is missing (run "npm run build" first)`);
}
if (errors.length) {
    console.error("Release check failed:\n- " + errors.join("\n- "));
    process.exit(1);
}

const out = join(root, "release");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ["main.js", "manifest.json", "styles.css"]) copyFileSync(join(root, f), join(out, f));
console.log(`Release files for v${manifest.version} written to cleverparse/release/ (main.js, manifest.json, styles.css).`);
