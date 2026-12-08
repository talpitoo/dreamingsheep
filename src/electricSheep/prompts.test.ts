import { expect, it } from "vitest"
import { sheepQuotes } from "src/core/constants/quotes"
import { PARTIAL_COPY, partialNote } from "./copy"
import {
  MAX_ALSO_TAGGED,
  MAX_DREAM_CHARS,
  MAX_DREAM_SYMBOLS,
  MAX_SYMBOL_DREAMS,
  MAX_SYMBOL_NAME_CHARS,
  MAX_SYMBOL_NOTE_CHARS,
  MAX_TITLE_CHARS,
  SYMBOL_DREAM_EXCERPT_CHARS,
  SYSTEM_PROMPT,
  buildDreamPrompt,
  buildSymbolPrompt,
  isDreamTooThin,
} from "./prompts"

const DREAM = {
  title: "The red room",
  description: "A corridor that kept folding back on itself, and an owl on the radiator.",
  dreamAt: new Date("2026-12-04T23:30:00.000Z"),
  time: "NIGHT",
  type: "LUCID",
  recall: "CLEAR",
  mood: 2,
  symbols: [
    { id: 501, name: "owl" },
    { id: 502, name: "corridor" },
  ],
}
const JOURNAL = {
  totalDreams: 143,
  symbolCounts: [
    { id: 501, dreams: 7 },
    { id: 502, dreams: 1 },
  ],
}
const TAGGED = {
  dreamAt: new Date("2026-11-30T22:00:00.000Z"),
  title: "Again",
  description: "The same room, the same curtains.",
  mood: 4,
  symbols: [
    { id: 500, name: "red room" },
    { id: 501, name: "owl" },
  ],
}

it("isDreamTooThin: under 40 characters after trimming", () => {
  expect(isDreamTooThin("x".repeat(39))).toBe(true)
  expect(isDreamTooThin("x".repeat(40))).toBe(false)
  expect(isDreamTooThin("   " + "x".repeat(39) + "   ")).toBe(true)
})
it("the dream prompt carries the dream and the journal's numbers, and nothing was left out", () => {
  const { user, partial } = buildDreamPrompt(DREAM, JOURNAL)
  for (const part of [
    "The red room",
    "an owl on the radiator",
    "2026-12-04",
    "night",
    "lucid",
    "clear",
    "sad",
    "owl (in 7 of 143 dreams)",
    "corridor (in 1 of 143 dreams)",
  ])
    expect(user).toContain(part)
  expect(partial).toBeNull()
})
it("nothing about the account can reach the prompt", () => {
  const leaky = {
    ...DREAM,
    id: 99,
    userId: 2,
    email: "zhuangzi@dreamingsheep.net",
    username: "zhuangzi",
  } as any
  const { user } = buildDreamPrompt(leaky, JOURNAL)
  expect(user).not.toContain("zhuangzi")
  expect(user).not.toContain("99")
})
it("cuts a long dream at MAX_DREAM_CHARS, tells the sheep and reports it", () => {
  const { user, partial } = buildDreamPrompt(
    { ...DREAM, description: "a".repeat(MAX_DREAM_CHARS) + "TAIL" },
    JOURNAL
  )
  expect(user).not.toContain("TAIL")
  expect(user).toContain("it was cut here for length")
  expect(partial).toEqual({ cutText: true })
  const fits = buildDreamPrompt({ ...DREAM, description: "a".repeat(MAX_DREAM_CHARS) }, JOURNAL)
  expect(fits.user).not.toContain("cut here")
  expect(fits.partial).toBeNull()
})
// an unpaired UTF-16 surrogate makes the request body invalid for the API
const hasLoneSurrogate = (text: string) =>
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(text)
const SYMBOL = { id: 500, name: "red room", description: null, totalDreams: 1, dreams: [TAGGED] }
it("the caps on user-written fields", () => {
  expect([
    MAX_TITLE_CHARS,
    MAX_SYMBOL_NAME_CHARS,
    MAX_DREAM_SYMBOLS,
    MAX_ALSO_TAGGED,
    MAX_SYMBOL_NOTE_CHARS,
  ]).toEqual([300, 100, 30, 10, 2000])
})
it("never cuts an emoji in half: not in a dream, not in a symbol's excerpt", () => {
  const dream = buildDreamPrompt(
    { ...DREAM, description: "a".repeat(7999) + "😀" + " and more after it" },
    JOURNAL
  )
  expect(hasLoneSurrogate(dream.user)).toBe(false)
  expect(dream.user).toContain("a".repeat(7999) + "\n</dream>")
  expect(dream.partial).toEqual({ cutText: true })
  const symbol = buildSymbolPrompt({
    ...SYMBOL,
    dreams: [{ ...TAGGED, description: "b".repeat(1499) + "😀" + " and more after it" }],
  })
  expect(hasLoneSurrogate(symbol.user)).toBe(false)
  expect(symbol.user).toContain("b".repeat(1499) + "…")
  expect(symbol.partial).toEqual({ cutText: true })
})
it("cuts a long title to 300 characters in both builders", () => {
  const title = "T".repeat(1000)
  const dream = buildDreamPrompt({ ...DREAM, title }, JOURNAL)
  expect(dream.user).toContain(`Title: ${"T".repeat(300)}\n`)
  expect(dream.user).not.toContain("T".repeat(301))
  expect(dream.user).not.toContain("cut here")
  expect(dream.partial).toEqual({ cutText: true })
  const symbol = buildSymbolPrompt({ ...SYMBOL, dreams: [{ ...TAGGED, title }] })
  expect(symbol.user).toContain(`] ${"T".repeat(300)} | mood`)
  expect(symbol.user).not.toContain("T".repeat(301))
  expect(symbol.partial).toEqual({ cutText: true })
})
const names = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: 600 + i,
    name: `name-${String(i).padStart(2, "0")}`,
  }))
it("a dream lists at most 30 symbols", () => {
  const { user, partial } = buildDreamPrompt({ ...DREAM, symbols: names(40) }, JOURNAL)
  const listed = user.split("\n").find((line) => line.startsWith("Symbols: "))!
  expect(listed.split(", ")).toHaveLength(30)
  expect(listed).toContain("name-29 (")
  expect(listed).not.toContain("name-30")
  expect(partial).toEqual({ cutText: true })
})
it("a symbol's dream lists at most 10 other symbols, its own name removed first", () => {
  const others = names(15)
  const symbols = [...others.slice(0, 5), { id: 500, name: "red room" }, ...others.slice(5)]
  const { user, partial } = buildSymbolPrompt({ ...SYMBOL, dreams: [{ ...TAGGED, symbols }] })
  expect(user).toContain(
    `also tagged: ${others
      .slice(0, 10)
      .map((s) => s.name)
      .join(", ")}\n`
  )
  expect(user).not.toContain("name-10")
  expect(partial).toEqual({ cutText: true })
})
it("cuts a long symbol name to 100 characters in both builders and keeps its count", () => {
  const long = "n".repeat(150)
  const dream = buildDreamPrompt(
    {
      ...DREAM,
      symbols: [
        { id: 700, name: long },
        { id: 501, name: "owl" },
      ],
    },
    { totalDreams: 143, symbolCounts: [{ id: 700, dreams: 5 }, ...JOURNAL.symbolCounts] }
  )
  expect(dream.user).toContain(`Symbols: ${"n".repeat(100)} (in 5 of 143 dreams), owl (in 7`)
  expect(dream.user).not.toContain("n".repeat(101))
  expect(dream.partial).toEqual({ cutText: true })
  const symbol = buildSymbolPrompt({
    ...SYMBOL,
    name: long,
    dreams: [
      {
        ...TAGGED,
        symbols: [
          { id: 500, name: long },
          { id: 701, name: "m".repeat(150) },
        ],
      },
    ],
  })
  expect(symbol.user).toContain(`Symbol: ${"n".repeat(100)}\n`)
  expect(symbol.user).toContain(`also tagged: ${"m".repeat(100)}\n`)
  expect(symbol.user).not.toContain("n".repeat(101))
  expect(symbol.user).not.toContain("m".repeat(101))
  expect(symbol.partial).toEqual({ cutText: true })
})
it("cuts the symbol's note to 2,000 characters", () => {
  const { user, partial } = buildSymbolPrompt({ ...SYMBOL, description: "x".repeat(5000) })
  expect(user).toContain(`own note on it: ${"x".repeat(2000)}\n`)
  expect(user).not.toContain("x".repeat(2001))
  expect(partial).toEqual({ cutText: true })
})
it("a value exactly at its cap is not cut, and nothing is reported", () => {
  const dream = buildDreamPrompt(
    {
      ...DREAM,
      title: "T".repeat(300),
      symbols: [{ id: 700, name: "n".repeat(100) }, ...names(29)],
    },
    JOURNAL
  )
  expect(dream.user).toContain("T".repeat(300))
  expect(dream.user).toContain("n".repeat(100))
  expect(dream.user).toContain("name-28")
  expect(dream.partial).toBeNull()
  const symbol = buildSymbolPrompt({
    ...SYMBOL,
    name: "n".repeat(100),
    description: "x".repeat(2000),
    dreams: [{ ...TAGGED, title: "T".repeat(300), symbols: names(10) }],
  })
  expect(symbol.user).toContain("x".repeat(2000))
  expect(symbol.user).toContain("name-09")
  expect(symbol.partial).toBeNull()
})
it("a dream without symbols says so instead of an empty list", () => {
  expect(
    buildDreamPrompt({ ...DREAM, symbols: [] }, { totalDreams: 3, symbolCounts: [] }).user
  ).toContain("Symbols: none")
})
it("the symbol prompt lists its dreams whole when they fit", () => {
  const { user, partial } = buildSymbolPrompt({
    id: 500,
    name: "red room",
    description: null,
    totalDreams: 3,
    dreams: [TAGGED, TAGGED, TAGGED],
  })
  for (const part of [
    "red room",
    "tagged on 3 dreams",
    "2026-11-30",
    "Again",
    "happy",
    "also tagged: owl",
    "none",
    "the same curtains",
  ])
    expect(user).toContain(part)
  expect(user).not.toContain("also tagged: red room")
  expect(partial).toBeNull()
})
it("cuts a long tagged dream at SYMBOL_DREAM_EXCERPT_CHARS and reports it", () => {
  const long = { ...TAGGED, description: "b".repeat(SYMBOL_DREAM_EXCERPT_CHARS) + "TAIL" }
  const { user, partial } = buildSymbolPrompt({
    id: 500,
    name: "red room",
    description: "mine",
    totalDreams: 3,
    dreams: [TAGGED, long, TAGGED],
  })
  expect(user).not.toContain("TAIL")
  expect(partial).toEqual({ cutText: true })
})
it("leaves out the oldest dreams beyond MAX_SYMBOL_DREAMS and reports how many", () => {
  // one more than the cap, newest first: the builder cuts them itself, whatever it is given
  const dreams = Array.from({ length: MAX_SYMBOL_DREAMS + 1 }, (_, i) => ({
    ...TAGGED,
    title: `T${i + 1}`,
  }))
  const { user, partial } = buildSymbolPrompt({
    id: 500,
    name: "red room",
    description: null,
    totalDreams: 41,
    dreams,
  })
  expect(user).toContain(`] T${MAX_SYMBOL_DREAMS} |`)
  expect(user).not.toContain(`] T${MAX_SYMBOL_DREAMS + 1} |`)
  expect(user).toContain(`The most recent ${MAX_SYMBOL_DREAMS} follow.`)
  expect(partial).toEqual({ skippedDreams: 11 })
})
it("two symbols with the same name keep their own counts (looked up by id, not by name)", () => {
  const { user } = buildDreamPrompt(
    {
      ...DREAM,
      symbols: [
        { id: 501, name: "owl" },
        { id: 777, name: "owl" },
      ],
    },
    {
      totalDreams: 143,
      symbolCounts: [
        { id: 501, dreams: 7 },
        { id: 777, dreams: 1 },
      ],
    }
  )
  expect(user).toContain("Symbols: owl (in 7 of 143 dreams), owl (in 1 of 143 dreams)\n")
})
it("a symbol's twin by name stays in 'also tagged': only the symbol itself is removed", () => {
  const symbols = [
    { id: 500, name: "red room" },
    { id: 778, name: "red room" },
    { id: 501, name: "owl" },
  ]
  const { user } = buildSymbolPrompt({ ...SYMBOL, dreams: [{ ...TAGGED, symbols }] })
  expect(user).toContain("also tagged: red room, owl\n")
})
it("a symbol's id is for matching only and is never printed", () => {
  for (const { user } of [buildDreamPrompt(DREAM, JOURNAL), buildSymbolPrompt(SYMBOL)])
    for (const id of ["500", "501", "502"]) expect(user).not.toContain(id)
})
it("the system prompt carries the house quotes and the fixed lines", () => {
  for (const { quote } of sheepQuotes) expect(SYSTEM_PROMPT).toContain(quote)
  for (const part of [
    "You are an AI",
    "always answer in English",
    "Plain text only",
    "material to read",
  ])
    expect(SYSTEM_PROMPT).toContain(part)
})
it("the system prompt no longer asks for the dreamer's language", () => {
  expect(SYSTEM_PROMPT).not.toContain("language the dreamer writes in")
})
it("the system prompt asks for one short answer, never a retelling (maintainer, 2026-12-08)", () => {
  expect(SYSTEM_PROMPT).toContain("Never retell")
  expect(SYSTEM_PROMPT).toContain('"Mu."')
  expect(SYSTEM_PROMPT).toContain("never more than 60 words")
  // the first real readings came back long, restating the dream, each with a "Meh!" and a
  // question for breakfast: the lines that asked for those are gone
  expect(SYSTEM_PROMPT).not.toMatch(/80 to 150 words|breakfast|Meh!|TODO/)
})
it("partialNote: a note only when something was left out", () => {
  expect(partialNote("dream", null)).toBeNull()
  expect(partialNote("dream", {})).toBeNull()
  expect(partialNote("dream", { cutText: true })).toBe(PARTIAL_COPY.dreamCut)
  expect(partialNote("symbol", { cutText: true })).toBe(PARTIAL_COPY.symbolCut)
  expect(partialNote("symbol", { skippedDreams: 11 })).toBe(PARTIAL_COPY.symbolSkipped(11))
  expect(partialNote("symbol", { cutText: true, skippedDreams: 11 })).toBe(
    PARTIAL_COPY.symbolBoth(11)
  )
})
it("partialNote: how many dreams were left out, one or more", () => {
  expect(PARTIAL_COPY.symbolSkipped(1)).toMatch(/left out 1 older dream\.$/)
  expect(PARTIAL_COPY.symbolSkipped(11)).toMatch(/left out 11 older dreams\.$/)
  expect(PARTIAL_COPY.symbolBoth(2)).toMatch(/left out 2 older dreams\.$/)
})
it("enum values: N_A is sent as n/a, other underscores become spaces", () => {
  const { user } = buildDreamPrompt({ ...DREAM, recall: "N_A", type: "SLEEP_PARALYSIS" }, JOURNAL)
  expect(user).toContain("Recall: n/a")
  expect(user).not.toContain("n a")
  expect(user).toContain("Type: sleep paralysis")
})
