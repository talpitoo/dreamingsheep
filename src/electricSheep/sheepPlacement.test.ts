import { describe, expect, it } from "vitest"
import { restingCardId, sheepCard } from "./sheepPlacement"

describe("sheepPlacement", () => {
  it("rests on the second-to-last card, or the only one", () => {
    expect(restingCardId([1, 2, 3, 4])).toBe(3)
    expect(restingCardId([1, 2])).toBe(1)
    expect(restingCardId([7])).toBe(7)
    expect(restingCardId([])).toBeNull()
  })

  // the card the address names: its speech bubble button, its "… more" or a link brought the sheep
  it("stands on the card it was brought to, else at rest", () => {
    expect(sheepCard([1, 2, 3], null)).toBe(2)
    expect(sheepCard([1, 2, 3], 3)).toBe(3)
    expect(sheepCard([1, 2, 3], 1)).toBe(1)
  })

  it("a card that is not on the page is no place to stand", () => {
    // a link to a card that is not here (another page, a deleted dream, a slug): rest
    expect(sheepCard([1, 2, 3], 9)).toBe(2)
    expect(sheepCard([1, 2, 3], NaN)).toBe(2)
  })

  it("no cards, no sheep", () => {
    expect(sheepCard([], null)).toBeNull()
    expect(sheepCard([], 2)).toBeNull()
  })
})
