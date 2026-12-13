import { z } from "zod"
import { DateTime } from "luxon"
import { DreamTime, DreamType, RecallTime } from "db"
import { Routes, type RouteUrlObject } from "src/routes"
import { SITE_CARDS, findCard, type CardPage } from "src/core/cards"
import {
  DEFAULT_RANGE,
  RANGE_TO_DAYS,
  isCompleteCustomRange,
  rangeToQuery,
  type CustomRange,
  type Range,
} from "src/stats/helpers/range"
import type { DreamSearchValues } from "src/dreams/utils/buildDreamSearchWhere"
import { LINK_PAGES, type LinkPage } from "./conversation"

// Where the electric sheep may point someone (issue #49). The model never writes an address or a
// link's words: it picks targets from this fixed list, and our code checks each one against what
// exists (the card registry, the blog's posts, the user's own symbols), then builds the address
// and the label itself. Whatever does not check out is dropped without a word. One thing of the
// model's does reach a link: the words a search looks for (`q`), one line of MAX_Q_CHARS at most,
// as that address's parameter and, in quotes, in its label.

export const MAX_LINKS = 3 // under one answer
const MAX_Q_CHARS = 100 // of a search's words

const CARD_PAGES = ["faq", "privacy-policy", "terms-of-service", "settings"] as const
// every page of the journal a link can lead to: the list is the conversation's (the browser
// names the page a message comes from with it, and must not load this file, which needs the
// database's types)
export { LINK_PAGES, type LinkPage }
const RANGES = ["day", "week", "month", "custom", "all"] as const

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

// yyyy-MM-dd of a day that exists, as its parts; null otherwise
function dayParts(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  const real =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  return real ? { year, month, day } : null
}
const dayWords = (value: string): string => {
  const parts = dayParts(value)!
  return `${parts.day} ${MONTHS[parts.month - 1]} ${parts.year}`
}

export const Day = z.string().refine((value) => dayParts(value) !== null)
// the filters of the Search page, which the advanced Stats charts share. A field the model left
// empty may arrive as null
const filters = {
  q: z.string().nullish(),
  favorite: z.boolean().nullish(),
  time: z.array(z.nativeEnum(DreamTime)).nullish(),
  mood: z.array(z.number().int().min(1).max(5)).nullish(),
  recall: z.array(z.nativeEnum(RecallTime)).nullish(),
  type: z.array(z.nativeEnum(DreamType)).nullish(),
  symbols: z.array(z.string()).nullish(), // by name: an id means nothing to the model
  range: z.enum(RANGES).nullish(),
  from: Day.nullish(),
  to: Day.nullish(),
}

// One target. Unknown keys are dropped by the parse, so nothing but these fields is ever read
export const LinkTarget = z.discriminatedUnion("kind", [
  // a card of a hand-written page, or a post's card on the blog's index
  z.object({ kind: z.literal("card"), page: z.enum([...CARD_PAGES, "blog"]), id: z.string() }),
  z.object({ kind: z.literal("page"), page: z.enum(LINK_PAGES) }),
  z.object({ kind: z.literal("search"), ...filters }),
  z.object({ kind: z.literal("stats"), ...filters }),
  z.object({ kind: z.literal("symbol"), name: z.string() }), // its card on the symbols page
  z.object({ kind: z.literal("day"), date: Day }), // a day of the journal
])
export type LinkTargetT = z.infer<typeof LinkTarget>

// The same shapes for the model's structured output. It only narrows what the model writes:
// `LinkTarget` and `resolveLinks` are the gate, whatever comes back.
const strings = (values: readonly string[]) => ({ type: "string", enum: [...values] })
const listOf = (items: object) => ({ type: "array", items })
const shape = (properties: Record<string, object>, required: string[]) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
})
export const LINK_TARGET_JSON_SCHEMA: object = {
  anyOf: [
    ...CARD_PAGES.map((page) =>
      shape(
        {
          kind: { type: "string", const: "card" },
          page: { type: "string", const: page },
          id: strings(SITE_CARDS.filter((card) => card.page === page).map((card) => card.id)),
        },
        ["kind", "page", "id"]
      )
    ),
    shape(
      {
        kind: { type: "string", const: "card" },
        page: { type: "string", const: "blog" },
        id: { type: "string", description: "the slug of a post, from the list of posts" },
      },
      ["kind", "page", "id"]
    ),
    shape({ kind: { type: "string", const: "page" }, page: strings(LINK_PAGES) }, ["kind", "page"]),
    shape(
      {
        kind: strings(["search", "stats"]),
        q: { type: "string", description: "words to look for in titles and descriptions" },
        favorite: { type: "boolean" },
        time: listOf(strings(Object.values(DreamTime))),
        mood: listOf({ type: "integer", enum: [1, 2, 3, 4, 5] }),
        recall: listOf(strings(Object.values(RecallTime))),
        type: listOf(strings(Object.values(DreamType))),
        symbols: {
          ...listOf({ type: "string", description: "a symbol's name" }),
          description:
            "names of their symbols; several find the dreams that carry any of them, not only those that carry all",
        },
        range: strings(RANGES),
        from: { type: "string", format: "date" },
        to: { type: "string", format: "date" },
      },
      ["kind"]
    ),
    shape(
      {
        kind: { type: "string", const: "symbol" },
        name: { type: "string", description: "a symbol's name" },
      },
      ["kind", "name"]
    ),
    shape({ kind: { type: "string", const: "day" }, date: { type: "string", format: "date" } }, [
      "kind",
      "date",
    ]),
  ],
}

// What a link may refer to that is not in the code: the user's own and switched-on symbols, and
// the blog's posts
export interface LinkWorld {
  symbols: { id: number; name: string }[]
  posts: { slug: string; title: string }[]
  // advanced charting (Settings): only with it do the Stats charts follow a link's filters
  advancedCharting: boolean
}
// `search`: the filters behind a Search or Stats link, for the caller to count the dreams with
export type ResolvedLink = { href: RouteUrlObject; label: string; search?: DreamSearchValues }

/**
 * The stretch of time of a Search or Stats link, as the page it leads to will cut it. That page
 * cuts in the browser, at the dreamer's own midnight (`resolveRangeBounds`, whose days these
 * are), and the count next to the link has to be of what the page shows: cut at the server's
 * midnight it would miss the dreams of a day at the range's edge. In their time zone, by the
 * browser's name for it. null: no range, the whole journal. undefined: a range that cannot be
 * cut, as no time zone came along or none that exists: cut at UTC's midnight the count would
 * not be the page's, so there is none.
 */
export function linkBounds(
  search: Pick<DreamSearchValues, "range" | "custom">,
  zone: string | null,
  now: Date
): { gte: Date; lte: Date } | null | undefined {
  const { range, custom } = search
  if (!range || range === "all") return null
  if (!zone) return undefined
  const there = DateTime.fromJSDate(now, { zone })
  if (!there.isValid) return undefined
  const today = there.startOf("day")
  if (range === "custom" && isCompleteCustomRange(custom)) {
    const day = (value: string) => DateTime.fromISO(value, { zone: today.zone }).startOf("day")
    return { gte: day(custom.from).toJSDate(), lte: day(custom.to).plus({ days: 1 }).toJSDate() }
  }
  // an unfinished from–to window is the default range meanwhile, as on the page
  const days = RANGE_TO_DAYS[range === "custom" ? DEFAULT_RANGE : range] ?? 0
  return { gte: today.minus({ days }).toJSDate(), lte: today.plus({ days: 1 }).toJSDate() }
}

const PAGE_ROUTES: Record<LinkPage, () => RouteUrlObject> = {
  dreams: () => Routes.DreamsPage(),
  symbols: () => Routes.SymbolsPage(),
  search: () => Routes.SearchPage(),
  stats: () => Routes.StatsPage(),
  settings: () => Routes.SettingsPage(),
  faq: () => Routes.FaqPage(),
  blog: () => Routes.BlogPage(),
  "privacy-policy": () => Routes.PrivacyPolicyPage(),
  "terms-of-service": () => Routes.TermsOfServicePage(),
}
export const PAGE_LABELS: Record<LinkPage, string> = {
  dreams: "Dreams",
  symbols: "Symbols",
  search: "Search",
  stats: "Stats",
  settings: "Settings",
  faq: "FAQ",
  blog: "Blog",
  "privacy-policy": "Privacy policy",
  "terms-of-service": "Terms of service",
}
const CARD_ROUTES: Record<CardPage, (query: { id: string }) => RouteUrlObject> = {
  faq: Routes.FaqPage,
  "privacy-policy": Routes.PrivacyPolicyPage,
  "terms-of-service": Routes.TermsOfServicePage,
  settings: Routes.SettingsPage,
}
const MOOD_WORDS = ["scared", "sad", "neutral", "happy", "laughing"] // moods 1 to 5, as on the form
const RANGE_WORDS: Record<Exclude<Range, "custom" | "all">, string> = {
  day: "today",
  week: "last week",
  month: "last month",
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const enumWords = (value: string) => value.toLowerCase().replace(/_/g, " ")

// A search's words: one line, cut (never through an emoji). null when nothing is left
function searchWords(value: string | null | undefined): string | null {
  const line = (value ?? "").replace(/\s+/g, " ").trim()
  if (line === "") return null
  if (line.length <= MAX_Q_CHARS) return line
  const end = line.charCodeAt(MAX_Q_CHARS - 1)
  return line.slice(0, end >= 0xd800 && end <= 0xdbff ? MAX_Q_CHARS - 1 : MAX_Q_CHARS).trim()
}

type FilterTarget = Extract<LinkTargetT, { kind: "search" | "stats" }>

/**
 * Some filters in words, as a Search or Stats link is labelled with them. The same words say
 * which filters are set on the page someone is looking at (view.ts).
 */
export function filterWords(filters: {
  q?: string | null
  symbolNames: string[]
  favorite?: string
  type: string[]
  time: string[]
  recall: string[]
  mood: number[]
  range?: Range
  custom?: CustomRange | null
}): string[] {
  const { q, favorite, range, custom } = filters
  return [
    ...(q ? [`"${q}"`] : []),
    ...filters.symbolNames,
    ...(favorite ? [favorite === "TRUE" ? "favorites" : "not favorites"] : []),
    ...filters.type.map(enumWords),
    ...filters.time.map(enumWords),
    ...filters.recall.map((value) =>
      value === RecallTime.N_A ? "N/A recall" : `${enumWords(value)} recall`
    ),
    ...filters.mood.map((value) => MOOD_WORDS[value - 1]!),
    ...(range === "custom" && custom
      ? [`${dayWords(custom.from)} to ${dayWords(custom.to)}`]
      : range && range !== "all" && range !== "custom"
      ? [RANGE_WORDS[range]]
      : []),
  ]
}

function resolveFilters(target: FilterTarget, world: LinkWorld): ResolvedLink | null {
  let q = searchWords(target.q)
  const symbolIds: number[] = []
  const symbolNames: string[] = []
  for (const name of target.symbols ?? []) {
    // names are not unique (a built-in and an own symbol can share one): the dreams of all of them
    const matches = world.symbols.filter((symbol) => sameName(symbol.name, name))
    if (matches.length === 0) {
      // a symbol nobody here has: its name as the words to look for, unless there are some already
      q ??= searchWords(name)
      continue
    }
    if (!symbolNames.some((known) => sameName(known, name))) symbolNames.push(matches[0]!.name)
    for (const match of matches) if (!symbolIds.includes(match.id)) symbolIds.push(match.id)
  }

  // two days without a range are a from–to window; a custom range needs both, in order
  let range: Range | undefined = target.range ?? (target.from && target.to ? "custom" : undefined)
  let custom: CustomRange | undefined
  if (range === "custom") {
    if (!target.from || !target.to || target.from > target.to) return null
    custom = { from: target.from, to: target.to }
  }

  const favorite = target.favorite == null ? undefined : target.favorite ? "TRUE" : "FALSE"
  const time = target.time ?? []
  const mood = target.mood ?? []
  const recall = target.recall ?? []
  const type = target.type ?? []
  const filtered =
    !!q ||
    !!favorite ||
    time.length + mood.length + recall.length + type.length + symbolIds.length > 0
  // Without advanced charting the Stats page draws its range and ignores every other filter: a
  // Stats link that names some would promise, and count, dreams the charts do not show. The
  // Search page shows exactly those, so that is where such a link leads.
  const page =
    target.kind === "stats" && filtered && !world.advancedCharting ? "search" : target.kind
  // on Search no range is the whole journal; Stats would read none as "the range i remember"
  if (range === "all" || range === undefined) range = page === "stats" ? "all" : undefined
  const narrowed = filtered || (range !== undefined && range !== "all")
  // nothing in particular: the page itself, and nothing to count
  if (!narrowed) return { href: PAGE_ROUTES[page](), label: PAGE_LABELS[page] }

  const search: DreamSearchValues = {
    ...(q && { q }),
    ...(favorite && { favorite }),
    ...(time.length > 0 && { time }),
    ...(mood.length > 0 && { mood }),
    ...(recall.length > 0 && { recall }),
    ...(type.length > 0 && { type }),
    ...(symbolIds.length > 0 && { symbolIds }),
    ...(range && { range }),
    ...(custom && { custom }),
  }
  // written exactly as the Search page writes its own address (`search()` there)
  const query = {
    ...(q && { q: encodeURI(q) }),
    ...(favorite && { favorite }),
    ...(time.length > 0 && { time: time.join(",") }),
    ...(mood.length > 0 && { mood: mood.join(",") }),
    ...(recall.length > 0 && { recall: recall.join(",") }),
    ...(type.length > 0 && { type: type.join(",") }),
    ...(symbolIds.length > 0 && { symbols: symbolIds.join(",") }),
    ...rangeToQuery(range ?? "all", custom, page === "stats"),
  }
  const words = filterWords({ q, symbolNames, favorite, type, time, recall, mood, range, custom })
  const route = page === "stats" ? Routes.StatsPage : Routes.SearchPage
  return {
    href: route(query),
    label: words.length > 0 ? `${PAGE_LABELS[page]}: ${words.join(", ")}` : PAGE_LABELS[page],
    search,
  }
}

function resolve(target: LinkTargetT, world: LinkWorld): ResolvedLink | null {
  switch (target.kind) {
    case "card": {
      if (target.page === "blog") {
        const post = world.posts.find((candidate) => candidate.slug === target.id)
        return post
          ? { href: Routes.BlogPage({ id: post.slug }), label: `Blog: ${post.title}` }
          : null
      }
      const card = findCard(target.page, target.id)
      return card
        ? {
            href: CARD_ROUTES[card.page]({ id: card.id }),
            label: `${PAGE_LABELS[card.page]}: ${card.title}`,
          }
        : null
    }
    case "page":
      return { href: PAGE_ROUTES[target.page](), label: PAGE_LABELS[target.page] }
    case "search":
    case "stats":
      return resolveFilters(target, world)
    case "symbol": {
      const symbol = world.symbols.find((candidate) => sameName(candidate.name, target.name))
      return symbol
        ? { href: Routes.SymbolsPage({ id: symbol.id }), label: `Symbols: ${symbol.name}` }
        : null
    }
    case "day":
      return {
        href: Routes.DreamsPage({ date: target.date }),
        label: `Dreams: ${dayWords(target.date)}`,
      }
  }
}

// Whatever the model returned under `links`: what parses and exists, at most MAX_LINKS
export function resolveLinks(raw: unknown, world: LinkWorld): ResolvedLink[] {
  if (!Array.isArray(raw)) return []
  const links: ResolvedLink[] = []
  for (const item of raw) {
    if (links.length === MAX_LINKS) break
    const parsed = LinkTarget.safeParse(item)
    if (!parsed.success) continue
    const link = resolve(parsed.data, world)
    if (link) links.push(link)
  }
  return links
}
