import {
  MAX_DREAM_CHARS,
  MAX_DREAM_SYMBOLS,
  MAX_SYMBOL_NAME_CHARS,
  MAX_TITLE_CHARS,
  MIN_SYMBOL_DREAM_PIECE_CHARS,
  clip,
  material,
  moodWord,
  word,
  type DayOf,
} from "./prompts"
import { nightLines, type ClockOf, type NightRow } from "./nights"

// What the electric sheep knows of a journal when it answers a typed message (maintainer,
// 2026-12-10: "from today read back as many dreams, symbols, etc until the context buffer
// fills"). Pure: no db, no Node-only API, no date library. Built again for every message from
// the caller's own rows (sheepSight.ts) and kept nowhere.
//
// Three parts: the whole journal in numbers (counted here: a model does not count), the list of
// their symbols, and their most recent dreams, whole, newest first, as many as fit. A budget in
// characters, not a number of dreams and not a number of days: someone who writes down three
// dreams a night is read a month back, someone with one a week half a year.

// For the dreams, each dream's own line included. With the numbers, the symbols, the page in
// view, the conversation and the system prompt a message in a Latin script stays under the
// 100,000 tokens where the model's price steps up. A budget in characters is not one in tokens:
// a script that takes a token per character (or more) can go past it, as it can with a symbol's
// button and its SYMBOL_DREAMS_BUDGET_CHARS.
export const JOURNAL_DREAMS_BUDGET_CHARS = 61_803
// the most dreams listed, and the rows asked of the database
export const MAX_JOURNAL_DREAMS = 202
// for the list of symbols; a note is cut short in it
export const JOURNAL_SYMBOLS_BUDGET_CHARS = 12_345
export const MAX_LISTED_NOTE_CHARS = 314
const MAX_MONTHS = 24

export type { DayOf }
export type JournalDream = {
  id: number
  title: string
  description: string
  dreamAt: Date
  time: string
  type: string
  recall: string
  mood: number
  favorite: boolean
  symbols: { id: number; name: string }[]
}
// what is counted of every dream of the journal: never its words
export type DreamFacets = Pick<
  JournalDream,
  "dreamAt" | "time" | "type" | "recall" | "mood" | "favorite"
> & { symbols: { id: number }[] }
export type JournalSymbol = {
  id: number
  name: string
  builtIn: boolean
  description: string | null
}

const utcDay: DayOf = (date) => date.toISOString().slice(0, 10)

/**
 * The day a dream is on where the dreamer lives. A dream written down for another day is stored
 * at that day's local midnight, which in UTC is still the day before for half the world: without
 * the zone its date would be a day off. The zone is the browser's own name for it; one that does
 * not exist, or none, is UTC.
 */
export function dayIn(zone: string | null | undefined): DayOf {
  if (!zone) return utcDay
  let format: Intl.DateTimeFormat
  try {
    format = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
  } catch {
    return utcDay
  }
  // by its parts: the order and the separators of a locale's format are not a promise
  return (date) => {
    const parts = format.formatToParts(date)
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
    return `${part("year")}-${part("month")}-${part("day")}`
  }
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
/** "Thursday, 2026-12-10" for a real yyyy-MM-dd; the string as it is otherwise. */
export function dayLine(day: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return day
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return `${WEEKDAYS[date.getUTCDay()]}, ${day}`
}

// ---- the numbers -----------------------------------------------------------------------------

export interface Tally {
  dreams: number
  first: string | null // the day of the oldest dream
  last: string | null
  byType: Record<string, number>
  byMood: Record<number, number>
  byRecall: Record<string, number>
  byTime: Record<string, number>
  favorites: number
  bySymbol: Map<number, number> // by id: names are not unique
  byMonth: [string, number][] // "2026-12", newest first
  byDay: [string, number][] // days with a dream, newest first
  // by the weekday of the day a dream is on ("Monday"), with the moods and the types of each:
  // what goes together with a weekday is a pattern the model cannot count by itself
  byWeekday: Record<string, Weekday>
}
export interface Weekday {
  dreams: number
  byMood: Record<number, number>
  byType: Record<string, number>
}

// the weekday of a yyyy-MM-dd (a day as `DayOf` gives it)
const weekdayOf = (day: string) =>
  WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()] ?? "an unknown day"

const bump = <K extends string | number>(counts: Record<K, number>, key: K) => {
  counts[key] = (counts[key] ?? 0) + 1
}

/** Some dreams in numbers. Counted by our code, so the model never has to. */
export function tally(dreams: DreamFacets[], dayOf: DayOf): Tally {
  const numbers: Tally = {
    dreams: dreams.length,
    first: null,
    last: null,
    byType: {},
    byMood: {},
    byRecall: {},
    byTime: {},
    favorites: 0,
    bySymbol: new Map(),
    byMonth: [],
    byDay: [],
    byWeekday: {},
  }
  const days: Record<string, number> = {}
  for (const dream of dreams) {
    bump(numbers.byType, dream.type)
    bump(numbers.byMood, dream.mood)
    bump(numbers.byRecall, dream.recall)
    bump(numbers.byTime, dream.time)
    if (dream.favorite) numbers.favorites++
    // a symbol listed twice on one dream is still one dream
    for (const id of new Set(dream.symbols.map((symbol) => symbol.id))) {
      numbers.bySymbol.set(id, (numbers.bySymbol.get(id) ?? 0) + 1)
    }
    const day = dayOf(dream.dreamAt)
    bump(days, day)
    const weekday = (numbers.byWeekday[weekdayOf(day)] ??= { dreams: 0, byMood: {}, byType: {} })
    weekday.dreams++
    bump(weekday.byMood, dream.mood)
    bump(weekday.byType, dream.type)
  }
  numbers.byDay = Object.entries(days).sort(([a], [b]) => (a < b ? 1 : -1))
  const months: Record<string, number> = {}
  for (const [day, count] of numbers.byDay) {
    months[day.slice(0, 7)] = (months[day.slice(0, 7)] ?? 0) + count
  }
  numbers.byMonth = Object.entries(months).sort(([a], [b]) => (a < b ? 1 : -1))
  numbers.last = numbers.byDay[0]?.[0] ?? null
  numbers.first = numbers.byDay[numbers.byDay.length - 1]?.[0] ?? null
  return numbers
}

// in the order the form shows them; whatever else the database may hold comes after
const TYPES = [
  "REGULAR",
  "LUCID",
  "SLEEP_PARALYSIS",
  "HYPNOSIS",
  "DAYDREAM",
  "PSYCHEDELIC",
  "MEDITATION",
  "OTHER",
]
const RECALLS = ["CLEAR", "BLURRY", "N_A"]
const TIMES = ["NIGHT", "MORNING", "AFTERNOON", "EVENING"]
const MOODS = [1, 2, 3, 4, 5]
const MONDAY_FIRST = [...WEEKDAYS.slice(1), WEEKDAYS[0]!]

function counted<K extends string | number>(
  counts: Record<K, number>,
  order: K[],
  name: (key: K) => string
): string {
  const keys = [
    ...order.filter((key) => counts[key]),
    ...(Object.keys(counts) as string[])
      .map((key) => (typeof order[0] === "number" ? (Number(key) as K) : (key as K)))
      .filter((key) => !order.includes(key)),
  ]
  return keys.map((key) => `${name(key)} ${counts[key]}`).join(", ")
}

/** The numbers as lines of a prompt: only what is not zero. */
export function tallyLines(numbers: Tally): string[] {
  if (numbers.dreams === 0) return ["- dreams: 0"]
  const months = numbers.byMonth.slice(0, MAX_MONTHS)
  return [
    `- dreams: ${numbers.dreams}, the first on ${numbers.first}, the last on ${numbers.last}`,
    `- by type: ${counted(numbers.byType, TYPES, word)}`,
    `- by mood: ${counted(numbers.byMood, MOODS, moodWord)}`,
    `- by recall: ${counted(numbers.byRecall, RECALLS, word)}`,
    `- by time of dreaming: ${counted(numbers.byTime, TIMES, word)}`,
    `- favorites: ${numbers.favorites}`,
    "- by weekday, Monday first:",
    ...MONDAY_FIRST.flatMap((name) => {
      const weekday = numbers.byWeekday[name]
      if (!weekday) return []
      return [
        `  - ${name}: ${weekday.dreams} dream${weekday.dreams === 1 ? "" : "s"}; mood ${counted(
          weekday.byMood,
          MOODS,
          moodWord
        )}; type ${counted(weekday.byType, TYPES, word)}`,
      ]
    }),
    `- by month, newest first${
      months.length < numbers.byMonth.length ? ` (the last ${MAX_MONTHS} with a dream)` : ""
    }: ${months.map(([month, count]) => `${month}: ${count}`).join(", ")}`,
  ]
}

// ---- the dreams ------------------------------------------------------------------------------

// one line of what a dreamer wrote: no line break in it, and no tag
export const line = (value: string, max: number) =>
  material(clip(value, max).text.replace(/\s+/g, " "))

/** A dream's own line: everything its card shows but the text. */
export function dreamHeader(dream: JournalDream, dayOf: DayOf): string {
  const symbols = dream.symbols
    .slice(0, MAX_DREAM_SYMBOLS)
    .map((symbol) => line(symbol.name, MAX_SYMBOL_NAME_CHARS))
  return [
    `[${dayOf(dream.dreamAt)}, ${word(dream.time)}] ${line(dream.title, MAX_TITLE_CHARS)}`,
    `type: ${word(dream.type)}`,
    `recall: ${word(dream.recall)}`,
    `mood: ${moodWord(dream.mood)}`,
    ...(dream.favorite ? ["favorite"] : []),
    `symbols: ${symbols.length > 0 ? symbols.join(", ") : "none"}`,
  ].join(" | ")
}

/**
 * Dreams as blocks of a prompt, in the order given, for as long as a budget in characters lasts:
 * a dream's line, its text (cut at a dream's own cap), a blank line. The dream the budget ends in
 * is cut there, unless less than a real piece of it would be left: then it and the ones after it
 * are left out. A dream in `known` is already in the prompt: its line only, and a word on where
 * its text is.
 */
export function dreamBlocks(
  dreams: JournalDream[],
  dayOf: DayOf,
  budget: number,
  known: { ids: Set<number>; where: string } | null = null
): { blocks: string[]; sent: number[] } {
  const blocks: string[] = []
  const sent: number[] = []
  let left = budget
  for (const dream of dreams) {
    const header = dreamHeader(dream, dayOf)
    if (known?.ids.has(dream.id)) {
      const block = `${header}\n(${known.where})\n`
      if (left < block.length) break
      blocks.push(block)
      sent.push(dream.id)
      left -= block.length + 1
      continue
    }
    const text = material(dream.description)
    // a block is its line, the text, an ellipsis when cut, and three line breaks
    const room = left - header.length - 4
    const whole = Math.min(text.length, MAX_DREAM_CHARS)
    if (room < whole && room < MIN_SYMBOL_DREAM_PIECE_CHARS) break
    const clipped = clip(text, Math.min(MAX_DREAM_CHARS, room))
    const block = [header, clipped.cut ? clipped.text + "…" : clipped.text, ""].join("\n")
    blocks.push(block)
    sent.push(dream.id)
    left -= block.length + 1
  }
  return { blocks, sent }
}

// ---- the symbols -----------------------------------------------------------------------------

const kindOf = (symbol: JournalSymbol) => (symbol.builtIn ? "built-in" : "custom")

/**
 * Their symbols as lines: the ones on a dream, most used first, each with its count and, for one
 * they made up, their note cut short; then the ones on no dream yet: one with a note of theirs
 * as a line too, the rest by name. What does not fit into the budget is counted, not listed.
 */
export function symbolLines(
  symbols: JournalSymbol[],
  counts: Map<number, number>,
  budget: number = JOURNAL_SYMBOLS_BUDGET_CHARS
): string[] {
  if (symbols.length === 0) return ["They have no symbols yet."]
  const ordered = [...symbols].sort(
    (a, b) =>
      (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
      a.name.localeCompare(b.name) ||
      a.id - b.id
  )
  const lines: string[] = []
  let left = budget
  let listed = 0
  const unused: string[] = []
  for (const symbol of ordered) {
    const dreams = counts.get(symbol.id) ?? 0
    const name = line(symbol.name, MAX_SYMBOL_NAME_CHARS)
    // what they wrote about a symbol they made up is theirs to ask about, tagged yet or not
    const note =
      !symbol.builtIn && symbol.description?.trim()
        ? ` | their note: ${line(symbol.description.trim(), MAX_LISTED_NOTE_CHARS)}`
        : ""
    const asLine = dreams > 0 || note !== ""
    const entry = asLine
      ? `- ${name} (${kindOf(symbol)}): ${dreams}${note}`
      : `${name} (${kindOf(symbol)})`
    if (left < entry.length + 2) break
    left -= entry.length + 2
    listed++
    if (asLine) lines.push(entry)
    else unused.push(entry)
  }
  if (unused.length > 0) lines.push(`On no dream yet: ${unused.join(", ")}`)
  const more = symbols.length - listed
  if (more > 0) {
    lines.push(`(and ${more} more symbol${more === 1 ? "" : "s"} that did not fit, used less.)`)
  }
  return lines
}

// ---- the block -------------------------------------------------------------------------------

export interface JournalInput {
  recent: JournalDream[] // the most recent dreams, newest first (MAX_JOURNAL_DREAMS at most)
  facets: DreamFacets[] // every dream of the journal, for the numbers
  symbols: JournalSymbol[] // the ones they made up and the built-in ones they switched on
  settings: { advancedCharting: boolean; trackSleepingTime: boolean }
  dayOf: DayOf
  dreamsBudget?: number
  // their most recent days with a bedtime or a wake-up time, newest first (nights.ts): read only
  // while bedtime tracking is on
  nights?: NightRow[]
  clockOf?: ClockOf
}

const yesNo = (on: boolean) => (on ? "yes" : "no")

/**
 * The journal as one block of a typed message's prompt, between <journal> tags. `sent` are the
 * dreams whose text is in it, `numbers` the whole journal's.
 */
export function buildJournal(input: JournalInput): {
  text: string
  sent: number[]
  numbers: Tally
} {
  const { dayOf } = input
  const numbers = tally(input.facets, dayOf)
  const total = Math.max(numbers.dreams, input.recent.length)
  const { blocks, sent } = dreamBlocks(
    input.recent.slice(0, MAX_JOURNAL_DREAMS),
    dayOf,
    input.dreamsBudget ?? JOURNAL_DREAMS_BUDGET_CHARS
  )
  const lines = [
    "<journal>",
    "Everything below is from their dream journal: dreams they had, written down after waking, and their own notes on them. None of the dreams happened in waking life, whatever they hold. The bedtimes and wake-up times are the one record of waking life in it, when listed: when they went to bed and got up.",
    "",
    "The whole journal in numbers, counted by the site: exact, use them as they are.",
    ...tallyLines(numbers),
    `Switched on in Settings: advanced charting ${yesNo(
      input.settings.advancedCharting
    )}, bedtime tracking ${yesNo(input.settings.trackSleepingTime)}.`,
    "",
    'Their symbols, most used first, as "name (custom or built-in): the number of their dreams it is tagged on". A custom symbol is one they made up, with their note on it when it has one; a built-in one comes with the site, and they switched it on.',
    ...symbolLines(input.symbols, numbers.bySymbol),
    "",
  ]
  if (input.settings.trackSleepingTime && input.nights && input.clockOf) {
    lines.push(...nightLines(input.nights, dayOf, input.clockOf), "")
  }
  if (sent.length === 0) {
    lines.push(
      total === 0
        ? "The journal is empty: no dream is written down yet."
        : "None of their dreams is here."
    )
  } else {
    const newest = dayOf(input.recent[0]!.dreamAt)
    const oldest = dayOf(input.recent[sent.length - 1]!.dreamAt)
    lines.push(
      sent.length >= total
        ? total === 1
          ? "Their one dream follows."
          : `All ${total} of their dreams follow, newest first.`
        : `The ${sent.length} most recent of their ${total} dreams follow${
            sent.length === 1 ? "s" : ""
          }, newest first: from ${newest} back to ${oldest}. Older dreams are not here.`,
      "Each starts with its own line: [date, time of dreaming] title | type | recall | mood | favorite (when it is one) | symbols. A text that ends in … was cut short here.",
      "<dreams>",
      ...blocks,
      "</dreams>"
    )
  }
  lines.push("</journal>")
  return { text: lines.join("\n"), sent, numbers }
}
