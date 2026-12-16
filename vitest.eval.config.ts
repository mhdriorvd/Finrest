import { defineConfig } from "vitest/config";
import path from "node:path";

// Accuracy check against real models. Uses Workers AI quota, so it never runs with `npm test`.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  test: {
    environment: "node",
    include: ["tests/eval/**/*.eval.ts"],
    globals: false,
    testTimeout: 1_800_000,
  },
});
