import { describe, expect, it } from "vitest"
import { restingCardId, sheepStandsAt } from "./sheepPlacement"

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
})
