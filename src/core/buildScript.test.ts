import { readFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"

// The deploy (.github/workflows/deploy.yml) is `yarn install`, `yarn build`, restart, and
// `yarn install` regenerates the Prisma client only when `@prisma/client` itself is installed
// anew. So the build does it. Without that, a release whose migration drops or renames a column
// leaves the server on a client that still selects the old columns: every query on that table
// fails the moment the migration runs (the dream copilot release drops two, 2026-12).
describe("the build script", () => {
  it("regenerates the Prisma client before it builds", () => {
    const { scripts } = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8"))
    expect(scripts.build).toMatch(/^prisma generate && .* && next build$/)
  })
})
