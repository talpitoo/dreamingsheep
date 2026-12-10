import { describe, expect, it } from "vitest"
import { foldsWithoutLink, restingCardId, sheepCard } from "./sheepPlacement"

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

  // the sheep's card is the expanded one, so "less" only helps where the sheep would then leave
  it("a card folds when its link goes, unless the sheep stays on it anyway", () => {
    // linked, and at rest the sheep is elsewhere: "less" folds it
    expect(foldsWithoutLink([1, 2, 3], null, 3)).toBe(true)
    expect(foldsWithoutLink([1, 2, 3], null, 1)).toBe(true)
    // the card the sheep rests on stays expanded, link or no link
    expect(foldsWithoutLink([1, 2, 3], null, 2)).toBe(false)
    expect(foldsWithoutLink([7], null, 7)).toBe(false)
    // and so does the card the conversation is about
    expect(foldsWithoutLink([1, 2, 3], 3, 3)).toBe(false)
    // while it talks about another card, the resting card is free to fold
    expect(foldsWithoutLink([1, 2, 3], 3, 2)).toBe(true)
  })

  it("no cards, no sheep", () => {
    expect(sheepCard([], null, null)).toBeNull()
    expect(sheepCard([], 1, 2)).toBeNull()
  })
})
