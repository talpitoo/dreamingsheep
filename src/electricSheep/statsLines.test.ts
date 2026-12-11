import { describe, expect, it } from "vitest"
import { FEW_DREAMS, SOME_DREAMS, statsSheepLines } from "./statsLines"
import { STATS_COPY } from "./copy"

const base = {
  count: 50,
  range: "month" as const,
  filtersActive: false,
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
  it("some: patterns are starting to show, said of the whole journal only", () => {
    const all = { ...base, range: "all" as const }
    expect(statsSheepLines({ ...all, count: FEW_DREAMS }).line).toBe(STATS_COPY.some)
    expect(statsSheepLines({ ...all, count: SOME_DREAMS - 1 }).line).toBe(STATS_COPY.some)
  })
  it("some dreams in a narrower range or behind a filter: no line, the journal may be a full one", () => {
    for (const range of ["day", "week", "month", "custom"] as const) {
      expect(statsSheepLines({ ...base, count: FEW_DREAMS, range }).line).toBeNull()
      expect(statsSheepLines({ ...base, count: SOME_DREAMS - 1, range }).line).toBeNull()
    }
    expect(
      statsSheepLines({ ...base, count: FEW_DREAMS, range: "all", filtersActive: true }).line
    ).toBeNull()
  })
  it("plenty: no fixed line, the sheep starts with a tip of the tour instead", () => {
    expect(statsSheepLines({ ...base, count: SOME_DREAMS }).line).toBeNull()
    expect(
      statsSheepLines({ ...base, count: 500, range: "day", filtersActive: true }).line
    ).toBeNull()
  })
})
