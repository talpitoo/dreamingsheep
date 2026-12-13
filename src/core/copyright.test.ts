import { describe, expect, it } from "vitest"
import { copyrightLine, latestYear } from "src/core/copyright"

describe("the footer's copyright years", () => {
  it("says the years from 2023 to the one given", () => {
    expect(copyrightLine(2027)).toBe("© 2023-2027 dreamingsheep™")
  })

  // the pages are built once and served for a long time: on 1 January the browser's year moves
  // the line on, without a release; a clock that is behind (the visual suite freezes it in 2023)
  // never moves it back
  it("is the later of the build's year and the browser's", () => {
    expect(latestYear(2026, 2027)).toBe(2027)
    expect(latestYear(2026, 2023)).toBe(2026)
    expect(latestYear(2026, 2026)).toBe(2026)
  })
})
