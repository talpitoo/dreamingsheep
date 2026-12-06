import { describe, expect, it } from "vitest"
import {
  interpretationPartial,
  interpretationText,
  newInterpretation,
  parseInterpretation,
  readingForAuthorOnly,
  withoutReading,
  withoutSymbolReadings,
} from "./interpretation"

const AT = new Date("2026-12-05T08:12:00.000Z")
const DOC = {
  v: 1,
  model: "claude-haiku-5-5",
  messages: [{ role: "sheep", text: "baa", at: AT.toISOString() }],
}

describe("interpretation document", () => {
  it("newInterpretation builds the one-message document, with no note when nothing was cut", () => {
    expect(newInterpretation("baa", "claude-haiku-5-5", null, AT)).toEqual(DOC)
    expect("partial" in newInterpretation("baa", "claude-haiku-5-5", null, AT)).toBe(false)
  })
  it("a reading remembers what was left out of the request", () => {
    const cut = newInterpretation(
      "baa",
      "claude-haiku-5-5",
      { cutText: true, skippedDreams: 11 },
      AT
    )
    expect(cut).toEqual({ ...DOC, partial: { cutText: true, skippedDreams: 11 } })
    expect(interpretationPartial(cut)).toEqual({ cutText: true, skippedDreams: 11 })
    expect(interpretationPartial(DOC)).toBeNull()
    expect(interpretationPartial({ ...DOC, partial: { skippedDreams: -1 } })).toBeNull()
  })
  it("parseInterpretation returns a valid document unchanged", () => {
    expect(parseInterpretation(DOC)).toEqual(DOC)
  })
  it.each([
    null,
    undefined,
    "baa",
    42,
    [],
    {},
    { ...DOC, v: 2 },
    { ...DOC, messages: [] },
    { ...DOC, messages: [{ role: "oracle", text: "baa", at: "x" }] },
    { ...DOC, messages: [{ role: "sheep", text: "", at: "x" }] },
  ])("parseInterpretation treats %j as no reading", (value) => {
    expect(parseInterpretation(value)).toBeNull()
  })
  it("interpretationText is the last thing the sheep said", () => {
    const chat = {
      ...DOC,
      messages: [
        ...DOC.messages,
        { role: "dreamer", text: "why?", at: "x" },
        { role: "sheep", text: "meh", at: "y" },
        { role: "dreamer", text: "ok", at: "z" },
      ],
    }
    expect(interpretationText(chat)).toBe("meh")
    expect(interpretationText({ v: 2 })).toBeNull()
  })
  it("withoutReading nulls the column and keeps the row's shape", () => {
    expect(withoutReading({ id: 1, name: "owl", interpretation: DOC })).toEqual({
      id: 1,
      name: "owl",
      interpretation: null,
    })
    expect(withoutReading({ id: 1 })).toEqual({ id: 1 })
  })
  it("withoutSymbolReadings keeps the dream's own reading and drops its symbols' readings", () => {
    const dream = { id: 7, interpretation: DOC, symbols: [{ id: 1, interpretation: DOC }] }
    expect(withoutSymbolReadings(dream)).toEqual({
      id: 7,
      interpretation: DOC,
      symbols: [{ id: 1, interpretation: null }],
    })
    expect(withoutSymbolReadings({ id: 7 })).toEqual({ id: 7 })
  })
  it("readingForAuthorOnly: the author keeps the reading", () => {
    const symbol = { id: 1, authorId: 5, interpretation: DOC }
    expect(readingForAuthorOnly(symbol, 5)).toBe(symbol)
  })
  it("readingForAuthorOnly: anyone else gets null, a built-in too, and the row is not mutated", () => {
    const own = { id: 1, name: "owl", authorId: 5, interpretation: DOC }
    expect(readingForAuthorOnly(own, 6)).toEqual({
      id: 1,
      name: "owl",
      authorId: 5,
      interpretation: null,
    })
    const builtIn = { id: 2, name: "water", authorId: null, interpretation: DOC }
    expect(readingForAuthorOnly(builtIn, 5)).toEqual({ ...builtIn, interpretation: null })
    expect(own.interpretation).toBe(DOC)
    expect(builtIn.interpretation).toBe(DOC)
  })
})
