import js from "@eslint/js";
import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";

export default [
    { ignores: ["main.js", "node_modules/**"] },
    js.configs.recommended,
    ...tsPlugin.configs["flat/recommended"],
    {
        files: ["**/*.ts", "**/*.mts"],
        languageOptions: { parser: tsParser, sourceType: "module" },
        rules: {
            "no-undef": "off", // TypeScript checks this
            "@typescript-eslint/no-unused-vars": ["error", { args: "none" }],
        },
    },
    {
        files: ["*.mjs"],
        languageOptions: { globals: { process: "readonly" } },
    },
];
