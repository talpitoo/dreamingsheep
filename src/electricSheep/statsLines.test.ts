import { describe, expect, it } from "vitest"
import { FEW_DREAMS, SOME_DREAMS, statsSheepLines } from "./statsLines"
import { STATS_COPY } from "./copy"

const base = {
  count: 50,
  range: "month" as const,
  filtersActive: false,
  advancedCharting: true,
  trackSleepingTime: true,
}

describe("statsSheepLines", () => {
  it("no dreams: the filters, the range, or the journal is empty", () => {
    expect(statsSheepLines({ ...base, count: 0, filtersActive: true }).line).toBe(
      STATS_COPY.noneFiltered
    )
    expect(statsSheepLines({ ...base, count: 0 }).line).toBe(STATS_COPY.noneInRange)
    expect(statsSheepLines({ ...base, count: 0, range: "all" }).line).toBe(STATS_COPY.noneAtAll)
  })
  it("a handful: loosen the filters, widen a day or week, or log more", () => {
    const few = FEW_DREAMS - 1
    expect(statsSheepLines({ ...base, count: few, filtersActive: true }).line).toBe(
      STATS_COPY.fewFiltered
    )
    expect(statsSheepLines({ ...base, count: few, range: "day" }).line).toBe(STATS_COPY.fewNarrow)
    expect(statsSheepLines({ ...base, count: few, range: "week" }).line).toBe(STATS_COPY.fewNarrow)
    expect(statsSheepLines({ ...base, count: few }).line).toBe(STATS_COPY.few)
    expect(statsSheepLines({ ...base, count: 1, range: "all" }).line).toBe(STATS_COPY.few)
  })
  it("some: patterns are starting to show", () => {
    expect(statsSheepLines({ ...base, count: FEW_DREAMS }).line).toBe(STATS_COPY.some)
    expect(statsSheepLines({ ...base, count: SOME_DREAMS - 1 }).line).toBe(STATS_COPY.some)
  })
  it("plenty: a fun line, the same one for the same count", () => {
    const line = statsSheepLines({ ...base, count: SOME_DREAMS }).line
    expect(STATS_COPY.plenty).toContain(line)
    expect(statsSheepLines({ ...base, count: SOME_DREAMS }).line).toBe(line)
    const lines = new Set(
      [0, 1, 2].map((i) => statsSheepLines({ ...base, count: SOME_DREAMS + i }).line)
    )
    expect(lines.size).toBe(STATS_COPY.plenty.length)
  })
  it("the tip: advanced charting first, then bedtime tracking, then none", () => {
    expect(statsSheepLines({ ...base, advancedCharting: false }).tip).toBe("advancedCharting")
    expect(
      statsSheepLines({ ...base, advancedCharting: false, trackSleepingTime: false }).tip
    ).toBe("advancedCharting")
    expect(statsSheepLines({ ...base, trackSleepingTime: false }).tip).toBe("sleepTracking")
    expect(statsSheepLines(base).tip).toBeNull()
  })
})
