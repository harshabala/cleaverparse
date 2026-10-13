import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
    globalIgnores(["main.js", "release/**", "node_modules/**", "scripts/**", "esbuild.config.mjs"]),
    ...obsidianmd.configs.recommended,
    {
        languageOptions: {
            parserOptions: {
                projectService: {
                    allowDefaultProject: ["eslint.config.*"],
                },
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            "obsidianmd/ui/sentence-case": ["warn", {
                brands: ["CleverParse", "LiteParse", "Templater", "Tesseract", "Bases", "Obsidian", "Office"],
                acronyms: ["OCR", "PDF", "JSON", "MB"],
                ignoreWords: ["lit", "eng", "fra", "chi_sim", "deu"],
                ignoreRegex: ["^lit$", "^eng$"],
            }],
        },
    },
    {
        // The declarative settings API (getSettingDefinitions) needs Obsidian 1.13+, but
        // manifest.json minAppVersion is 1.7.2, so the imperative display() API is required.
        files: ["src/settings.ts"],
        rules: {
            "obsidianmd/settings-tab/prefer-setting-definitions": "off",
            "@typescript-eslint/no-deprecated": "off",
        },
    },
    {
        // Tests run under Node, where `window` does not exist.
        files: ["test/**/*.ts"],
        rules: {
            "obsidianmd/prefer-window-timers": "off",
        },
    },
]);
