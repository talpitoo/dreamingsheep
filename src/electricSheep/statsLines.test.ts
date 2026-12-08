import { describe, expect, it } from "vitest"
import { FEW_DREAMS, SOME_DREAMS, pickPlentyLine, plentyLines, statsSheepLines } from "./statsLines"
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
  it("plenty: no fixed line, the sheep picks one of plentyLines instead", () => {
    expect(statsSheepLines({ ...base, count: SOME_DREAMS }).line).toBeNull()
    expect(
      statsSheepLines({ ...base, count: 500, range: "day", filtersActive: true }).line
    ).toBeNull()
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

describe("plentyLines", () => {
  const off = { advancedCharting: false, trackSleepingTime: false }
  it("the plenty lines and the did-you-know tips", () => {
    expect(plentyLines(off)).toEqual([...STATS_COPY.plenty, ...STATS_COPY.didYouKnow])
  })
  it("a tip about a setting's own control only while that setting is on", () => {
    expect(plentyLines(off)).not.toContain(STATS_COPY.didYouKnowAdvancedCharting)
    expect(plentyLines(off)).not.toContain(STATS_COPY.didYouKnowSleepTracking)
    expect(plentyLines({ ...off, advancedCharting: true })).toContain(
      STATS_COPY.didYouKnowAdvancedCharting
    )
    expect(plentyLines({ ...off, trackSleepingTime: true })).toContain(
      STATS_COPY.didYouKnowSleepTracking
    )
  })
})

describe("pickPlentyLine", () => {
  const pool = ["a", "b", "c"]
  it("spreads the random number over the pool", () => {
    expect(pickPlentyLine(pool, null, 0)).toBe("a")
    expect(pickPlentyLine(pool, null, 0.5)).toBe("b")
    expect(pickPlentyLine(pool, null, 0.999)).toBe("c")
  })
  it("never the line shown just before", () => {
    expect(pickPlentyLine(pool, "a", 0)).toBe("b")
    expect(pickPlentyLine(pool, "a", 0.999)).toBe("c")
    for (const random of [0, 0.25, 0.5, 0.75, 0.999]) {
      expect(pickPlentyLine(pool, "b", random)).not.toBe("b")
    }
  })
  it("a line no longer in the pool skips nothing", () => {
    expect(pickPlentyLine(pool, "z", 0.999)).toBe("c")
  })
  it("a pool of one gives that one, even again", () => {
    expect(pickPlentyLine(["a"], "a", 0.5)).toBe("a")
  })
})
