import { describe, expect, it } from "vitest"
import { dreamDayAroundParams, dreamDayOf } from "./dreamDays"

describe("dreamDays", () => {
  it("looks before the day's first moment, newest first, for one dream", () => {
    // the day summer time starts in Budapest: it begins at +01:00
    expect(dreamDayAroundParams("2026-03-29", "before", "Europe/Budapest")).toEqual({
      where: { dreamAt: { lt: new Date("2026-03-28T23:00:00.000Z") } },
      orderBy: { dreamAt: "desc" },
      take: 1,
    })
  })

  it("looks from the next day's first moment, oldest first, for one dream", () => {
    // ... and the next one at +02:00: a 23-hour day
    expect(dreamDayAroundParams("2026-03-29", "after", "Europe/Budapest")).toEqual({
      where: { dreamAt: { gte: new Date("2026-03-29T22:00:00.000Z") } },
      orderBy: { dreamAt: "asc" },
      take: 1,
    })
  })

  it("keeps a 25-hour day whole when summer time ends", () => {
    const before = dreamDayAroundParams("2026-11-01", "before", "America/Los_Angeles")
    const after = dreamDayAroundParams("2026-11-01", "after", "America/Los_Angeles")
    expect(before.where.dreamAt).toEqual({ lt: new Date("2026-11-01T07:00:00.000Z") })
    expect(after.where.dreamAt).toEqual({ gte: new Date("2026-11-02T08:00:00.000Z") })
  })

  it("names the day a dream belongs to in the dreamer's zone", () => {
    const dreamAt = new Date("2026-03-29T22:30:00.000Z")
    expect(dreamDayOf(dreamAt, "Europe/Budapest")).toBe("2026-03-30")
    expect(dreamDayOf(dreamAt, "America/Los_Angeles")).toBe("2026-03-29")
  })
})
