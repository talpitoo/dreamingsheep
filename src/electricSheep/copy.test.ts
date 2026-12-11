import { describe, expect, it } from "vitest"
import { cardsOf } from "src/core/cards"
import {
  BLOG_PATREON_SHEEP,
  BUBBLE_CAPTION,
  BUTTON_LABELS,
  CARD_HINT,
  CHAT_LABELS,
  FAQ_SHEEP,
  LANDING_SHEEP_SIGNATURE,
  PARTIAL_COPY,
  PLACEHOLDER_ANSWER,
  PLACEHOLDER_READING,
  PRIVACY_SHEEP,
  SETTINGS_HELP,
  SETTINGS_LABEL,
  SETTINGS_SHEEP,
  SILENCE_COPY,
  SILENCE_COPY_SYMBOL_THIN,
  STATS_COPY,
  TERMS_SHEEP,
  aroundIconText,
  sentAlong,
  silenceText,
  standalone,
  welcomeText,
} from "./copy"
import { TIP_GLYPHS, tipText, type Tip } from "./tips"

// Whatever the sheep says is plain English (maintainer, 2026-12-11): a capital first letter, "I",
// a full stop at the end, and a capital after every full stop
function expectSentences(line: string) {
  expect(line, line).toMatch(/^[\[A-Z]/)
  expect(line, line).toMatch(/[.?!)]$/)
  expect(line, line).not.toMatch(/[.?!] [a-z]/)
  expect(line, line).not.toMatch(/\bi\b/)
  expect(line, line).not.toMatch(/\bi'(m|ll|ve|d)\b/)
  expect(line, line).not.toContain("  ")
}
const glyphsOf = (line: Tip) =>
  line.flatMap((part) => (typeof part !== "string" && "glyph" in part ? [part.glyph] : []))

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

  it("every line is a sentence of plain English: a capital first letter and I, never i", () => {
    for (const kind of ["dream", "symbol", "typed"] as const)
      for (const reason of ["thin", "limit", "declined", "unavailable"] as const)
        expectSentences(silenceText(kind, reason))
  })
})

describe("every hardcoded line of the sheep's is plain English", () => {
  it("the lines of the public pages, the notes under an answer, the Stats lines, the placeholders", () => {
    for (const line of [
      LANDING_SHEEP_SIGNATURE,
      aroundIconText(FAQ_SHEEP),
      aroundIconText(SETTINGS_SHEEP.on),
      aroundIconText(SETTINGS_SHEEP.off),
      BLOG_PATREON_SHEEP,
      PRIVACY_SHEEP,
      TERMS_SHEEP,
      BUBBLE_CAPTION,
      PARTIAL_COPY.dreamCut,
      PARTIAL_COPY.symbolCut,
      PARTIAL_COPY.symbolSkipped(1),
      PARTIAL_COPY.symbolBoth(2),
      PLACEHOLDER_READING,
      PLACEHOLDER_ANSWER,
      sentAlong({ dreams: 2, total: 5, symbols: 3, view: null, card: null }),
      welcomeText(),
      ...Object.values(STATS_COPY),
    ])
      expectSentences(line)
  })

  it("the chat box invites with a capital letter", () => {
    expect(CHAT_LABELS.placeholder).toMatch(/^Ask me/)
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
    // 18, and why, wherever 18 is said (maintainer, 2026-12-11)
    expect(label).toContain(
      "18 or older (our AI provider's terms ask for extra safeguards for anyone younger)"
    )
    expect(label).toContain("our AI provider")
    expect(label).toContain("answers your questions")
    // only what sends is listed, and it is two things: asking for an interpretation in the
    // sheep's bubble, and a typed message. A card's speech bubble button sends nothing, and
    // saying so here only confused (maintainer, 2026-12-11): the label leaves it out
    expect(label).toContain("only two things send anything")
    expect(label).not.toContain("speech bubble")
    expect(label).toContain(`"${CARD_HINT.dream.link}"`)
    expect(label).toContain(`"${CARD_HINT.symbol.link}"`)
    expect(label).toContain("what you typed")
    expect(label).toContain("the conversation so far")
    expect(SETTINGS_LABEL.never).toBe("Your email and username are never sent.")
    expect(SETTINGS_LABEL.after).toMatch(/stored/)
    expect(label).not.toContain("saved next to")
    // the numbers that bound what is sent stay in the label (the policy has the rest)
    // in both sentences that have one: the symbol's dreams, and the dreams of a typed message
    const typed = label.indexOf("A message you type")
    const symbol = label.indexOf(`"${CARD_HINT.symbol.link}"`)
    expect(symbol).toBeGreaterThan(-1)
    expect(typed).toBeGreaterThan(symbol)
    expect(label.slice(symbol, typed)).toContain("up to 200")
    expect(label.slice(typed)).toContain("up to 200")
    expect(label).toContain("the last ten exchanges")
    // all or nothing (maintainer, 2026-12-10): the box agrees to the journal being sent, and
    // the label says so before it says when
    expect(label).toContain("anything in your dream journal can be sent")
    expect(label).toContain("your most recent dreams")
    expect(label).toContain("the page you are on with what it shows")
    expect(label.indexOf("anything in your dream journal")).toBeLessThan(
      label.indexOf("only two things")
    )
  })
})

// A card's speech bubble button brings the sheep to that card and sends nothing (maintainer,
// 2026-12-11). The interpretation is one more tap, on a link in the sheep's bubble.
describe("the card the sheep was brought to", () => {
  it("the card's button says what it does: it brings the sheep, it asks nothing", () => {
    expect(BUTTON_LABELS.call).toContain("electric sheep")
    expect(BUTTON_LABELS.call).not.toMatch(/\b(ask|interpret)/)
    expect("ask" in BUTTON_LABELS).toBe(false)
  })

  it("the sheep offers the interpretation as a link, and the chat for everything else", () => {
    for (const kind of ["dream", "symbol"] as const) {
      const hint = CARD_HINT[kind]
      expect(hint.link).toBe(`interpret this ${kind}`)
      const line = hint.before + hint.link + hint.after
      expect(line).toContain("ask me")
      expectSentences(line)
      expect(line).not.toMatch(/\bAI\b/)
      // where the link stands alone (under a conversation) it is a line of its own
      expect(standalone(hint.link)).toBe(`Interpret this ${kind}`)
    }
    // a built-in symbol has no interpretation of its own: the chat only
    expect(CARD_HINT.builtIn).not.toContain("interpret")
    expect(CARD_HINT.builtIn).toContain("ask me")
    expectSentences(CARD_HINT.builtIn)
  })

  it("the lines that show the card's button say that it brings the sheep over", () => {
    for (const copy of [FAQ_SHEEP, SETTINGS_SHEEP.on, SETTINGS_SHEEP.off]) {
      const line = aroundIconText(copy)
      expect(line, line).toMatch(/I come over|brings me over/)
      expect(line, line).not.toContain("  ")
    }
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
    const lines = Object.values(SETTINGS_HELP).map(tipText)
    expect(new Set(lines).size).toBe(lines.length)
    for (const line of lines) {
      expect(line.trim()).toBe(line)
      expect(line).toMatch(/\.$/)
      expectSentences(line)
      expect(line).not.toMatch(/^(did you know|psst)/i)
      expect(line).not.toMatch(/\bAI\b/)
    }
  })

  // the icons the page itself uses (maintainer, 2026-12-11): the pencil that opens a card, a few
  // built-in symbols, the tag of one's own, the facets' own
  it("a line shows the page's own icons next to the words they belong to", () => {
    for (const line of Object.values(SETTINGS_HELP))
      for (const name of glyphsOf(line)) expect(TIP_GLYPHS).toContain(name)
    expect(glyphsOf(SETTINGS_HELP.symbols)).toEqual(
      expect.arrayContaining(["dracula", "unicorn", "pencil", "tag"])
    )
    expect(glyphsOf(SETTINGS_HELP["change-password"])).toEqual(["pencil"])
    expect(glyphsOf(SETTINGS_HELP["advanced-charting"])).toEqual([
      "smiley-smiley",
      "eye",
      "batteryfull",
      "sun",
      "tags",
    ])
  })
})
