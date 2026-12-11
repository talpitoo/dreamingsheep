import { describe, expect, it } from "vitest"
import { addressKey, arrivedAt, askedFor, searchesAtOnce } from "./searchAtOnce"

// On the Search page a filter applies as it is clicked, like on Stats (maintainer, 2026-12-11);
// the words in the box are searched for when the search button says so
describe("which change of the search form searches at once", () => {
  const all = { range: "all", from: "", to: "" }

  it("any filter does", () => {
    for (const field of ["favorite", "time", "mood", "recall", "type", "symbols", "range"]) {
      expect(searchesAtOnce(field, all)).toBe(true)
    }
  })

  it("the words in the box wait for the search button", () => {
    expect(searchesAtOnce("q", all)).toBe(false)
  })

  it("a form that was filled from the address changed nothing", () => {
    expect(searchesAtOnce(undefined, all)).toBe(false)
  })

  it("a from–to window waits until both of its days are picked, and every filter with it", () => {
    expect(searchesAtOnce("range", { range: "custom", from: "", to: "" })).toBe(false)
    expect(searchesAtOnce("from", { range: "custom", from: "2026-12-01", to: "" })).toBe(false)
    expect(searchesAtOnce("mood", { range: "custom", from: "2026-12-01", to: "" })).toBe(false)
    expect(searchesAtOnce("to", { range: "custom", from: "2026-12-01", to: "2026-12-08" })).toBe(
      true
    )
    expect(searchesAtOnce("mood", { range: "custom", from: "2026-12-01", to: "2026-12-08" })).toBe(
      true
    )
    // days left over from a window that is not the range any more
    expect(searchesAtOnce("mood", { range: "week", from: "2026-12-01", to: "" })).toBe(true)
  })
})

// The page fills the form from the address (Back, a link, the navbar's search). An address the
// form asked for itself says nothing the form does not hold, and filling it again would take
// away what is typed meanwhile: the letters of the next symbol, right after one was picked
describe("whose address the search page is on: the form's own, or somebody else's", () => {
  const start = addressKey({ q: "clocks" })
  const day = addressKey({ q: "clocks", range: "day" })
  const starred = addressKey({ q: "clocks", range: "day", favorite: "TRUE" })

  it("an address reads the same whatever the order of its parts, and without the empty ones", () => {
    expect(addressKey({ range: "day", q: "clocks" })).toBe(day)
    expect(addressKey({ q: "clocks", range: "day", mood: undefined })).toBe(day)
    expect(addressKey({ q: "clocks", range: "week" })).not.toBe(day)
    expect(addressKey({})).toBe(addressKey({ q: undefined }))
  })

  it("an address nobody here asked for fills the form", () => {
    expect(arrivedAt(null, start)).toEqual({ own: null, fill: true })
  })

  it("the address the form asked for does not, on the way there or once it is there", () => {
    const asked = askedFor(null, start, day)
    // the page renders again before the address has changed
    const waiting = arrivedAt(asked, start)
    expect(waiting.fill).toBe(false)
    const there = arrivedAt(waiting.own, day)
    expect(there.fill).toBe(false)
    // and stays its own while nothing else changes the address
    expect(arrivedAt(there.own, day).fill).toBe(false)
  })

  it("Back to where the form came from fills it again", () => {
    const there = arrivedAt(askedFor(null, start, day), day)
    expect(arrivedAt(there.own, start)).toEqual({ own: null, fill: true })
  })

  it("two filters clicked one right after the other: neither address on the way fills it", () => {
    const first = askedFor(null, start, day)
    const second = askedFor(arrivedAt(first, start).own, start, starred)
    // the first one still arrives, for a moment
    const passing = arrivedAt(second, day)
    expect(passing.fill).toBe(false)
    const there = arrivedAt(passing.own, starred)
    expect(there.fill).toBe(false)
    // once there, the addresses on the way are somebody else's again (Back after a search)
    expect(arrivedAt(there.own, day).fill).toBe(true)
  })

  it("another address while one is asked for fills it, and the asking is over", () => {
    const asked = askedFor(null, start, day)
    const elsewhere = arrivedAt(asked, addressKey({ q: "meadow" }))
    expect(elsewhere).toEqual({ own: null, fill: true })
    // the address once asked for is somebody else's now
    expect(arrivedAt(elsewhere.own, day).fill).toBe(true)
  })

  it("the same search asked for again is still the form's own", () => {
    const there = arrivedAt(askedFor(null, day, day), day)
    expect(there.fill).toBe(false)
    expect(arrivedAt(askedFor(there.own, day, day), day).fill).toBe(false)
  })
})
