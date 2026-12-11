import { describe, expect, it } from "vitest"
import {
  MAX_MENTIONS,
  findMentions,
  iconName,
  isMention,
  mentionParts,
  saidInline,
  type Mention,
  type NamedSymbol,
} from "./mentions"

// invented symbols: three of one's own, the rest built-in ones
const SYMBOLS: NamedSymbol[] = [
  { id: 1, name: "dao", icon: "lucidicon-tag", builtIn: false },
  { id: 2, name: "philosophy", icon: null, builtIn: false },
  { id: 3, name: "abstract", icon: "lucidicon-abstract", builtIn: true },
  { id: 4, name: "inception/A ⊆ B", icon: "lucidicon-top", builtIn: true },
  { id: 5, name: "false alarm", icon: "lucidicon-alarm", builtIn: true },
  { id: 6, name: "alarm", icon: null, builtIn: false },
  { id: 7, name: "(under)water", icon: "lucidicon lucidicon-water", builtIn: true },
]
// what a mention covers, with the symbol it names
const named = (text: string, mentions: Mention[]) =>
  mentions.map((mention) => [text.slice(mention.start, mention.end), mention.symbol])

describe("findMentions", () => {
  it("finds the symbols an answer names, where they stand, each with its icon", () => {
    const text = "From your list, dao and philosophy fit best, and abstract fits too."
    const mentions = findMentions(text, SYMBOLS)
    expect(named(text, mentions)).toEqual([
      ["dao", 1],
      ["philosophy", 2],
      ["abstract", 3],
    ])
    expect(mentions.map((mention) => mention.icon)).toEqual(["tag", "tag", "abstract"])
    expect(mentions[0]).toEqual({ start: 16, end: 19, symbol: 1, icon: "tag" })
  })

  it("whatever the capitals: the words stay as the answer wrote them", () => {
    const text = "Dao first. Inception/A ⊆ B fits its nested this and that."
    expect(named(text, findMentions(text, SYMBOLS))).toEqual([
      ["Dao", 1],
      ["Inception/A ⊆ B", 4],
    ])
  })

  it("a name is a whole word: a longer word that holds it is no mention", () => {
    const text = "A daoist would call that abstraction, or alarming."
    expect(findMentions(text, SYMBOLS)).toEqual([])
  })

  it("a symbol is linked where it is named first, and only there", () => {
    const text = "dao here, dao there, and the dao again."
    expect(named(text, findMentions(text, SYMBOLS))).toEqual([["dao", 1]])
  })

  it("of two names in the same place the longer one is meant; the shorter one where it stands alone", () => {
    const text = "It was a false alarm, and then a real alarm."
    const mentions = findMentions(text, SYMBOLS)
    expect(named(text, mentions)).toEqual([
      ["false alarm", 5],
      ["alarm", 6],
    ])
    expect(mentions[1]!.start).toBe(text.lastIndexOf("alarm"))
  })

  it("the shorter name is not inside any place the longer one stands, its first one or a later one", () => {
    const text = "A false alarm, another false alarm, then an alarm."
    const mentions = findMentions(text, SYMBOLS)
    expect(named(text, mentions)).toEqual([
      ["false alarm", 5],
      ["alarm", 6],
    ])
    expect(mentions[1]!.start).toBe(text.lastIndexOf("alarm"))
  })

  it("a name with brackets, a slash or a dot is read as it is written, not as a pattern", () => {
    const symbols: NamedSymbol[] = [...SYMBOLS, { id: 8, name: "a.b+", icon: null, builtIn: false }]
    const text = "Mostly (under)water, never axb+, once a.b+ too."
    expect(named(text, findMentions(text, symbols))).toEqual([
      ["(under)water", 7],
      ["a.b+", 8],
    ])
  })

  it("a name with a hyphen, or with any sign a pattern would stumble on, is found and never throws", () => {
    const symbols: NamedSymbol[] = [
      { id: 30, name: "sci-fi", icon: "lucidicon-sci-fi", builtIn: true },
      { id: 31, name: "self-transforming machine elves", icon: null, builtIn: true },
      { id: 32, name: "^$\\.*+?()[]{}|/-", icon: null, builtIn: false },
    ]
    const text = "Pure sci-fi: self-transforming machine elves, and ^$\\.*+?()[]{}|/- as well."
    expect(named(text, findMentions(text, symbols))).toEqual([
      ["sci-fi", 30],
      ["self-transforming machine elves", 31],
      ["^$\\.*+?()[]{}|/-", 32],
    ])
  })

  it("the built-in names with signs in them are each found as themselves", () => {
    const names = [
      "OBE/astral projection",
      "inception/A ⊆ B",
      "intuition/precognition",
      "replicants/AI",
      "(under)water",
      "family (member)",
      "self-transforming machine elves",
      "sci-fi",
      "new age",
    ]
    const symbols = names.map((name, index) => ({ id: index + 1, name, icon: null, builtIn: true }))
    for (const [index, name] of names.entries()) {
      const text = `Tagged ${name}, twice.`
      expect(findMentions(text, symbols)).toEqual([
        { start: 7, end: 7 + name.length, symbol: index + 1, icon: "tag" },
      ])
    }
  })

  it("a name of two words is found across a line break too", () => {
    const text = "Another false\nalarm."
    expect(named(text, findMentions(text, SYMBOLS))).toEqual([["false\nalarm", 5]])
  })

  it("a name shorter than three characters is never linked: it is too often just a word", () => {
    const symbols: NamedSymbol[] = [
      { id: 9, name: "it", icon: null, builtIn: false },
      { id: 10, name: "sea", icon: null, builtIn: false },
    ]
    const text = "Is it the sea?"
    expect(named(text, findMentions(text, symbols))).toEqual([["sea", 10]])
  })

  it("a name shared by one of their own and a built-in one names their own", () => {
    const symbols: NamedSymbol[] = [
      { id: 20, name: "Fire", icon: "lucidicon-fire", builtIn: true },
      { id: 21, name: "fire", icon: null, builtIn: false },
    ]
    const text = "The fire again."
    expect(findMentions(text, symbols)).toEqual([{ start: 4, end: 8, symbol: 21, icon: "tag" }])
  })

  it("no more than MAX_MENTIONS, the first ones of the text", () => {
    const symbols: NamedSymbol[] = Array.from({ length: MAX_MENTIONS + 5 }, (_, index) => ({
      id: 100 + index,
      name: `sym${String.fromCharCode(97 + index)}x`,
      icon: null,
      builtIn: false,
    }))
    // named last to first, so the text's order is not the list's
    const text = [...symbols]
      .reverse()
      .map((symbol) => symbol.name)
      .join(", ")
    const mentions = findMentions(text, symbols)
    expect(mentions).toHaveLength(MAX_MENTIONS)
    expect(mentions.map((mention) => mention.start)).toEqual(
      [...mentions.map((mention) => mention.start)].sort((a, b) => a - b)
    )
    expect(mentions[0]!.start).toBe(0)
  })

  it("counts as the browser does, after an emoji too", () => {
    const text = "🐑 dao"
    expect(findMentions(text, SYMBOLS)).toEqual([{ start: 3, end: 6, symbol: 1, icon: "tag" }])
  })

  it("nothing to find: no symbols, no text, a name of blanks", () => {
    expect(findMentions("dao", [])).toEqual([])
    expect(findMentions("", SYMBOLS)).toEqual([])
    expect(findMentions("a   b", [{ id: 1, name: "   ", icon: null, builtIn: false }])).toEqual([])
  })
})

describe("iconName", () => {
  it("is the symbol's own lucidicon, and the tag where it has none", () => {
    expect(iconName("lucidicon-astral")).toBe("astral")
    expect(iconName("lucidicon lucidicon-c-3po")).toBe("c-3po")
    expect(iconName(null)).toBe("tag")
    expect(iconName("")).toBe("tag")
  })

  it("is never anything but a lucidicon's name", () => {
    expect(iconName("hidden fixed inset-0")).toBe("tag")
    expect(iconName('lucidicon-x" onload="y')).toBe("tag")
    expect(iconName("lucidicon-Tag")).toBe("tag")
  })
})

describe("mentionParts", () => {
  const text = "From your list, dao and philosophy fit best."
  const mentions = findMentions(text, SYMBOLS)

  it("cuts an answer into its words and the symbols named in it, in order", () => {
    const parts = mentionParts(text, mentions)
    expect(parts.map((part) => (typeof part === "string" ? part : `[${part.words}]`))).toEqual([
      "From your list, ",
      "[dao]",
      " and ",
      "[philosophy]",
      " fit best.",
    ])
    expect(parts.map((part) => (typeof part === "string" ? part : part.words)).join("")).toBe(text)
  })

  it("an answer without mentions is its text", () => {
    expect(mentionParts(text, undefined)).toEqual([text])
    expect(mentionParts(text, [])).toEqual([text])
    expect(mentionParts("", [])).toEqual([""])
  })

  it("leaves out whatever does not fit the text, and keeps the rest", () => {
    const odd: Mention[] = [
      { start: 30, end: 300, symbol: 1, icon: "tag" }, // past the end
      { start: 17, end: 22, symbol: 2, icon: "tag" }, // across the one before it
      mentions[0]!,
      { start: 5, end: 5, symbol: 3, icon: "tag" }, // nothing
      { start: -1, end: 2, symbol: 3, icon: "tag" },
    ]
    const parts = mentionParts(text, odd)
    expect(parts.filter((part) => typeof part !== "string")).toEqual([
      { words: "dao", mention: mentions[0] },
    ])
    expect(parts.map((part) => (typeof part === "string" ? part : part.words)).join("")).toBe(text)
  })
})

describe("isMention", () => {
  it("takes a mention as the server makes one, and nothing else", () => {
    expect(isMention({ start: 0, end: 3, symbol: 1, icon: "tag" })).toBe(true)
    expect(isMention({ start: 0, end: 3, symbol: 1, icon: "c-3po" })).toBe(true)
    for (const odd of [
      null,
      "dao",
      { start: 0, end: 3, symbol: 1 },
      { start: 0, end: 3, symbol: 1, icon: "tag bg-red" },
      { start: 0, end: 3, symbol: 1, icon: "" },
      { start: 0.5, end: 3, symbol: 1, icon: "tag" },
      { start: 3, end: 3, symbol: 1, icon: "tag" },
      { start: -1, end: 3, symbol: 1, icon: "tag" },
      { start: 0, end: 3, symbol: 0, icon: "tag" },
      { start: 0, end: 3, symbol: "1", icon: "tag" },
    ])
      expect(isMention(odd)).toBe(false)
  })
})

describe("saidInline", () => {
  const mentions: Mention[] = [{ start: 0, end: 3, symbol: 12, icon: "tag" }]

  it("a link under an answer to a symbol the answer links already says nothing new", () => {
    expect(saidInline({ pathname: "/symbols", query: { id: 12 } }, mentions)).toBe(true)
    expect(saidInline({ pathname: "/symbols", query: { id: "12" } }, mentions)).toBe(true)
  })

  it("any other link does", () => {
    expect(saidInline({ pathname: "/symbols", query: { id: 13 } }, mentions)).toBe(false)
    expect(saidInline({ pathname: "/symbols" }, mentions)).toBe(false)
    expect(saidInline({ pathname: "/dreams", query: { id: 12 } }, mentions)).toBe(false)
    expect(saidInline({ pathname: "/symbols", query: { id: 12 } }, undefined)).toBe(false)
  })
})
