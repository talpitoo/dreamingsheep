import { describe, expect, it } from "vitest"
import { restingCardId, sheepCard } from "./sheepPlacement"

describe("sheepPlacement", () => {
  it("rests on the second-to-last card, or the only one", () => {
    expect(restingCardId([1, 2, 3, 4])).toBe(3)
    expect(restingCardId([1, 2])).toBe(1)
    expect(restingCardId([7])).toBe(7)
    expect(restingCardId([])).toBeNull()
  })

  it("stands on the card it is talking about, else on the linked one, else at rest", () => {
    expect(sheepCard([1, 2, 3], null, null)).toBe(2)
    expect(sheepCard([1, 2, 3], null, 3)).toBe(3)
    expect(sheepCard([1, 2, 3], 1, 3)).toBe(1)
    expect(sheepCard([1, 2, 3], 1, null)).toBe(1)
  })

  it("a card that is not on the page is no place to stand", () => {
    // the conversation's card is on another page of the list: the linked one, then rest
    expect(sheepCard([1, 2, 3], 9, 3)).toBe(3)
    expect(sheepCard([1, 2, 3], 9, null)).toBe(2)
    // a link to a card that is not here (another page, a deleted dream, a slug): rest
    expect(sheepCard([1, 2, 3], null, 9)).toBe(2)
    expect(sheepCard([1, 2, 3], null, NaN)).toBe(2)
  })

  it("no cards, no sheep", () => {
    expect(sheepCard([], null, null)).toBeNull()
    expect(sheepCard([], 1, 2)).toBeNull()
  })
})
