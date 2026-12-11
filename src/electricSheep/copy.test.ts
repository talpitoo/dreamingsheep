import { describe, expect, it } from "vitest"
import { cardsOf } from "src/core/cards"
import {
  BLOG_PATREON_SHEEP,
  BUBBLE_CAPTION,
  FAQ_SHEEP,
  LANDING_SHEEP_SIGNATURE,
  PRIVACY_SHEEP,
  SETTINGS_HELP,
  SETTINGS_LABEL,
  SETTINGS_SHEEP,
  SILENCE_COPY,
  SILENCE_COPY_SYMBOL_THIN,
  TERMS_SHEEP,
  aroundIconText,
  silenceText,
} from "./copy"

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

// The name (issue #49): the electric sheep, your dream copilot, not an oracle
describe("the copilot's name and its consent", () => {
  it("the home page's sheep introduces itself as a dream copilot, not as an oracle", () => {
    expect(LANDING_SHEEP_SIGNATURE).toContain("your dream copilot")
    expect(LANDING_SHEEP_SIGNATURE).toContain("not an oracle")
    expect(LANDING_SHEEP_SIGNATURE).not.toContain("a dream oracle")
    expect(LANDING_SHEEP_SIGNATURE).not.toMatch(/Copilot/) // lowercase, not a product name
  })

  it("the hardcoded sheep of the public pages never say AI", () => {
    for (const line of [
      LANDING_SHEEP_SIGNATURE,
      aroundIconText(FAQ_SHEEP),
      BLOG_PATREON_SHEEP,
      PRIVACY_SHEEP,
      TERMS_SHEEP,
    ])
      expect(line).not.toMatch(/\bAI\b/)
  })

  it("an answer's caption says an AI said it, and that it can be wrong", () => {
    expect(BUBBLE_CAPTION).toMatch(/\bAI\b/)
    expect(BUBBLE_CAPTION).toContain("can be wrong")
    expect(BUBBLE_CAPTION).toContain("dream copilot")
    expect(BUBBLE_CAPTION).not.toContain("oracle")
  })

  it("the opt-in's label says what is sent and when, what never is, and that nothing is stored", () => {
    const label = SETTINGS_LABEL.before + SETTINGS_LABEL.never + SETTINGS_LABEL.after
    expect(label).toContain("your dream copilot")
    expect(label).toContain("18 or older")
    expect(label).toContain("our AI provider")
    // the two things that send: a card's own button, and typing
    expect(label).toContain("speech bubble button")
    expect(label).toContain("what you type")
    expect(label).toContain("the conversation so far")
    expect(SETTINGS_LABEL.never).toBe("Your email and username are never sent.")
    expect(SETTINGS_LABEL.after).toMatch(/stored/)
    expect(label).not.toContain("saved next to")
    // the numbers that bound what is sent stay in the label (the policy has the rest)
    expect(label).toContain("up to 200")
    expect(label).toContain("the last ten exchanges")
    // all or nothing (maintainer, 2026-12-10): the box agrees to the journal being sent, and
    // the label says so before it says when
    expect(label).toContain("anything in your dream journal can be sent")
    expect(label).toContain("your most recent dreams")
    expect(label).toContain("the page you are on with what it shows")
    expect(label.indexOf("anything in your dream journal")).toBeLessThan(
      label.indexOf("When you click")
    )
  })
})

// On Settings the sheep never gives a tip: under a card it says what that card is for
// (maintainer, 2026-12-10), under its own card what its box switches on.
describe("the Settings page's sheep", () => {
  it("has one line for every card of Settings; its own card keeps the two lines about the box", () => {
    const others = cardsOf("settings")
      .map((card) => card.id)
      .filter((id) => id !== "electric-sheep")
    expect(Object.keys(SETTINGS_HELP).sort()).toEqual([...others].sort())
    expect(SETTINGS_SHEEP.on.before.length).toBeGreaterThan(0)
    expect(SETTINGS_SHEEP.off.before.length).toBeGreaterThan(0)
  })

  it("every line is a sentence in the sheep's voice, and none is a tip", () => {
    const lines = Object.values(SETTINGS_HELP)
    expect(new Set(lines).size).toBe(lines.length)
    for (const line of lines) {
      expect(line.trim()).toBe(line)
      expect(line).toMatch(/\.$/)
      expect(line).not.toContain("  ")
      expect(line).not.toMatch(/\bI\b/)
      expect(line).not.toMatch(/^(did you know|psst)/)
      expect(line).not.toMatch(/\bAI\b/)
    }
  })
})
