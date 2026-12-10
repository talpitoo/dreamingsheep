import { describe, expect, it } from "vitest"
import { SILENCE_COPY, SILENCE_COPY_SYMBOL_THIN, silenceText } from "./copy"

describe("the sheep's shrugs", () => {
  it("a dream's and a symbol's differ only where one is too thin to read", () => {
    expect(silenceText("dream", "thin")).toBe(SILENCE_COPY.thin)
    expect(silenceText("symbol", "thin")).toBe(SILENCE_COPY_SYMBOL_THIN)
    for (const reason of ["limit", "declined", "unavailable"] as const) {
      expect(silenceText("dream", reason)).toBe(SILENCE_COPY[reason])
      expect(silenceText("symbol", reason)).toBe(SILENCE_COPY[reason])
    }
  })

  it("a typed message has a limit and a refusal of its own", () => {
    // typed messages are counted apart from interpretations: "all i can do today" would be
    // wrong while a card's button still works, and nothing was "read"
    expect(silenceText("typed", "limit")).not.toBe(SILENCE_COPY.limit)
    expect(silenceText("typed", "declined")).not.toBe(SILENCE_COPY.declined)
    expect(silenceText("typed", "declined")).not.toMatch(/\bread\b/)
    // unplugged is unplugged
    expect(silenceText("typed", "unavailable")).toBe(SILENCE_COPY.unavailable)
  })

  it("every line is the sheep's own voice: a lowercase i, never a capital one", () => {
    for (const kind of ["dream", "symbol", "typed"] as const)
      for (const reason of ["thin", "limit", "declined", "unavailable"] as const)
        expect(silenceText(kind, reason), `${kind} ${reason}`).not.toMatch(/\bI\b/)
  })
})
