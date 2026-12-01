import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";

const p = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig({
  // Keep Vite's cache out of the working tree (some mounted folders refuse to
  // delete node_modules/.vite). Env-overridable because a cache folder left
  // behind by another user can be unwritable (EACCES on results.json).
  cacheDir: process.env.HEAT_VITE_CACHE || join(tmpdir(), "heat-vite-cache"),
  resolve: {
    alias: {
      "@heat/instrument-schema": p("./packages/instrument-schema/src/index.ts"),
      "@heat/output-schema": p("./packages/output-schema/src/index.ts"),
      "@heat/assessment-engine": p("./packages/assessment-engine/src/index.ts"),
      "@heat/chronicity-engine": p("./packages/chronicity-engine/src/index.ts")
    }
  },
  test: {
    include: ["packages/**/*.test.ts"],
    environment: "node"
  }
});
