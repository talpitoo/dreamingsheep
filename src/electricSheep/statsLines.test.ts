import { describe, expect, it } from "vitest"
import {
  FEW_DREAMS,
  OFFLINE_TIP,
  SOME_DREAMS,
  lineText,
  pickPlentyLine,
  plentyLines,
  statsSheepLines,
} from "./statsLines"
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
  it("some: patterns are starting to show, said of the whole journal only", () => {
    const all = { ...base, range: "all" as const }
    expect(statsSheepLines({ ...all, count: FEW_DREAMS }).line).toBe(STATS_COPY.some)
    expect(statsSheepLines({ ...all, count: SOME_DREAMS - 1 }).line).toBe(STATS_COPY.some)
  })
  it("some dreams in a narrower range or behind a filter: a tip, the journal may be a full one", () => {
    for (const range of ["day", "week", "month", "custom"] as const) {
      expect(statsSheepLines({ ...base, count: FEW_DREAMS, range }).line).toBeNull()
      expect(statsSheepLines({ ...base, count: SOME_DREAMS - 1, range }).line).toBeNull()
    }
    expect(
      statsSheepLines({ ...base, count: FEW_DREAMS, range: "all", filtersActive: true }).line
    ).toBeNull()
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
  it("the did-you-know tips only, the one about the home screen with a link to its post", () => {
    expect(plentyLines(off)).toEqual([...STATS_COPY.didYouKnow, OFFLINE_TIP])
    expect(OFFLINE_TIP.href).toEqual({ pathname: "/blog/use-case-four-dreaming-offline" })
    expect(OFFLINE_TIP.link).toBe(STATS_COPY.didYouKnowOffline.link)
  })
  it("the same linked tip every time, so the one shown just before can be skipped", () => {
    const linked = plentyLines(off).filter((line) => typeof line !== "string")
    expect(linked).toEqual([OFFLINE_TIP])
    expect(linked[0]).toBe(OFFLINE_TIP)
    expect(pickPlentyLine([OFFLINE_TIP, "b"], OFFLINE_TIP, 0)).toBe("b")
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

describe("lineText", () => {
  it("a plain line as it is, a linked one as it reads", () => {
    expect(lineText("baa.")).toBe("baa.")
    expect(lineText(OFFLINE_TIP)).toBe(
      STATS_COPY.didYouKnowOffline.before +
        STATS_COPY.didYouKnowOffline.link +
        STATS_COPY.didYouKnowOffline.after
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
