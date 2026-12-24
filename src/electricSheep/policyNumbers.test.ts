import { readFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { MAX_HISTORY_CHARS } from "./chatPrompt"
import { MAX_EXCHANGES, MAX_HISTORY_TEXT_CHARS, MAX_MESSAGE_CHARS } from "./conversation"
import {
  JOURNAL_DREAMS_BUDGET_CHARS,
  JOURNAL_SYMBOLS_BUDGET_CHARS,
  MAX_JOURNAL_DREAMS,
  MAX_LISTED_NOTE_CHARS,
} from "./journal"
import { MAX_JOURNAL_NIGHTS } from "./nights"
import { MAX_DREAM_CHARS, MAX_SYMBOL_DREAMS, SYMBOL_DREAMS_BUDGET_CHARS } from "./prompts"
import { linkedCardTexts } from "./siteText"
import { VIEW_DREAMS_BUDGET_CHARS } from "./view"

// The Privacy Policy says how much the electric sheep sends, in numbers, and the code decides it.
// Each number the policy quotes is written here from its constant: change a limit and this test
// names the sentence of the policy to change with it (and the policy's date: copyStamps.test.ts).
// The other way round too: a number the policy, the Terms or the FAQ quote that no constant backs
// fails, unless it is listed in NOT_CODE with what it is.

const cards = (file: string) =>
  [...linkedCardTexts(readFileSync(path.join(process.cwd(), file), "utf8")).values()].join("\n")
const POLICY = cards("src/pages/privacy-policy/index.tsx")
const TEXTS = {
  "Privacy Policy": POLICY,
  Terms: cards("src/pages/terms-of-service/index.tsx"),
  FAQ: cards("src/pages/faq/index.tsx"),
}

const n = (value: number) => value.toLocaleString("en-US")
const WORDS: Record<number, string> = { 20: "twenty" }
const words = (value: number) => WORDS[value] ?? `(no word for ${value} in WORDS)`

// [the policy's words, the constants behind them]
const SAID: [string, string][] = [
  [`text beyond ${n(MAX_DREAM_CHARS)} characters is cut off`, "MAX_DREAM_CHARS (prompts.ts)"],
  [
    `as many as fit into ${n(SYMBOL_DREAMS_BUDGET_CHARS)} characters (${n(
      MAX_SYMBOL_DREAMS
    )} dreams at most)`,
    "SYMBOL_DREAMS_BUDGET_CHARS, MAX_SYMBOL_DREAMS (prompts.ts)",
  ],
  [
    `cut off beyond ${n(MAX_DREAM_CHARS)} characters, as for a dream of its own`,
    "MAX_DREAM_CHARS (prompts.ts)",
  ],
  [
    `what you typed (up to ${n(MAX_MESSAGE_CHARS)} characters)`,
    "MAX_MESSAGE_CHARS (conversation.ts)",
  ],
  [
    `the last ${words(MAX_EXCHANGES * 2)} things said in it`,
    "MAX_EXCHANGES (conversation.ts), two texts an exchange",
  ],
  [
    `each cut off beyond ${n(MAX_HISTORY_TEXT_CHARS)} characters, ${n(MAX_HISTORY_CHARS)} in all`,
    "MAX_HISTORY_TEXT_CHARS (conversation.ts), MAX_HISTORY_CHARS (chatPrompt.ts)",
  ],
  [
    `your note on the ones you made, cut off beyond ${n(MAX_LISTED_NOTE_CHARS)} characters`,
    "MAX_LISTED_NOTE_CHARS (journal.ts)",
  ],
  [
    `as many symbols as fit into ${n(JOURNAL_SYMBOLS_BUDGET_CHARS)} characters`,
    "JOURNAL_SYMBOLS_BUDGET_CHARS (journal.ts)",
  ],
  [
    `your most recent dreams, as many as fit into ${n(JOURNAL_DREAMS_BUDGET_CHARS)} characters (${n(
      MAX_JOURNAL_DREAMS
    )} dreams at most)`,
    "JOURNAL_DREAMS_BUDGET_CHARS, MAX_JOURNAL_DREAMS (journal.ts)",
  ],
  [
    `your bedtimes and wake-up times of your ${n(MAX_JOURNAL_NIGHTS)} most recent days with one`,
    "MAX_JOURNAL_NIGHTS (nights.ts)",
  ],
  [
    `the names of their symbols and the text (cut off beyond ${n(MAX_DREAM_CHARS)} characters)`,
    "MAX_DREAM_CHARS (prompts.ts), for the journal's dreams",
  ],
  [
    `as many as fit into ${n(VIEW_DREAMS_BUDGET_CHARS)} characters`,
    "VIEW_DREAMS_BUDGET_CHARS (view.ts)",
  ],
]

// numbers in those texts that are not a limit of the code, each with what it is
const NOT_CODE: Record<string, string> = {
  "18": "the electric sheep's age",
  "16": "the site's age",
  "90": "days a backup is kept (and the Fun Stuff's 90 dream-days)",
  "2": "years before an inactive account may be deleted; a footnote",
  "30": "days before a sign-up that was never confirmed may be deleted",
  "1": "a footnote",
  "3": "3 a.m., the FAQ's hour for a bedtime",
  "100": "no system is 100% secure",
  "24": "24/7 uptime",
  "7": "24/7 uptime",
  "2026": "a date",
  "2025": "a date",
}

describe("the numbers the Privacy Policy quotes are the code's", () => {
  it.each(SAID)("the Privacy Policy says: %s (%s)", (words) => {
    expect(POLICY).toContain(words)
  })

  it.each(Object.entries(TEXTS))(
    "every number %s quotes is a limit of the code or listed",
    (_, text) => {
      const rest = SAID.reduce((left, [words]) => left.split(words).join(" "), text)
      // a number on its own: not the 3 of "S3", nor a word like "3rd"
      const unexplained = [...rest.matchAll(/(?<![A-Za-z\d])\d[\d,]*(?![A-Za-z])/g)]
        .map(([number]) => number.replace(/,$/, ""))
        .filter((number) => !(number in NOT_CODE))
      expect(unexplained, "add each to SAID with its constant, or to NOT_CODE").toEqual([])
    }
  )
})
