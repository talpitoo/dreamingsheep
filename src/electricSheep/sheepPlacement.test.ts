import { describe, expect, it } from "vitest"
import {
  onLoad,
  restingCardId,
  sheepStandsAt,
  sheepSymbols,
  teaserOn,
  toggledTeaser,
} from "./sheepPlacement"

describe("sheepPlacement", () => {
  it("rests on the second-to-last card, or the only one", () => {
    expect(restingCardId([])).toBeNull()
    expect(restingCardId([5])).toBe(5)
    expect(restingCardId([5, 6])).toBe(5)
    expect(restingCardId([5, 6, 7])).toBe(6)
  })
  it("goes where it was called, and back to rest when that card is gone", () => {
    expect(sheepStandsAt([5, 6, 7], 7)).toBe(7)
    expect(sheepStandsAt([5, 6, 7], 99)).toBe(6)
    expect(sheepStandsAt([5, 6, 7], null)).toBe(6)
    expect(sheepStandsAt([], 7)).toBeNull()
  })

  it("the sheep's card always has the teaser, folded until asked for; no other card has it", () => {
    // nothing opened on its own (search results, a forgotten interpretation): folded, a click away
    expect(teaserOn(6, 6, null)).toBe(false)
    expect(teaserOn(5, 6, null)).toBeNull()
    // the teaser a fresh load opened, or the sheep's click
    expect(teaserOn(6, 6, { at: 6, shown: true })).toBe(true)
    expect(teaserOn(6, 6, { at: 6, shown: false })).toBe(false)
    // a teaser left on a card the sheep walked away from is not the sheep's card's teaser
    expect(teaserOn(7, 7, { at: 6, shown: true })).toBe(false)
    // no sheep (someone not opted in, without a teaser): no teaser anywhere
    expect(teaserOn(6, null, null)).toBeNull()
  })
  it("the sheep's click folds its card's teaser out and back", () => {
    expect(toggledTeaser(6, null)).toEqual({ at: 6, shown: true })
    expect(toggledTeaser(6, { at: 6, shown: true })).toEqual({ at: 6, shown: false })
    expect(toggledTeaser(6, { at: 6, shown: false })).toEqual({ at: 6, shown: true })
    // one that was left on another card starts over here
    expect(toggledTeaser(7, { at: 6, shown: true })).toEqual({ at: 7, shown: true })
  })

  it("on load: nothing without cards", () => {
    expect(onLoad([], true)).toBeNull()
  })
  it("on load: the bottom-most card with an interpretation opens it", () => {
    const cards = [
      { id: 1, hasReading: true },
      { id: 2, hasReading: false },
      { id: 3, hasReading: true },
      { id: 4, hasReading: false },
    ]
    expect(onLoad(cards, true)).toEqual({ sheepAt: 3, open: "reading" })
  })
  it("on load: no interpretation anywhere, the teaser on the resting card", () => {
    const none = [5, 6, 7].map((id) => ({ id, hasReading: false }))
    expect(onLoad(none, true)).toEqual({ sheepAt: 6, open: "teaser" })
    expect(onLoad([{ id: 5, hasReading: false }], true)).toEqual({ sheepAt: 5, open: "teaser" })
  })
  it("on load, not opted in: the teaser on the resting card, saved interpretations or not", () => {
    const cards = [5, 6, 7].map((id) => ({ id, hasReading: true }))
    expect(onLoad(cards, false)).toEqual({ sheepAt: 6, open: "teaser" })
  })

  describe("sheepSymbols", () => {
    const page = [
      { id: 1, builtIn: true },
      { id: 2, builtIn: false },
      { id: 3, builtIn: true },
    ]
    it("stands among the user's own symbols", () => {
      expect(sheepSymbols(page, 4)).toEqual([{ id: 2, builtIn: false }])
    })
    it("with not a single symbol of the user's own, any card of the page will do", () => {
      const builtIns = page.filter((symbol) => symbol.builtIn)
      expect(sheepSymbols(builtIns, 0)).toEqual(builtIns)
    })
    it("does not guess when the count is unknown (an older offline copy)", () => {
      expect(sheepSymbols(page, undefined)).toEqual([{ id: 2, builtIn: false }])
      expect(sheepSymbols([{ id: 1, builtIn: true }], undefined)).toEqual([])
    })
  })
})
