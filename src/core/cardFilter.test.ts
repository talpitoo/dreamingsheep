import { describe, expect, it } from "vitest"
import { cardMatches, filterWords, foldText, wordRanges } from "./cardFilter"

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

describe("wordRanges", () => {
  // the words a range covers, in the text as it is
  const marked = (text: string, query: string) =>
    wordRanges(text, filterWords(query)).map(([start, end]) => text.slice(start, end))

  it("marks every place a word stands, in the text's own letters", () => {
    expect(marked("Journal: a dream journal.", "journal")).toEqual(["Journal", "journal"])
  })

  it("marks each word typed, in the order the text has them", () => {
    expect(marked("Export your dream journal", "journal export")).toEqual(["Export", "journal"])
  })

  it("marks the start of a word too", () => {
    expect(marked("Search finds your dreams", "drea")).toEqual(["drea"])
  })

  it("marks a word with its accents and its curly apostrophe as written", () => {
    expect(marked("tag your déjà vu", "deja")).toEqual(["déjà"])
    expect(marked("Still don’t believe us?", "don't")).toEqual(["don’t"])
    // an accent written as a letter of its own (e and a combining acute) goes with its letter
    expect(marked("cafe\u0301 time", "cafe")).toEqual(["cafe\u0301"])
  })

  it("makes one range of words that touch or overlap", () => {
    expect(marked("dreamingsheep", "dream sheep ingsh")).toEqual(["dreamingsheep"])
  })

  it("marks nothing without words, or where a word is not", () => {
    expect(wordRanges("a dream journal", [])).toEqual([])
    expect(wordRanges("a dream journal", ["xyzzy"])).toEqual([])
  })

  it("agrees with foldText on what a card shows for", () => {
    const text = "Déjà  Vu’s “dream”"
    expect(cardMatches(text, filterWords("vu's"))).toBe(true)
    expect(marked(text, "vu's")).toEqual(["Vu’s"])
  })
})
