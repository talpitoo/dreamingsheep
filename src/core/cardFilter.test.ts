import { describe, expect, it } from "vitest"
import { cardMatches, filterWords, foldText } from "./cardFilter"

describe("foldText", () => {
  it("lowercases, takes the accents off and straightens the quotes", () => {
    expect(foldText("Déjà Vu")).toBe("deja vu")
    expect(foldText("Dreamingsheep’s “favorite”")).toBe('dreamingsheep\'s "favorite"')
  })

  it("makes one blank of every run of blanks", () => {
    expect(foldText("dream \n\t journal")).toBe("dream journal")
  })
})

describe("filterWords", () => {
  it("is nothing for an empty box, or one of blanks only", () => {
    expect(filterWords("")).toEqual([])
    expect(filterWords("   ")).toEqual([])
  })

  it("is each word typed, folded", () => {
    expect(filterWords("  Electric   SHEEP ")).toEqual(["electric", "sheep"])
    expect(filterWords("déjà")).toEqual(["deja"])
  })
})

describe("cardMatches", () => {
  const card = "Can i export my dream journal?Of course, your dreams are yours."

  it("keeps every card while nothing is typed", () => {
    expect(cardMatches(card, [])).toBe(true)
  })

  it("keeps a card that has the word, whatever its capitals", () => {
    expect(cardMatches(card, filterWords("Journal"))).toBe(true)
  })

  it("finds the start of a word too: the card shows while a word is being typed", () => {
    expect(cardMatches(card, filterWords("expo"))).toBe(true)
  })

  it("keeps a card only when it has every word typed, in any order", () => {
    expect(cardMatches(card, filterWords("yours export"))).toBe(true)
    expect(cardMatches(card, filterWords("export sheep"))).toBe(false)
  })

  it("finds words with accents without them, and the other way round", () => {
    expect(cardMatches("tag your déjà vu", filterWords("deja vu"))).toBe(true)
    expect(cardMatches("tag your deja vu", filterWords("déjà"))).toBe(true)
  })

  it("finds an apostrophe whichever one was typed", () => {
    expect(cardMatches("Still don’t believe us?", filterWords("don't"))).toBe(true)
  })
})
