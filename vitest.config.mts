import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // Loads .env.development.local (DATABASE_URL etc.) for the database tests.
    // Without it, the database tests are skipped instead of failing.
    env: loadEnv(mode === "test" ? "development" : mode, process.cwd(), ""),
  },
}));
