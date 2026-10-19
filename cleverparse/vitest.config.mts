import { defineConfig } from "vitest/config";
import { fileURLToPath } from "url";

export default defineConfig({
    resolve: {
        // The real "obsidian" package ships types only; tests use a small stub.
        alias: { obsidian: fileURLToPath(new URL("./test/obsidian-stub.ts", import.meta.url)) },
    },
    test: { include: ["test/**/*.test.ts"] },
});
