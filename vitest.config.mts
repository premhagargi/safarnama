import { configDefaults, defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    exclude: [...configDefaults.exclude, "apps/**", "packages/**"],
    testTimeout: 20000,
    setupFiles: ["./tests/setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "@passport": path.resolve(import.meta.dirname, "./packages/passport-scanner/src"),
    },
  },
});
