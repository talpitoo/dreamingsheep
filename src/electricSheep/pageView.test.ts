import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MAX_VIEW_CARDS, MAX_VIEW_Q_CHARS } from "./conversation"
import { currentPageView, filtersInView, showInView } from "./pageView"

describe("the page in view, as the browser names it", () => {
  it("is nothing while nothing shows anything", () => {
    expect(currentPageView()).toEqual({})
  })

  it("is what every part of the page says, together", () => {
    const hide = [
      showInView("day", { day: "2026-12-03" }),
      showInView("cards", { dreams: [7, 8], card: { kind: "dream", id: 7 } }),
    ]
    expect(currentPageView()).toEqual({
      day: "2026-12-03",
      dreams: [7, 8],
      card: { kind: "dream", id: 7 },
    })
    hide.forEach((undo) => undo())
    expect(currentPageView()).toEqual({})
  })

  it("a part that shows again replaces what it said before", () => {
    const first = showInView("cards", { dreams: [7] })
    const second = showInView("cards", { dreams: [8, 9] })
    expect(currentPageView()).toEqual({ dreams: [8, 9] })
    // the page before goes away after the next one came: it takes only its own word back
    first()
    expect(currentPageView()).toEqual({ dreams: [8, 9] })
    second()
    expect(currentPageView()).toEqual({})
  })

  it("hands out a copy: what is sent cannot change what is shown", () => {
    const hide = showInView("cards", { dreams: [7] })
    currentPageView().dreams = [1, 2, 3]
    expect(currentPageView()).toEqual({ dreams: [7] })
    hide()
  })
})

describe("filtersInView: the filters of Search and Stats, as they are sent", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 10, 15, 30))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("no filter and no range is the whole journal", () => {
    expect(filtersInView({})).toEqual({ range: "all", bounds: null })
    expect(filtersInView({ q: "", favorite: "", time: [], mood: [], symbolIds: [] })).toEqual({
      range: "all",
      bounds: null,
    })
  })

  it("keeps the filters that are set, and cuts the stretch of time at the browser's own midnight", () => {
    const filters = filtersInView({
      q: "flying",
      favorite: "TRUE",
      time: ["NIGHT"],
      mood: [1, 5],
      recall: ["N_A"],
      type: ["LUCID"],
      symbolIds: [3, 4],
      range: "week",
    } as Parameters<typeof filtersInView>[0])
    expect(filters).toEqual({
      q: "flying",
      favorite: "TRUE",
      time: ["NIGHT"],
      mood: [1, 5],
      recall: ["N_A"],
      type: ["LUCID"],
      symbolIds: [3, 4],
      range: "week",
      bounds: {
        gte: new Date(2026, 11, 4).toISOString(),
        lte: new Date(2026, 11, 11).toISOString(),
      },
    })
  })

  it("a from–to window goes with its two days", () => {
    const custom = { from: "2026-11-01", to: "2026-11-30" }
    expect(filtersInView({ range: "custom", custom })).toEqual({
      range: "custom",
      custom,
      bounds: {
        gte: new Date(2026, 10, 1).toISOString(),
        lte: new Date(2026, 11, 1).toISOString(),
      },
    })
  })

  it("an unfinished from–to window is what the page shows meanwhile: the default range", () => {
    const filters = filtersInView({ range: "custom", custom: { from: "2026-11-01", to: "" } })!
    expect(filters.range).toBe("month")
    expect(filters.custom).toBeUndefined()
    expect(filters.bounds?.lte).toBe(new Date(2026, 11, 11).toISOString())
  })

  // An address typed by hand can hold anything, and the page asks with what it holds
  // (buildDreamSearchWhere): the filters said are the ones the page shows, or none at all
  it("says a favorite as the page reads it: any other word than TRUE is not a favorite", () => {
    expect(filtersInView({ favorite: "TRUE" })?.favorite).toBe("TRUE")
    expect(filtersInView({ favorite: "FALSE" })?.favorite).toBe("FALSE")
    expect(filtersInView({ favorite: "false" })?.favorite).toBe("FALSE")
    expect(filtersInView({ favorite: "maybe" })?.favorite).toBe("FALSE")
    expect(filtersInView({ favorite: "" })).not.toHaveProperty("favorite")
    expect(filtersInView({})).not.toHaveProperty("favorite")
  })

  it("a mood that is none cannot be said: the page looks for it all the same", () => {
    expect(filtersInView({ mood: [3, 5] })?.mood).toEqual([3, 5])
    expect(filtersInView({ mood: [7] })).toBeNull()
    expect(filtersInView({ mood: [NaN, 3] })).toBeNull()
    expect(filtersInView({ mood: [2.5] })).toBeNull()
  })

  // The server counts with the filters it is sent. Cut short they would be another search than
  // the page shows, and its count another count: filters that cannot be sent whole are not sent.
  it("filters too long to send are not sent at all", () => {
    expect(filtersInView({ q: "q".repeat(MAX_VIEW_Q_CHARS + 1) })).toBeNull()
    expect(filtersInView({ q: "q".repeat(MAX_VIEW_Q_CHARS) })?.q).toHaveLength(MAX_VIEW_Q_CHARS)
    const many = Array.from({ length: MAX_VIEW_CARDS + 1 }, (_, i) => i + 1)
    expect(filtersInView({ symbolIds: many })).toBeNull()
    expect(filtersInView({ symbolIds: many.slice(1) })?.symbolIds).toHaveLength(MAX_VIEW_CARDS)
    // an id no symbol can have (?symbols=99999999999)
    expect(filtersInView({ symbolIds: [3, 99_999_999_999] })).toBeNull()
    expect(filtersInView({ symbolIds: [3, 0] })).toBeNull()
  })
})
