import { defineConfig } from "vitest/config";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: [
      { find: "@/lib", replacement: path.resolve(__dirname, "./lib") },
      { find: "@/db", replacement: path.resolve(__dirname, "./db") },
      { find: "@/emails", replacement: path.resolve(__dirname, "./emails") },
      { find: "@", replacement: path.resolve(__dirname, "./src") },
    ],
  },
});
