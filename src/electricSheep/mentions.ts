// The symbols an answer of the electric sheep names, as links inside its sentences (maintainer,
// 2026-12-11: "if an existing symbol is mentioned, custom or built-in, include those as inline
// links in the middle of the sentence", with their icons). The model marks nothing and writes no
// address: our code looks for the names of the caller's own and switched-on symbols in the
// finished text (on the server, `findMentions`) and says where each one stands; the browser cuts
// the text there (`mentionParts`) and puts a link of ours around those words. The text itself
// stays the plain text it was. Pure, and shared by server and client.

// One symbol named in an answer: the words from `start` to `end` of its text (as a string
// counts: UTF-16 units), the symbol's id, and the name of its lucidicon
export type Mention = { start: number; end: number; symbol: number; icon: string }
// A symbol that can be named: one of the caller's own, or a built-in one they switched on
export interface NamedSymbol {
  id: number
  name: string
  icon: string | null // the row's own class ("lucidicon-astral"), or none
  builtIn: boolean
}

export const MAX_MENTIONS = 12 // in one answer: the first ones
// "it", "me", "us": a name this short is too often just a word of the sentence
export const MIN_MENTION_NAME_CHARS = 3

const GLYPH = /^[a-z0-9-]{1,40}$/
const DEFAULT_ICON = "tag" // what the cards and the symbol picker show for a symbol without one

// The name of a symbol's lucidicon, from the class its row holds ("lucidicon-astral",
// "lucidicon lucidicon-tag"); the tag where there is none, as on its card. Never anything but a
// lucidicon's name: the browser puts it into a class.
export function iconName(icon: string | null | undefined): string {
  for (const part of (icon ?? "").split(/\s+/)) {
    const name = /^lucidicon-(.+)$/.exec(part)?.[1]
    if (name !== undefined) return GLYPH.test(name) ? name : DEFAULT_ICON
  }
  return DEFAULT_ICON
}

const oneLine = (name: string) => name.replace(/\s+/g, " ").trim()
// the signs a pattern reads as its own, and no other: under the `u` flag an escape that is not
// needed is an error (a hyphen, as in "sci-fi")
const literally = (words: string) => words.replace(/[\^$\\.*+?()[\]{}|/]/g, "\\$&")
// not inside a longer word: no letter or digit right before it, none right after
const BEFORE = "(?<![\\p{L}\\p{N}])"
const AFTER = "(?![\\p{L}\\p{N}])"

/**
 * Where an answer names the caller's symbols. A name counts as a whole (never inside a longer
 * word), whatever its capitals, and a blank in it is any run of blanks. Each symbol once, where
 * it is named first; of two names in the same place the longer one ("false alarm", not
 * "alarm"); of two symbols with one name the caller's own, not the built-in one. In the text's
 * order, MAX_MENTIONS at most.
 */
export function findMentions(text: string, symbols: readonly NamedSymbol[]): Mention[] {
  if (text === "") return []
  const byName = new Map<string, { name: string; symbol: NamedSymbol }>()
  const theirsFirst = [...symbols].sort(
    (a, b) => Number(a.builtIn) - Number(b.builtIn) || a.id - b.id
  )
  for (const symbol of theirsFirst) {
    const name = oneLine(symbol.name)
    const key = name.toLowerCase()
    if (name.length < MIN_MENTION_NAME_CHARS || byName.has(key)) continue
    byName.set(key, { name, symbol })
  }
  const found: Mention[] = []
  // every place a longer name stands, linked or not: a shorter name is never read inside one
  const taken: { start: number; end: number }[] = []
  const longestFirst = [...byName.values()].sort((a, b) => b.name.length - a.name.length)
  for (const { name, symbol } of longestFirst) {
    const words = name.split(" ").map(literally).join("\\s+")
    let pattern: RegExp
    try {
      pattern = new RegExp(BEFORE + words + AFTER, "giu")
    } catch {
      continue // a name no pattern can be made of names nothing: the answer is not at stake
    }
    const places: { start: number; end: number }[] = []
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0
      const end = start + match[0].length
      // these words are part of a longer name already: its next mention, if there is one
      if (taken.some((other) => start < other.end && other.start < end)) continue
      // linked where it is named first
      if (places.length === 0)
        found.push({ start, end, symbol: symbol.id, icon: iconName(symbol.icon) })
      places.push({ start, end })
    }
    taken.push(...places)
  }
  return found.sort((a, b) => a.start - b.start).slice(0, MAX_MENTIONS)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const wholeNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value)

// A mention as the server makes one: what the tab's storage may hold of it
export function isMention(value: unknown): value is Mention {
  if (!isRecord(value)) return false
  const { start, end, symbol, icon } = value
  return (
    wholeNumber(start) &&
    wholeNumber(end) &&
    start >= 0 &&
    end > start &&
    wholeNumber(symbol) &&
    symbol > 0 &&
    typeof icon === "string" &&
    GLYPH.test(icon)
  )
}

// An answer in parts: its words, and the symbols named in it by the words that name them
export type SaidPart = string | { words: string; mention: Mention }

/**
 * An answer's text cut at its mentions, in order: joined again, the parts are the text. A
 * mention that does not fit the text (past its end, across another one) is left out, and its
 * words stay words. Never throws.
 */
export function mentionParts(text: string, mentions: readonly Mention[] | undefined): SaidPart[] {
  const parts: SaidPart[] = []
  let at = 0
  const inOrder = [...(mentions ?? [])]
    .filter((mention) => isMention(mention) && mention.end <= text.length)
    .sort((a, b) => a.start - b.start)
  for (const mention of inOrder) {
    if (mention.start < at) continue
    if (mention.start > at) parts.push(text.slice(at, mention.start))
    parts.push({ words: text.slice(mention.start, mention.end), mention })
    at = mention.end
  }
  if (at < text.length || parts.length === 0) parts.push(text.slice(at))
  return parts
}

// A link under an answer that leads to a symbol the answer links inside its text already: it
// says nothing new there
export function saidInline(
  href: { pathname: string; query?: Record<string, string | number | undefined> },
  mentions: readonly Mention[] | undefined
): boolean {
  const card = href.query?.id
  if (href.pathname !== "/symbols" || card === undefined) return false
  return (mentions ?? []).some((mention) => String(mention.symbol) === String(card))
}
