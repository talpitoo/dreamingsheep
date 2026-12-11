import { describe, expect, it } from "vitest"
import { cardSheep, namedCard, restingCardId, sheepCard } from "./sheepPlacement"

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

  // The address names a card by the very text a card link is made of (cardLink.ts): what
  // expands a card and what brings the sheep have to be the same card, or none
  it("the card the address names is the one whose id is written exactly so", () => {
    expect(namedCard([1, 2, 3], "3")).toBe(3)
    expect(namedCard([1, 2, 3], null)).toBeNull()
    // not on this page of the list, or no card's name at all (a slug)
    expect(namedCard([1, 2, 3], "9")).toBeNull()
    expect(namedCard([1, 2, 3], "about")).toBeNull()
    // a number to Number(), and nobody's link: no card expands for it, so the sheep rests
    for (const other of ["0x3", "3.0", "03", "3e0", "+3"])
      expect(namedCard([1, 2, 3], other), other).toBeNull()
  })

  it("no cards, no sheep", () => {
    expect(sheepCard([], null)).toBeNull()
    expect(sheepCard([], 2)).toBeNull()
  })
})

// A hand-written page (the FAQ, the Privacy Policy, the Terms of Service, the blog index), seen
// from one of its cards: a card with a sheep under it is the wide one, as in a list (maintainer,
// 2026-12-11)
describe("cardSheep", () => {
  const card = { linked: false, elsewhere: false, spot: false, tour: false, line: false }

  it("a card that is neither linked nor the sheep's spot has no sheep and is not wide", () => {
    for (const tour of [false, true])
      expect(cardSheep({ ...card, tour, elsewhere: tour })).toEqual({
        brought: false,
        rests: false,
        wide: false,
      })
  })

  it("the sheep's usual spot is wide for as long as a sheep stands there", () => {
    // the tour's sheep, with or without a line written for the spot
    expect(cardSheep({ ...card, spot: true, tour: true })).toEqual({
      brought: false,
      rests: true,
      wide: true,
    })
    // a logged-out visitor (and anyone offline) sees the spot's own line
    expect(cardSheep({ ...card, spot: true, line: true }).wide).toBe(true)
    // no line, no tour: no sheep is drawn there (a page of the blog index without the Patreon
    // post), so the card is like any other
    expect(cardSheep({ ...card, spot: true })).toEqual({ brought: false, rests: true, wide: false })
  })

  it("a link takes the tour's sheep to the card it names, and the spot it left is not wide", () => {
    expect(cardSheep({ ...card, linked: true, tour: true })).toEqual({
      brought: true,
      rests: false,
      wide: true,
    })
    expect(cardSheep({ ...card, spot: true, line: true, tour: true, elsewhere: true })).toEqual({
      brought: false,
      rests: false,
      wide: false,
    })
  })

  it("a link to the spot's own card: one sheep, the one the link brought", () => {
    expect(cardSheep({ ...card, linked: true, spot: true, line: true, tour: true })).toEqual({
      brought: true,
      rests: false,
      wide: true,
    })
  })

  it("a logged-out visitor's sheep never moves: a linked card is wide, and so is the spot", () => {
    expect(cardSheep({ ...card, linked: true })).toEqual({
      brought: false,
      rests: false,
      wide: true,
    })
    expect(cardSheep({ ...card, spot: true, line: true, elsewhere: true })).toEqual({
      brought: false,
      rests: true,
      wide: true,
    })
    expect(cardSheep({ ...card, linked: true, spot: true, line: true })).toEqual({
      brought: false,
      rests: true,
      wide: true,
    })
  })
})
