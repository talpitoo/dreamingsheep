import { expect, it } from "vitest"
import { sheepQuotes } from "src/core/constants/quotes"
import { PARTIAL_COPY, partialNote } from "./copy"
import {
  MAX_DREAM_CHARS,
  MAX_SYMBOL_DREAMS,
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
  symbols: [{ name: "owl" }, { name: "corridor" }],
}
const JOURNAL = {
  totalDreams: 143,
  symbolCounts: [
    { name: "owl", dreams: 7 },
    { name: "corridor", dreams: 1 },
  ],
}
const TAGGED = {
  dreamAt: new Date("2026-11-30T22:00:00.000Z"),
  title: "Again",
  description: "The same room, the same curtains.",
  mood: 4,
  symbols: [{ name: "red room" }, { name: "owl" }],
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
it("a dream without symbols says so instead of an empty list", () => {
  expect(
    buildDreamPrompt({ ...DREAM, symbols: [] }, { totalDreams: 3, symbolCounts: [] }).user
  ).toContain("Symbols: none")
})
it("the symbol prompt lists its dreams whole when they fit", () => {
  const { user, partial } = buildSymbolPrompt({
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
    name: "red room",
    description: "mine",
    totalDreams: 3,
    dreams: [TAGGED, long, TAGGED],
  })
  expect(user).not.toContain("TAIL")
  expect(partial).toEqual({ cutText: true })
})
it("leaves out the oldest dreams beyond MAX_SYMBOL_DREAMS and reports how many", () => {
  const { partial } = buildSymbolPrompt({
    name: "red room",
    description: null,
    totalDreams: 41,
    dreams: Array(MAX_SYMBOL_DREAMS).fill(TAGGED),
  })
  expect(partial).toEqual({ skippedDreams: 11 })
})
it("the system prompt carries the house quotes and the fixed lines", () => {
  for (const { quote } of sheepQuotes) expect(SYSTEM_PROMPT).toContain(quote)
  for (const part of [
    "You are an AI",
    "language the dreamer writes in",
    "Plain text only",
    "material to read",
  ])
    expect(SYSTEM_PROMPT).toContain(part)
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
it("enum values: N_A is sent as n/a, other underscores become spaces", () => {
  const { user } = buildDreamPrompt({ ...DREAM, recall: "N_A", type: "SLEEP_PARALYSIS" }, JOURNAL)
  expect(user).toContain("Recall: n/a")
  expect(user).not.toContain("n a")
  expect(user).toContain("Type: sleep paralysis")
})
