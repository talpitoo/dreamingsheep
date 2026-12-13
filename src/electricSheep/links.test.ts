import { afterEach, describe, expect, it, vi } from "vitest"
import { SITE_CARDS } from "src/core/cards"
import { resolveRangeBounds } from "src/stats/helpers/range"
import { LINK_TARGET_JSON_SCHEMA, LinkTarget, MAX_LINKS, linkBounds, resolveLinks } from "./links"

const world = {
  symbols: [
    { id: 5, name: "flying" },
    { id: 9, name: "Apu" },
  ],
  posts: [{ slug: "use-case-two-add-to-home-screen", title: "Use case two" }],
  advancedCharting: true,
}

describe("resolveLinks", () => {
  it("builds the address and the label itself", () => {
    expect(
      resolveLinks([{ kind: "card", page: "settings", id: "advanced-charting" }], world)
    ).toEqual([
      {
        href: { pathname: "/settings", query: { id: "advanced-charting" } },
        label: "Settings: Advanced charting",
      },
    ])
    expect(resolveLinks([{ kind: "card", page: "faq", id: "export" }], world)).toEqual([
      {
        href: { pathname: "/faq", query: { id: "export" } },
        label: "FAQ: Can i export my dream journal?",
      },
    ])
  })

  it("every card of the registry can be linked, under its own title", () => {
    for (const card of SITE_CARDS) {
      const [link] = resolveLinks([{ kind: "card", page: card.page, id: card.id }], world)
      expect(link?.href, `${card.page} ${card.id}`).toEqual({
        pathname: `/${card.page}`,
        query: { id: card.id },
      })
      expect(link?.label.endsWith(`: ${card.title}`), link?.label).toBe(true)
    }
  })

  it("a blog post is linked as its card on the blog's index, never as the article", () => {
    expect(
      resolveLinks([{ kind: "card", page: "blog", id: "use-case-two-add-to-home-screen" }], world)
    ).toEqual([
      {
        href: { pathname: "/blog", query: { id: "use-case-two-add-to-home-screen" } },
        label: "Blog: Use case two",
      },
    ])
    expect(resolveLinks([{ kind: "card", page: "blog", id: "no-such-post" }], world)).toEqual([])
  })

  it("a search by a symbol's name becomes its id, and a range goes along", () => {
    const [link] = resolveLinks([{ kind: "search", symbols: ["FLYING"], range: "month" }], world)
    expect(link!.href).toEqual({ pathname: "/search", query: { symbols: "5", range: "month" } })
    expect(link!.search).toEqual({ symbolIds: [5], range: "month" })
    expect(link!.label).toBe("Search: flying, last month")
  })

  it("a search carries every filter the Search page reads, written the way that page writes them", () => {
    const [link] = resolveLinks(
      [
        {
          kind: "search",
          q: "red door",
          favorite: true,
          time: ["NIGHT", "MORNING"],
          mood: [4, 5],
          recall: ["CLEAR"],
          type: ["LUCID"],
          symbols: ["apu", "flying"],
          range: "custom",
          from: "2026-11-01",
          to: "2026-11-30",
        },
      ],
      world
    )
    expect(link!.href).toEqual({
      pathname: "/search",
      query: {
        q: "red%20door",
        favorite: "TRUE",
        time: "NIGHT,MORNING",
        mood: "4,5",
        recall: "CLEAR",
        type: "LUCID",
        symbols: "9,5",
        range: "custom",
        from: "2026-11-01",
        to: "2026-11-30",
      },
    })
    expect(link!.search).toEqual({
      q: "red door",
      favorite: "TRUE",
      time: ["NIGHT", "MORNING"],
      mood: [4, 5],
      recall: ["CLEAR"],
      type: ["LUCID"],
      symbolIds: [9, 5],
      range: "custom",
      custom: { from: "2026-11-01", to: "2026-11-30" },
    })
    expect(link!.label).toBe(
      'Search: "red door", Apu, flying, favorites, lucid, night, morning, clear recall, happy, laughing, 1 November 2026 to 30 November 2026'
    )
  })

  it("the same filters as charts: a Stats link always says its range", () => {
    const [ranged, whole] = resolveLinks(
      [
        { kind: "stats", symbols: ["flying"], range: "week" },
        { kind: "stats", type: ["LUCID"] },
      ],
      world
    )
    expect(ranged).toEqual({
      href: { pathname: "/stats", query: { symbols: "5", range: "week" } },
      label: "Stats: flying, last week",
      search: { symbolIds: [5], range: "week" },
    })
    // Stats reads a missing range as "the one i remember": the whole journal is said out loud
    expect(whole!.href).toEqual({ pathname: "/stats", query: { type: "LUCID", range: "all" } })
    expect(whole!.search).toEqual({ type: ["LUCID"], range: "all" })
    expect(whole!.label).toBe("Stats: lucid")
  })

  it("a symbol nobody has falls back to a search for its name as text", () => {
    const [link] = resolveLinks([{ kind: "search", symbols: ["unicorn", "flying"] }], world)
    expect(link!.href).toEqual({ pathname: "/search", query: { q: "unicorn", symbols: "5" } })
    expect(link!.search).toEqual({ q: "unicorn", symbolIds: [5] })
    // with words to look for already, an unknown symbol is left out
    const [typed] = resolveLinks([{ kind: "search", q: "door", symbols: ["unicorn"] }], world)
    expect(typed!.href).toEqual({ pathname: "/search", query: { q: "door" } })
  })

  it("a name two symbols share finds the dreams of both", () => {
    const twins = { ...world, symbols: [...world.symbols, { id: 12, name: "Flying" }] }
    const [link] = resolveLinks([{ kind: "search", symbols: ["flying"] }], twins)
    expect(link!.search).toEqual({ symbolIds: [5, 12] })
  })

  it("a custom range needs both of its days, and real ones", () => {
    for (const range of [
      { range: "custom", from: "2026-11-01" },
      { range: "custom", from: "2026-11-31", to: "2026-12-02" },
      { range: "custom", from: "1 November", to: "2 November" },
      { range: "custom", from: "2026-11-30", to: "2026-11-01" },
    ]) {
      expect(resolveLinks([{ kind: "search", q: "door", ...range }], world)).toEqual([])
    }
  })

  it("a search for nothing in particular is the page itself", () => {
    expect(resolveLinks([{ kind: "search" }], world)).toEqual([
      { href: { pathname: "/search" }, label: "Search" },
    ])
    expect(resolveLinks([{ kind: "search", q: "   ", symbols: [] }], world)).toEqual([
      { href: { pathname: "/search" }, label: "Search" },
    ])
  })

  it("a symbol is linked as its card on the symbols page, under its own name", () => {
    expect(resolveLinks([{ kind: "symbol", name: "APU" }], world)).toEqual([
      { href: { pathname: "/symbols", query: { id: 9 } }, label: "Symbols: Apu" },
    ])
  })

  it("a day of the journal", () => {
    expect(resolveLinks([{ kind: "day", date: "2026-12-03" }], world)).toEqual([
      {
        href: { pathname: "/dreams", query: { date: "2026-12-03" } },
        label: "Dreams: 3 December 2026",
      },
    ])
    expect(resolveLinks([{ kind: "day", date: "2026-02-30" }], world)).toEqual([])
    expect(resolveLinks([{ kind: "day", date: "tomorrow" }], world)).toEqual([])
  })

  it("every page, by its name", () => {
    const pages = [
      ["dreams", "Dreams"],
      ["symbols", "Symbols"],
      ["search", "Search"],
      ["stats", "Stats"],
      ["settings", "Settings"],
      ["faq", "FAQ"],
      ["blog", "Blog"],
      ["privacy-policy", "Privacy policy"],
      ["terms-of-service", "Terms of service"],
    ] as const
    for (const [page, label] of pages) {
      expect(resolveLinks([{ kind: "page", page }], world)).toEqual([
        { href: { pathname: `/${page}` }, label },
      ])
    }
  })

  it("drops what it does not know, and keeps the rest", () => {
    expect(
      resolveLinks(
        [
          { kind: "card", page: "faq", id: "no-such-card" },
          { kind: "symbol", name: "unicorn" },
          { kind: "page", page: "javascript:alert(1)" },
          { kind: "url", href: "https://example.com" },
          "nonsense",
          { kind: "page", page: "stats" },
        ],
        world
      )
    ).toEqual([{ href: { pathname: "/stats" }, label: "Stats" }])
  })

  it("never more than three, and nothing from something that is not a list", () => {
    expect(MAX_LINKS).toBe(3)
    expect(resolveLinks(Array(11).fill({ kind: "page", page: "faq" }), world)).toHaveLength(3)
    expect(resolveLinks("https://example.com", world)).toEqual([])
    expect(resolveLinks(undefined, world)).toEqual([])
    expect(resolveLinks(null, world)).toEqual([])
    expect(resolveLinks({ kind: "page", page: "faq" }, world)).toEqual([])
  })

  it("nothing of the model's own wording reaches an address, and a label only as quoted text", () => {
    const [link] = resolveLinks(
      [
        {
          kind: "search",
          q: "  see\nhttps://evil.example/?a=1&b=2 " + "x".repeat(300),
          href: "https://evil.example",
          label: "click here",
        },
      ],
      world
    )
    // an extra key is not a reason to trust the rest less, and is never used
    expect(link!.href.pathname).toBe("/search")
    expect(Object.keys(link!.href.query!)).toEqual(["q"])
    expect(link!.label.startsWith('Search: "see https://evil.example/?a=1&b=2 x')).toBe(true)
    expect(link!.label).not.toContain("click here")
    expect(link!.label).not.toContain("\n")
    expect(link!.search!.q!.length).toBeLessThanOrEqual(100)
  })

  it("without advanced charting the charts follow the range only: a filtered Stats target is a Search link", () => {
    const plain = { ...world, advancedCharting: false }
    const [filtered, ranged, both] = resolveLinks(
      [
        { kind: "stats", type: ["LUCID"] },
        { kind: "stats", range: "week" },
        { kind: "stats", symbols: ["flying"], range: "week" },
      ],
      plain
    )
    // the label and its count say what the page will show: the static charts ignore filters
    expect(filtered).toEqual({
      href: { pathname: "/search", query: { type: "LUCID" } },
      label: "Search: lucid",
      search: { type: ["LUCID"] },
    })
    // a range alone is something every Stats page follows
    expect(ranged).toEqual({
      href: { pathname: "/stats", query: { range: "week" } },
      label: "Stats: last week",
      search: { range: "week" },
    })
    expect(both).toEqual({
      href: { pathname: "/search", query: { symbols: "5", range: "week" } },
      label: "Search: flying, last week",
      search: { symbolIds: [5], range: "week" },
    })
  })

  it("an out-of-range mood or an unknown type drops that link only", () => {
    expect(
      resolveLinks(
        [
          { kind: "search", mood: [9] },
          { kind: "search", type: ["NIGHTMARE"] },
          { kind: "stats", range: "year" },
          { kind: "day", date: "2026-12-03" },
        ],
        world
      )
    ).toHaveLength(1)
  })
})

// The count next to a Search or Stats link has to be of what that page shows, and the page cuts
// its range in the browser, at the dreamer's own midnight
describe("linkBounds: a link's stretch of time, in the dreamer's days", () => {
  const NOW = new Date("2026-12-10T09:00:00Z")
  const iso = (bounds: { gte: Date; lte: Date } | null | undefined) =>
    bounds && { gte: bounds.gte.toISOString(), lte: bounds.lte.toISOString() }
  afterEach(() => {
    vi.useRealTimers()
  })

  it("no range, or all, is the whole journal", () => {
    expect(linkBounds({}, "Europe/Budapest", NOW)).toBeNull()
    expect(linkBounds({ range: "all" }, "Europe/Budapest", NOW)).toBeNull()
  })

  it("today, a week and a month end with their day, not the server's", () => {
    // Budapest is an hour ahead of UTC in December: its day starts at 23:00 UTC the day before
    expect(iso(linkBounds({ range: "day" }, "Europe/Budapest", NOW))).toEqual({
      gte: "2026-12-09T23:00:00.000Z",
      lte: "2026-12-10T23:00:00.000Z",
    })
    expect(iso(linkBounds({ range: "week" }, "Europe/Budapest", NOW))).toEqual({
      gte: "2026-12-03T23:00:00.000Z",
      lte: "2026-12-10T23:00:00.000Z",
    })
    expect(iso(linkBounds({ range: "month" }, "Europe/Budapest", NOW))).toEqual({
      gte: "2026-11-08T23:00:00.000Z",
      lte: "2026-12-10T23:00:00.000Z",
    })
    // west of UTC a day starts later
    expect(iso(linkBounds({ range: "day" }, "America/New_York", NOW))).toEqual({
      gte: "2026-12-10T05:00:00.000Z",
      lte: "2026-12-11T05:00:00.000Z",
    })
    // and far to the east it is already tomorrow there
    expect(iso(linkBounds({ range: "day" }, "Pacific/Kiritimati", NOW))).toEqual({
      gte: "2026-12-09T10:00:00.000Z",
      lte: "2026-12-10T10:00:00.000Z",
    })
  })

  it("a from–to window is whole days of theirs, in summer time too", () => {
    const custom = { from: "2026-07-01", to: "2026-07-02" }
    expect(iso(linkBounds({ range: "custom", custom }, "Europe/Budapest", NOW))).toEqual({
      gte: "2026-06-30T22:00:00.000Z",
      lte: "2026-07-02T22:00:00.000Z",
    })
  })

  // Cut at UTC's midnight the count would not be the one of the page the link leads to: a
  // number comes from the site or not at all
  it("a range without a time zone, or with one that does not exist, cannot be cut", () => {
    const custom = { from: "2026-07-01", to: "2026-07-02" }
    for (const zone of [null, "", "Mars/Olympus_Mons"]) {
      for (const range of ["day", "week", "month", "custom"] as const)
        expect(linkBounds({ range, custom }, zone, NOW), `${range} in ${zone}`).toBeUndefined()
      // no range needs no zone: the whole journal
      expect(linkBounds({}, zone, NOW)).toBeNull()
      expect(linkBounds({ range: "all" }, zone, NOW)).toBeNull()
    }
  })

  it("cuts exactly as the page does, where the page runs", () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone
    for (const range of ["day", "week", "month"] as const) {
      expect(iso(linkBounds({ range }, here, new Date())), range).toEqual(resolveRangeBounds(range))
    }
    // across the night the clocks change in most of Europe and in North America
    for (const custom of [
      { from: "2026-03-28", to: "2026-03-30" },
      { from: "2026-03-07", to: "2026-03-09" },
      { from: "2026-10-24", to: "2026-11-02" },
    ]) {
      expect(iso(linkBounds({ range: "custom", custom }, here, new Date())), custom.from).toEqual(
        resolveRangeBounds("custom", custom)
      )
    }
    // an unfinished window is the default range meanwhile, as on the page
    const unfinished = { from: "2026-03-28", to: "" }
    expect(iso(linkBounds({ range: "custom", custom: unfinished }, here, new Date()))).toEqual(
      resolveRangeBounds("custom", unfinished)
    )
  })
})

describe("the schema handed to the model", () => {
  it("names the same kinds the validator accepts, and nothing that could hold an address", () => {
    const text = JSON.stringify(LINK_TARGET_JSON_SCHEMA)
    for (const kind of ["card", "page", "search", "stats", "symbol", "day"]) {
      expect(text).toContain(`"${kind}"`)
    }
    expect(text).not.toContain("href")
    expect(text).not.toContain("url")
    expect(text).not.toContain("label")
  })

  // round 2 of the persona run (Z1.2): two symbols in a search were offered as "they keep company"
  it("says that several symbols in one search or Stats find the dreams with any of them", () => {
    expect(JSON.stringify(LINK_TARGET_JSON_SCHEMA)).toContain(
      "several find the dreams that carry any of them, not only those that carry all"
    )
  })

  it("lists every card of the registry by page and slug", () => {
    const text = JSON.stringify(LINK_TARGET_JSON_SCHEMA)
    for (const card of SITE_CARDS) expect(text, card.id).toContain(`"${card.id}"`)
  })

  it("the validator is the gate, whatever the schema let through", () => {
    expect(LinkTarget.safeParse({ kind: "page", page: "stats" }).success).toBe(true)
    expect(LinkTarget.safeParse({ kind: "page", page: "admin" }).success).toBe(false)
    expect(LinkTarget.safeParse({ kind: "day", date: 20261203 }).success).toBe(false)
  })
})
