import { fileURLToPath } from "url"
import { defineConfig } from "vitest/config"

// E2E tests: drive the real app in headless Chromium (puppeteer).
// Prerequisites: `ELECTRIC_SHEEP_STUB=1 ELECTRIC_SHEEP_DAILY_LIMIT=1000 npm run dev` running
// (localhost:3000 by default, override with E2E_BASE_URL) against a locally seeded DB
// (`npm run db:seed`). The two variables keep the electric sheep on its placeholder (no fixture
// dream reaches Anthropic) and above the 20-a-day limit.
export default defineConfig({
  resolve: {
    alias: {
      src: fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["test/e2e/**/*.e2e.test.ts"],
    environment: "node",
    testTimeout: 120_000,
    hookTimeout: 120_000,
    // one spec file at a time — the flows share the same user/session state
    fileParallelism: false,
  },
})
