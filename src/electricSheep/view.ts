import { MAX_VIEW_Q_CHARS, type LinkPage, type ViewFilters } from "./conversation"
import { dayLine, dreamBlocks, line, tallyLines, type JournalDream, type Tally } from "./journal"
import { filterWords } from "./links"
import { MAX_SYMBOL_NAME_CHARS, clip, type DayOf } from "./prompts"

// What is on someone's screen when they type to the electric sheep (maintainer, 2026-12-10: "so
// that the sheep is always aware of what you see and its properties"). Pure: no db. The browser
// only names things (a day, ids, the filters in its address); every word here comes from the
// caller's own rows, read again by the server (sheepSight.ts).

// for the texts of the dreams on screen that are not in the journal block already
export const VIEW_DREAMS_BUDGET_CHARS = 20_202
// a chart of a long stretch is not listed day by day: its months are in the numbers
const MAX_DAYS_LISTED = 62
// of the bubble chart
export const MAX_VIEW_SYMBOLS = 80

export interface ViewInput {
  page: LinkPage | null
  dayOf: DayOf
  inJournal: Set<number> // the dreams whose text the journal block holds
  // the dream cards on screen, in the page's order; null when the browser named none
  dreams: JournalDream[] | null
  day: string | null // Dreams: the day shown (yyyy-MM-dd)
  symbols: string[] | null // Symbols: the names on the cards on screen
  // Search: the filters in words (the labels a link to this search would carry) and their count
  search: { words: string[]; found: number } | null
  // Stats: what the charts are drawn from, in words, and the numbers behind them
  stats: {
    words: string[]
    numbers: Tally
    symbols: { name: string; builtIn: boolean; dreams: number }[] // most used first
    customOnly: boolean // the bubble chart's box
  } | null
}

const plural = (count: number, one: string, many = one + "s") => (count === 1 ? one : many)

// A symbol's name is the one thing of a symbol a dreamer writes that is printed here, and nothing
// caps it when it is made: one line of a name's length, as in the journal block.
const symbolName = (name: string) => line(name, MAX_SYMBOL_NAME_CHARS)
// a filter in words: a name, an enum's word, or the search's own words in quotes
const filterWord = (word: string) => line(word, MAX_VIEW_Q_CHARS + 2)

/**
 * The filters of a Search or Stats page in the words a link to it would carry (links.ts). A
 * symbol their list does not hold (a built-in one switched off since, or an id that is nobody's
 * here) is counted with but cannot be named: it is said, so the words and the count agree.
 */
export function viewFilterWords(filters: ViewFilters, names: Map<number, string>): string[] {
  const ids = filters.symbolIds ?? []
  const known = ids.flatMap((id) => {
    const name = names.get(id)
    return name === undefined ? [] : [clip(name, MAX_SYMBOL_NAME_CHARS).text]
  })
  return [
    ...filterWords({
      q: filters.q?.replace(/\s+/g, " ").trim() || null,
      symbolNames: known,
      favorite: filters.favorite,
      type: filters.type ?? [],
      time: filters.time ?? [],
      recall: filters.recall ?? [],
      mood: filters.mood ?? [],
      range: filters.range,
      custom: filters.custom,
    }),
    ...(known.length < ids.length ? ["a symbol that is not on their list"] : []),
  ]
}

// The dream cards on screen. One that the journal block holds is named by its line only.
function onScreen(input: ViewInput, dreams: JournalDream[]): string[] {
  const { blocks, sent } = dreamBlocks(dreams, input.dayOf, VIEW_DREAMS_BUDGET_CHARS, {
    ids: input.inJournal,
    where: "its text is among the dreams of the journal above",
  })
  return [
    ...blocks,
    ...(sent.length < dreams.length
      ? [`(of the ${dreams.length} on screen, the first ${sent.length} are here.)`]
      : []),
  ]
}

function dreamsPage(input: ViewInput): string[] | null {
  if (input.day === null && input.dreams === null) return null
  const dreams = input.dreams ?? []
  // without a day the list is not one day's (the page's own search by words), and a day can
  // have more dreams than one page of the list shows: what is said is what is on screen
  const { day } = input
  const where = `On their screen: the Dreams page${day === null ? "" : `, on ${dayLine(day)}`}.`
  if (dreams.length === 0) {
    return [
      `${where} ${
        day === null ? "No dream is on screen." : "No dream is written down on that day."
      }`,
    ]
  }
  const ofDay = day === null ? "" : " of that day"
  return [
    `${where} ${
      dreams.length === 1 ? `This dream${ofDay} is` : `These ${dreams.length} dreams${ofDay} are`
    } on screen:`,
    ...onScreen(input, dreams),
  ]
}

function searchPage(input: ViewInput): string[] | null {
  if (input.search === null) return null
  const { words, found } = input.search
  const dreams = input.dreams ?? []
  const lines = [
    "On their screen: the Search page.",
    words.length > 0
      ? `The filters in use: ${words.map(filterWord).join(", ")}.`
      : "No filter is set: the whole journal is the result.",
  ]
  if (found === 0) return [...lines, "They find no dreams."]
  lines.push(
    `They find ${found} ${plural(found, "dream")}.${
      dreams.length > 0
        ? ` ${
            dreams.length === 1 ? "This one is" : `These ${dreams.length} are`
          } on screen, in the page's order:`
        : ""
    }`
  )
  return [...lines, ...onScreen(input, dreams)]
}

function symbolsPage(input: ViewInput): string[] | null {
  if (input.symbols === null) return null
  if (input.symbols.length === 0) {
    return ["On their screen: the Symbols page; no symbol's card is on screen."]
  }
  return [
    `On their screen: the Symbols page, with the cards of these symbols: ${input.symbols
      .map(symbolName)
      .join(", ")}. What the site knows of each is in the list of their symbols above.`,
  ]
}

function statsPage(input: ViewInput): string[] | null {
  if (input.stats === null) return null
  const { words, numbers, symbols, customOnly } = input.stats
  const lines = [
    "On their screen: the Stats page.",
    `The charts are drawn from: ${
      words.length > 0 ? words.map(filterWord).join(", ") : "the whole journal"
    }.`,
  ]
  if (numbers.dreams === 0) return [...lines, "No dream is in it: the charts are empty."]
  const [dreams, ...rest] = tallyLines(numbers)
  lines.push(
    "The numbers behind the charts, counted by the site: exact, use them as they are.",
    dreams!,
    ...(numbers.byDay.length <= MAX_DAYS_LISTED
      ? [
          `- by day, newest first: ${numbers.byDay
            .map(([day, count]) => `${day}: ${count}`)
            .join(", ")}`,
        ]
      : []),
    ...rest
  )
  if (symbols.length > 0) {
    const listed = symbols.slice(0, MAX_VIEW_SYMBOLS)
    lines.push(
      `- the symbols of the bubble chart, as "name (custom or built-in): dreams": ${listed
        .map(
          (symbol) =>
            `${symbolName(symbol.name)} (${symbol.builtIn ? "built-in" : "custom"}): ${
              symbol.dreams
            }`
        )
        .join(", ")}${
        listed.length < symbols.length ? `, and ${symbols.length - listed.length} more` : ""
      }`,
      customOnly
        ? "The bubble chart's custom only box is ticked: it shows only the ones they made up."
        : "The bubble chart's custom only box is not ticked: it shows all of them."
    )
  } else {
    lines.push("- no symbol is tagged on these dreams: the bubble chart is empty")
  }
  lines.push(
    "The sleep chart, when they have one, is not sent to you as it is drawn: their most recent bedtimes and wake-up times are in the journal while bedtime tracking is on."
  )
  return lines
}

/**
 * The page in view as one block of a typed message's prompt, between <view> tags; null on a page
 * that shows nothing of the journal, and when the browser said nothing about what it shows.
 */
export function buildView(input: ViewInput): string | null {
  const lines =
    input.page === "dreams"
      ? dreamsPage(input)
      : input.page === "search"
      ? searchPage(input)
      : input.page === "symbols"
      ? symbolsPage(input)
      : input.page === "stats"
      ? statsPage(input)
      : null
  return lines === null ? null : ["<view>", ...lines, "</view>"].join("\n")
}
