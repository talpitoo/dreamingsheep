import db, { type DreamTime, type DreamType, type RecallTime } from "db"
import { dreamWhere } from "src/core/clientFilter"
import {
  buildDreamSearchWhere,
  type DreamSearchValues,
} from "src/dreams/utils/buildDreamSearchWhere"
import type { SayInput } from "./chatPrompt"
import type { ViewFilters } from "./conversation"
import { sentAlong } from "./copy"
import type { NamedSymbol } from "./mentions"
import {
  MAX_JOURNAL_DREAMS,
  buildJournal,
  dayIn,
  tally,
  type DayOf,
  type JournalDream,
  type Tally,
} from "./journal"
import { buildDreamAbout, buildSymbolAbout } from "./prompts"
import { MAX_JOURNAL_NIGHTS, clockIn } from "./nights"
import { NAMED_SYMBOL, ownAndSwitchedOn } from "./symbolMentions"
import { buildView, viewFilterWords, type ViewInput } from "./view"

// What the electric sheep sees when it answers a typed message (maintainer, 2026-12-10): the
// journal, the page in view and the card it stands on. Read here, for every message, from the
// caller's own rows, and kept nowhere. The browser only names things (ids, a day, the filters of
// its address): every id is looked up again under `userId`, so an id that is somebody else's
// names nothing. Nothing here throws with a text of the user's, and nothing is logged.

const DREAM = {
  id: true,
  title: true,
  description: true,
  dreamAt: true,
  time: true,
  type: true,
  recall: true,
  mood: true,
  favorite: true,
  symbols: { select: { id: true, name: true } },
} as const
// what is counted of a dream: never its words
const FACETS = {
  dreamAt: true,
  time: true,
  type: true,
  recall: true,
  mood: true,
  favorite: true,
} as const

export interface SheepSight {
  journal: string // between <journal> tags
  view: string | null // between <view> tags
  card: string | null
  came: string // what went along, in the placeholder's words (copy.ts)
  // for the links under the answer and the symbols it names: the caller's own and switched-on
  // symbols, and which Stats page they have
  symbols: NamedSymbol[]
  advancedCharting: boolean
}

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`

// The filters of a Search or Stats page as a filter of the database: the same one the page
// itself asks with (buildDreamSearchWhere), and the stretch of time as the browser cut it, at
// its own midnight: the server never cuts one itself (a range arrives with its bounds, or its
// filters were not believed: parseView). Always under `userId`.
function whereOf(userId: number, filters: ViewFilters) {
  const values: DreamSearchValues = {
    q: filters.q,
    favorite: filters.favorite,
    time: filters.time as DreamTime[] | undefined,
    mood: filters.mood,
    recall: filters.recall as RecallTime[] | undefined,
    type: filters.type as DreamType[] | undefined,
    symbolIds: filters.symbolIds,
  }
  const ranged = filters.range && filters.range !== "all" ? filters.bounds : null
  return {
    AND: [
      dreamWhere(buildDreamSearchWhere(values)),
      ...(ranged ? [{ dreamAt: { gte: new Date(ranged.gte), lte: new Date(ranged.lte) } }] : []),
      { userId },
    ],
  }
}

// A read that names what the browser named. Should one fail all the same, it must not take the
// message with it, and its error must not reach the log (rpc-server logs every throw, and a
// database error prints the filter it was given: the search's words). One line, the error's
// kind only, as the provider's failure line.
async function quietly<T>(part: string, otherwise: T, read: () => Promise<T>): Promise<T> {
  try {
    return await read()
  } catch (error) {
    console.warn(
      `[electric-sheep] sight failure part=${part} error=${
        error instanceof Error ? error.constructor.name : "unknown"
      }`
    )
    return otherwise
  }
}

// The page in view: the block, and a few words on it for the placeholder
async function viewOf(
  userId: number,
  said: SayInput,
  known: { sent: Set<number>; names: Map<number, string>; dayOf: DayOf }
): Promise<{ text: string | null; words: string | null; dreams: Map<number, JournalDream> }> {
  const { page, view } = said
  const onScreen = new Map<number, JournalDream>()
  const nothing = { text: null, words: null, dreams: onScreen }
  if (!view || !page) return nothing
  const input: ViewInput = {
    page,
    dayOf: known.dayOf,
    inJournal: known.sent,
    dreams: null,
    day: null,
    symbols: null,
    search: null,
    stats: null,
  }
  let words: string | null = null

  // the dream cards on screen, in the page's order: the caller's own, whatever was named
  if ((page === "dreams" || page === "search") && view.dreams) {
    const rows = await db.dream.findMany({
      where: { id: { in: view.dreams }, userId },
      select: DREAM,
    })
    for (const row of rows) onScreen.set(row.id, row)
    input.dreams = view.dreams.flatMap((id) => onScreen.get(id) ?? [])
  }

  if (page === "dreams") {
    input.day = view.day ?? null
    if (input.day !== null || input.dreams !== null) {
      words = `the Dreams page${input.day ? ` on ${input.day}` : ""} with ${plural(
        input.dreams?.length ?? 0,
        "dream"
      )}`
    }
  } else if (page === "search" && view.search) {
    const found = await db.dream.count({ where: whereOf(userId, view.search) })
    input.search = { words: viewFilterWords(view.search, known.names), found }
    words = `the Search page: ${plural(found, "dream")} found, ${
      input.dreams?.length ?? 0
    } on screen`
  } else if (page === "symbols" && view.symbols) {
    input.symbols = view.symbols.flatMap((id) => known.names.get(id) ?? [])
    words = `the Symbols page with ${plural(input.symbols.length, "symbol")}`
  } else if (page === "stats" && view.stats) {
    const rows = await db.dream.findMany({
      where: whereOf(userId, view.stats),
      select: { ...FACETS, symbols: { select: { id: true, name: true, builtIn: true } } },
    })
    const numbers = tally(rows, known.dayOf)
    const symbols = new Map<number, { name: string; builtIn: boolean }>()
    for (const row of rows) for (const symbol of row.symbols) symbols.set(symbol.id, symbol)
    input.stats = {
      words: viewFilterWords(view.stats, known.names),
      numbers,
      symbols: [...symbols]
        .map(([id, symbol]) => ({ ...symbol, dreams: numbers.bySymbol.get(id) ?? 0 }))
        .sort((a, b) => b.dreams - a.dreams || a.name.localeCompare(b.name)),
      customOnly: view.customOnly === true,
    }
    words = `the Stats page: ${plural(numbers.dreams, "dream")} in the charts`
  }
  return { text: buildView(input), words, dreams: onScreen }
}

// The card the sheep stands on: the one it was brought to (`about`: the browser says the address
// names it), else the one the browser says it rests on. A row that is not there, or not the
// caller's, is no card.
async function cardOf(
  userId: number,
  said: SayInput,
  known: { numbers: Tally; dreams: Map<number, JournalDream>; dayOf: DayOf }
): Promise<{ text: string | null; words: string | null }> {
  const named = said.about ?? said.view?.card ?? null
  if (!named) return { text: null, words: null }
  const asked = said.about !== null
  const how = asked ? "you brought me to" : "I stand on"
  const { numbers } = known
  if (named.kind === "dream") {
    const dream =
      known.dreams.get(named.id) ??
      (await db.dream.findFirst({ where: { id: named.id, userId }, select: DREAM }))
    if (!dream) return { text: null, words: null }
    const journal = {
      totalDreams: numbers.dreams,
      symbolCounts: dream.symbols.map(({ id }) => ({ id, dreams: numbers.bySymbol.get(id) ?? 0 })),
    }
    return {
      text: buildDreamAbout(dream, journal, { asked, dayOf: known.dayOf }),
      words: `the dream ${how}`,
    }
  }
  // one they made up, or a built-in one: those are the site's, the same for everyone
  const symbol = await db.symbol.findFirst({
    where: { id: named.id, OR: [{ authorId: userId, builtIn: false }, { builtIn: true }] },
    select: { id: true, name: true, description: true, builtIn: true },
  })
  if (!symbol) return { text: null, words: null }
  return {
    text: buildSymbolAbout(
      {
        ...symbol,
        dreams: numbers.bySymbol.get(symbol.id) ?? 0,
        totalDreams: numbers.dreams,
      },
      { asked }
    ),
    words: `the ${symbol.builtIn ? "built-in " : ""}symbol ${how}`,
  }
}

export async function sheepSight(userId: number, said: SayInput): Promise<SheepSight> {
  const dayOf = dayIn(said.zone)
  const settingsRead = db.user.findFirst({
    where: { id: userId },
    select: { advancedCharting: true, trackSleepingTime: true },
  })
  const [recent, facets, symbols, settings, nights] = await Promise.all([
    db.dream.findMany({
      where: { userId },
      orderBy: [{ dreamAt: "desc" }, { id: "desc" }],
      take: MAX_JOURNAL_DREAMS,
      select: DREAM,
    }),
    db.dream.findMany({
      where: { userId },
      select: { ...FACETS, symbols: { select: { id: true } } },
    }),
    // the ones they made up and the built-in ones they switched on
    db.symbol.findMany({
      where: ownAndSwitchedOn(userId),
      select: { ...NAMED_SYMBOL, description: true },
    }),
    settingsRead,
    // while bedtime tracking is on, and only then: their most recent days with a bedtime or a
    // wake-up time, and one more for the hours asleep of the oldest
    settingsRead.then((settings) =>
      settings?.trackSleepingTime
        ? db.sleepingTime.findMany({
            where: { userId, OR: [{ bedtime: { not: null } }, { wakeUpTime: { not: null } }] },
            orderBy: [{ sleepingAt: "desc" }, { id: "desc" }],
            take: MAX_JOURNAL_NIGHTS + 1,
            select: { sleepingAt: true, bedtime: true, wakeUpTime: true },
          })
        : []
    ),
  ])
  const journal = buildJournal({
    recent,
    facets,
    symbols,
    settings: {
      advancedCharting: !!settings?.advancedCharting,
      trackSleepingTime: !!settings?.trackSleepingTime,
    },
    dayOf,
    nights,
    clockOf: clockIn(said.zone),
  })
  const names = new Map(symbols.map((symbol) => [symbol.id, symbol.name]))
  const view = await quietly(
    "view",
    { text: null, words: null, dreams: new Map<number, JournalDream>() },
    () => viewOf(userId, said, { sent: new Set(journal.sent), names, dayOf })
  )
  // a dream that was read already is not read again for its card
  const read = new Map(view.dreams)
  for (const dream of recent) read.set(dream.id, dream)
  const card = await quietly("card", { text: null, words: null }, () =>
    cardOf(userId, said, { numbers: journal.numbers, dreams: read, dayOf })
  )
  return {
    journal: journal.text,
    view: view.text,
    card: card.text,
    came: sentAlong({
      dreams: journal.sent.length,
      total: journal.numbers.dreams,
      symbols: symbols.length,
      view: view.words,
      card: card.words,
    }),
    symbols: symbols.map(({ id, name, icon, builtIn }) => ({ id, name, icon, builtIn })),
    advancedCharting: !!settings?.advancedCharting,
  }
}
