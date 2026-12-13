import { readFileSync } from "fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, HTTPRequest, Page } from "puppeteer"
import {
  BASE,
  bodyText,
  confirmDeletionDialog,
  gotoLastPaginationPage,
  launchBrowser,
  login,
  newPage,
  rpc,
  setCheckboxSetting,
  sleep,
  toggleCheckboxSetting,
  waitForText,
} from "./helpers"
import {
  aroundIconText,
  BLOG_PATREON_SHEEP,
  BUBBLE_CAPTION,
  BUTTON_LABELS,
  CARD_HINT,
  CHAT_LABELS,
  CONSENT_VERSION,
  FAQ_SHEEP,
  LANDING_SHEEP_SIGNATURE,
  partialNote,
  PLACEHOLDER_ANSWER,
  PRIVACY_SHEEP,
  SETTINGS_LABEL,
  SETTINGS_SHEEP,
  SILENCE_COPY,
  SILENCE_COPY_SYMBOL_THIN,
  STATS_COPY,
  TERMS_SHEEP,
  standalone,
  WELCOME_SHEEP,
  welcomeText,
} from "src/electricSheep/copy"
import { MAX_HISTORY_TEXT_CHARS, MAX_MESSAGE_CHARS } from "src/electricSheep/conversation"
import { MAX_DREAM_CHARS } from "src/electricSheep/prompts"
import { restingCardId } from "src/electricSheep/sheepPlacement"
import { tipPool, tipText } from "src/electricSheep/tips"
import { ITEMS_PER_PAGE } from "src/core/constants/general"
import {
  ADVANCED_STATS_FILTERS_STORAGE_KEY,
  STATS_CUSTOM_RANGE_STORAGE_KEY,
  STATS_RANGE_STORAGE_KEY,
} from "src/stats/helpers/range"

// The dev server must run with BOTH ELECTRIC_SHEEP_STUB=1 (no real API call is made) and
// ELECTRIC_SHEEP_DAILY_LIMIT=1000 (placeholder readings still count against the 20-a-day
// limiter, and repeated e2e runs would exhaust it).
// Whatever state the local DB is in, the original settings are restored afterwards.
describe("electric sheep", () => {
  let browser: Browser
  let page: Page
  let sheepBefore: boolean | undefined
  let chartingBefore: boolean | undefined

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
  })
  afterAll(async () => {
    if (sheepBefore !== undefined) {
      await setCheckboxSetting(page, "electric-sheep", sheepBefore)
    }
    if (chartingBefore !== undefined) {
      await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    }
    await browser?.close()
  })

  it("the opt-in can be ticked and survives a reload", async () => {
    sheepBefore = await setCheckboxSetting(page, "electric-sheep", true)
    expect(await setCheckboxSetting(page, "electric-sheep")).toBe(true)
    expect(await bodyText(page)).toContain("Electric sheep")
  })

  it("saving another card leaves the opt-in ticked", async () => {
    // every card submits the whole user row: a form missing the field would switch it off
    await setCheckboxSetting(page, "electric-sheep", true)
    chartingBefore = await setCheckboxSetting(page, "advanced-charting")
    await setCheckboxSetting(page, "advanced-charting", !chartingBefore)
    await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    expect(await setCheckboxSetting(page, "electric-sheep")).toBe(true)
  })

  it("a tab opened earlier cannot tick the opt-in again by saving another card", async () => {
    // consent changes from its own card only: the other cards submit the user row as their tab
    // loaded it, and that row is stale once the box was unticked somewhere else
    await setCheckboxSetting(page, "electric-sheep", true)
    const charting = await setCheckboxSetting(page, "advanced-charting")
    chartingBefore ??= charting
    const stale = await newPage(browser) // same cookie jar, loaded while the opt-in is on
    try {
      await stale.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
      await stale.waitForSelector('#advanced-charting input[type="checkbox"]', { timeout: 30_000 })
      await sleep(1000)
      await setCheckboxSetting(page, "electric-sheep", false) // withdrawn in the other tab
      await toggleCheckboxSetting(stale, "advanced-charting")
    } finally {
      await stale.close()
    }
    // the stale tab's save went through (charting flipped) and left the opt-in alone
    expect(await setCheckboxSetting(page, "advanced-charting")).toBe(!charting)
    expect(await setCheckboxSetting(page, "electric-sheep")).toBe(false)
    await setCheckboxSetting(page, "advanced-charting", charting)
  })

  // the box of a tab opened earlier shows the row as that tab loaded it: its own card sends the
  // opt-in only after a click on the box in that edit
  async function staleConsentSave(clicks: number) {
    await setCheckboxSetting(page, "electric-sheep", true)
    const stale = await newPage(browser) // same cookie jar, loaded while the opt-in is on
    const sent = updateUserBodies(stale)
    try {
      await stale.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
      await stale.waitForSelector('#electric-sheep input[type="checkbox"]', { timeout: 30_000 })
      await sleep(1000)
      await setCheckboxSetting(page, "electric-sheep", false) // withdrawn in the other tab
      await toggleCheckboxSetting(stale, "electric-sheep", clicks)
    } finally {
      sent.stop()
      await stale.close()
    }
    return sent.bodies
  }

  it("a tab opened earlier cannot tick the opt-in again by saving its own card untouched", async () => {
    const sent = await staleConsentSave(0) // pencil, Update: the stale tick never clicked
    expect(sent).toHaveLength(1) // the save went through...
    expect(sent[0]).not.toHaveProperty("electricSheep") // ...without the opt-in
    expect(await setCheckboxSetting(page, "electric-sheep")).toBe(false)
  })

  it("unticking and ticking it again in such a tab is a click on the box: that one counts", async () => {
    const sent = await staleConsentSave(2) // off and on again: back where it loaded, yet clicked
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ electricSheep: true, electricSheepConsent: CONSENT_VERSION })
    expect(await setCheckboxSetting(page, "electric-sheep")).toBe(true)
  })

  // The label says what a tick agrees to, and it changes with a release. A tab left open through
  // that release still shows the old label, and its build names no wording, or an older one
  it("a tick that does not name the label's current wording does not count; unticking always does", async () => {
    await setCheckboxSetting(page, "electric-sheep", false)
    const me = (await rpc(page, "getCurrentUser", null)).result
    const row = {
      id: me.id,
      email: me.email,
      username: me.username,
      trackSleepingTime: me.trackSleepingTime,
      advancedCharting: me.advancedCharting,
    }
    const save = async (optIn: Record<string, unknown>) => {
      const { status } = await rpc(page, "updateUser", { ...row, ...optIn })
      expect(status).toBe(200)
      return (await rpc(page, "getCurrentUser", null)).result.electricSheep as boolean
    }
    // as a build before this rule sends it: a tick and nothing else
    expect(await save({ electricSheep: true })).toBe(false)
    expect(await save({ electricSheep: true, electricSheepConsent: CONSENT_VERSION - 1 })).toBe(
      false
    )
    // under the label as it is now
    expect(await save({ electricSheep: true, electricSheepConsent: CONSENT_VERSION })).toBe(true)
    // a save that names no wording leaves a tick alone, and switching off needs none
    expect(await save({ electricSheep: true })).toBe(true)
    expect(await save({ electricSheep: false })).toBe(false)
  })
})

// The plain-JSON part of every updateUser request a page sends from now on (what Settings saves).
function updateUserBodies(page: Page): { bodies: Record<string, unknown>[]; stop: () => void } {
  const bodies: Record<string, unknown>[] = []
  const listener = (request: HTTPRequest) => {
    if (request.url().endsWith("/api/rpc/updateUser"))
      bodies.push(JSON.parse(request.postData() ?? "{}").json ?? {})
  }
  page.on("request", listener)
  return { bodies, stop: () => page.off("request", listener) }
}

// The first day from 2020-01-15 on (the date picker's earliest year) without a single dream, at
// noon local time. The dreams page shows only the first ITEMS_PER_PAGE dreams of a day, ordered by
// id: on a day that already holds dreams, fixtures created now could fall off its first page.
async function emptyDay(page: Page): Promise<{ noon: Date; param: string }> {
  for (let offset = 0; offset < 120; offset++) {
    const from = new Date(2020, 0, 15 + offset)
    const to = new Date(2020, 0, 16 + offset)
    const { status, result } = await rpc(page, "getDreams", {
      where: { dreamAt: { gte: from.toISOString(), lt: to.toISOString() } },
      skip: 0,
      take: 1,
    })
    if (status !== 200) throw new Error(`getDreams: ${status}`)
    if (result.count === 0) {
      const two = (n: number) => String(n).padStart(2, "0")
      return {
        noon: new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12),
        param: `${from.getFullYear()}-${two(from.getMonth() + 1)}-${two(from.getDate())}`,
      }
    }
  }
  throw new Error("no day without dreams found for the fixtures")
}

// a dream a little longer than an interpretation reads, so the sheep has to cut it
const LONG_DREAM = "a corridor of doors, each one ajar. "
  .repeat(240)
  .slice(0, MAX_DREAM_CHARS + 100)

const DALECOOPER = { email: "dalecooper@dreamingsheep.net", password: "Password_123" }
// every dream and symbol made here starts with this, so a leftover is easy to find (and afterAll
// sweeps by it); zhuangzi's seeded dreams feed a screenshot comparison and must stay untouched
const FIXTURE_PREFIX = "e2e-sheep-"
const RICH = "i was a butterfly over a field of clocks, and every clock showed a different morning."

describe("endpoints (placeholder mode)", () => {
  const run = `${FIXTURE_PREFIX}${Date.now()}`
  const symbolName = `${run}-mine`
  let browser: Browser
  let zhuangzi: Page
  let dalecooper: Page | undefined
  let zhuangziSheepBefore: boolean | undefined
  let dalecooperSheepBefore: boolean | undefined
  const dreamIds: number[] = []
  const symbolIds: number[] = []
  let rich: number
  let thin: number
  let mine: number
  let tagged: number[] = []

  async function createDream(title: string, description: string, symbols: unknown[] = []) {
    const { status, result, error } = await rpc(zhuangzi, "createDream", {
      dreamAt: new Date().toISOString(),
      title: `${run} ${title}`,
      description,
      type: "REGULAR",
      time: "NIGHT",
      recall: "N_A",
      mood: 3,
      favorite: false,
      symbols,
    })
    if (status !== 200) throw new Error(`createDream: ${status} ${error?.name} ${error?.message}`)
    dreamIds.push(result.id)
    return result.id as number
  }

  // tolerant on purpose: runs after a test failed midway, and rpc() never throws
  async function removeFixtures(page: Page | undefined) {
    if (!page) return
    const dreams = await rpc(page, "getDreams", {
      where: { title: { startsWith: FIXTURE_PREFIX } },
    })
    const symbols = await rpc(page, "getSymbolsWithUsage", { customOnly: true })
    const leftDreams: number[] = (dreams.result?.dreams ?? []).map((d: { id: number }) => d.id)
    const leftSymbols: number[] = (symbols.result?.symbols ?? [])
      .filter((s: { name: string }) => s.name.startsWith(FIXTURE_PREFIX))
      .map((s: { id: number }) => s.id)
    for (const id of new Set([...dreamIds, ...leftDreams])) await rpc(page, "deleteDream", { id })
    for (const id of new Set([...symbolIds, ...leftSymbols]))
      await rpc(page, "deleteSymbol", { id })
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    zhuangzi = await newPage(browser)
    await login(zhuangzi)
    zhuangziSheepBefore = await setCheckboxSetting(zhuangzi, "electric-sheep", true)
    // separate cookie jar for the second user
    const context = await browser.createIncognitoBrowserContext()
    dalecooper = await context.newPage()
    await dalecooper.setViewport({ width: 1280, height: 900 })
    await login(dalecooper, DALECOOPER)
    dalecooperSheepBefore = await setCheckboxSetting(dalecooper, "electric-sheep", true)

    rich = await createDream("rich", RICH)
    thin = await createDream("thin", "short")
    const symbol = await rpc(zhuangzi, "createSymbol", { name: symbolName, code: symbolName })
    if (symbol.status !== 200) throw new Error(`createSymbol: ${symbol.status}`)
    symbolIds.push(symbol.result.id)
    mine = symbol.result.id
  })
  afterAll(async () => {
    // zhuangzi's fixtures first (dreams before the symbol they are tagged with), then dalecooper's
    await removeFixtures(zhuangzi)
    symbolIds.length = 0
    dreamIds.length = 0
    await removeFixtures(dalecooper)
    const failures: unknown[] = []
    for (const [page, before] of [
      [zhuangzi, zhuangziSheepBefore],
      [dalecooper, dalecooperSheepBefore],
    ] as const) {
      if (page && before !== undefined) {
        await setCheckboxSetting(page, "electric-sheep", before).catch((e) => failures.push(e))
      }
    }
    await browser?.close()
    if (failures.length) throw failures[0]
  })

  it("reads a dream, and stores nothing", async () => {
    const { status, result } = await rpc(zhuangzi, "interpretDream", { id: rich })
    expect(status).toBe(200)
    expect(result.ok).toBe(true)
    expect(result.text, "restart the dev server with ELECTRIC_SHEEP_STUB=1").toContain(
      "[Placeholder interpretation"
    )
    expect(result.partial).toBeNull()
    // the symbols it names (none here), and nothing else
    expect(result.mentions).toEqual([])
    expect(Object.keys(result).sort()).toEqual(["mentions", "ok", "partial", "text"])
    const list = await rpc(zhuangzi, "getDreams", { where: { id: rich } })
    expect(list.result.dreams[0]).not.toHaveProperty("interpretation")
  })

  it("asking again asks again", async () => {
    const first = await rpc(zhuangzi, "interpretDream", { id: rich })
    const second = await rpc(zhuangzi, "interpretDream", { id: rich })
    expect(first.result.ok).toBe(true)
    expect(second.result.ok).toBe(true)
  })

  it("a thin dream is not read", async () => {
    const { result } = await rpc(zhuangzi, "interpretDream", { id: thin })
    expect(result).toEqual({ ok: false, reason: "thin" })
  })

  it("a dream that had to be cut says so", async () => {
    const long = await createDream("long", LONG_DREAM)
    const cut = await rpc(zhuangzi, "interpretDream", { id: long })
    expect(cut.result.partial).toEqual({ cutText: true })
    const whole = await rpc(zhuangzi, "interpretDream", { id: rich })
    expect(whole.result.partial).toBeNull()
  })

  it("there is nothing to forget: those endpoints are gone", async () => {
    for (const name of ["forgetDreamInterpretation", "forgetSymbolInterpretation"]) {
      const { status } = await rpc(zhuangzi, name, { id: rich })
      expect(status, name).toBe(404)
    }
  })

  it("another user's dream is a 404", async () => {
    const { status, error } = await rpc(dalecooper!, "interpretDream", { id: rich })
    expect(status).toBe(404)
    expect(error?.name).toBe("NotFoundError")
  })

  it("a symbol on fewer than 3 dreams is thin", async () => {
    const { result } = await rpc(zhuangzi, "interpretSymbol", { id: mine })
    expect(result).toEqual({ ok: false, reason: "thin" })
  })

  it("a symbol on 3 dreams is read", async () => {
    const symbols = [{ id: mine, name: symbolName, code: symbolName }]
    tagged = [
      await createDream("tagged 1", RICH, symbols),
      await createDream("tagged 2", RICH, symbols),
      await createDream("tagged 3", RICH, symbols),
    ]
    const { result } = await rpc(zhuangzi, "interpretSymbol", { id: mine })
    expect(result.ok).toBe(true)
    expect(result.text).toContain("[Placeholder interpretation")
  })

  it("nothing of the sheep's travels with any list", async () => {
    const list = await rpc(zhuangzi, "getDreams", { where: { id: tagged[0] } })
    expect(list.result.dreams[0]).not.toHaveProperty("interpretation")
    expect(list.result.dreams[0].symbols[0]).not.toHaveProperty("interpretation")
    const usage = await rpc(zhuangzi, "getSymbolsWithUsage", { customOnly: true })
    const symbol = usage.result.symbols.find((s: { id: number }) => s.id === mine)
    expect(symbol).not.toHaveProperty("interpretation")
    for (const name of ["getSymbols", "getAutocompleteSymbols"]) {
      const { result } = await rpc(zhuangzi, name, { where: { id: mine } })
      expect(result.symbols[0], name).not.toHaveProperty("interpretation")
    }
  })

  it("another user's symbol and a built-in are 404", async () => {
    const foreign = await rpc(dalecooper!, "interpretSymbol", { id: mine })
    expect(foreign.status).toBe(404)
    const builtIns = await rpc(zhuangzi, "getSymbols", { where: { builtIn: true }, take: 1 })
    const builtIn = builtIns.result.symbols[0].id
    const read = await rpc(zhuangzi, "interpretSymbol", { id: builtIn })
    expect(read.status).toBe(404)
  })

  // ---- a typed message (issue #49): sayToElectricSheep ------------------------------------
  // a word no dream has, in whatever is typed here: the placeholder answers with a search for the
  // first word typed, and the server's log is searched for it at the end
  const token = `sheepword${Date.now()}`
  const said = (text: string, extra: Record<string, unknown> = {}) => ({
    text,
    history: [],
    page: "search",
    about: null,
    today: new Date().toISOString().slice(0, 10),
    ...extra,
  })

  it("a typed message is answered with text and a link that says how many dreams it finds", async () => {
    await createDream("typed 1", `${RICH} ${token}`)
    await createDream("typed 2", `${token}: ${RICH}`)
    const { status, result } = await rpc(
      zhuangzi,
      "sayToElectricSheep",
      said(`  ${token} where did it go?  `)
    )
    expect(status).toBe(200)
    expect(result, "restart the dev server with ELECTRIC_SHEEP_STUB=1").toEqual({
      ok: true,
      text: expect.stringContaining(`${PLACEHOLDER_ANSWER} Sent along: `),
      links: [
        {
          href: { pathname: "/search", query: { q: token } },
          label: `Search: "${token}" · 2 dreams`,
        },
      ],
      mentions: [],
    })
  })

  // An answer's words that name a symbol are linked by our code (mentions.ts): the caller's own
  // and switched-on symbols only. A symbol of someone else's with that very name is no link, and
  // its id goes nowhere.
  it("an answer names the caller's own symbols by where they stand, and nobody else's", async () => {
    expect(PLACEHOLDER_ANSWER).toContain(" journal ")
    const made: [Page, number][] = []
    try {
      // dalecooper has a symbol named after a word of the placeholder's answer; zhuangzi has none
      const theirs = await rpc(dalecooper!, "createSymbol", {
        name: "journal",
        code: `${run}-journal-theirs`,
      })
      expect(theirs.status).toBe(200)
      made.push([dalecooper!, theirs.result.id])
      const before = await rpc(zhuangzi, "sayToElectricSheep", said(`${token}?`))
      expect(before.status).toBe(200)
      expect(before.result.text).toContain(" journal ")
      expect(before.result.mentions).toEqual([])
      // dalecooper's own answer links it
      const own = await rpc(dalecooper!, "sayToElectricSheep", said(`${token}?`))
      const at = own.result.text.indexOf("journal")
      expect(own.result.mentions).toEqual([
        { start: at, end: at + "journal".length, symbol: theirs.result.id, icon: "tag" },
      ])
      // with one of the same name of their own, zhuangzi's answer links that one
      const mineToo = await rpc(zhuangzi, "createSymbol", {
        name: "Journal",
        code: `${run}-journal-mine`,
      })
      expect(mineToo.status).toBe(200)
      made.push([zhuangzi, mineToo.result.id])
      const after = await rpc(zhuangzi, "sayToElectricSheep", said(`${token}?`))
      expect(after.result.mentions.map((mention: { symbol: number }) => mention.symbol)).toEqual([
        mineToo.result.id,
      ])
    } finally {
      for (const [who, id] of made) await rpc(who, "deleteSymbol", { id })
    }
  })

  it("the count is of the caller's own dreams: someone else finds none", async () => {
    const { status, result } = await rpc(dalecooper!, "sayToElectricSheep", said(`${token}?`))
    expect(status).toBe(200)
    expect(result.links).toEqual([
      {
        href: { pathname: "/search", query: { q: token } },
        label: `Search: "${token}" · 0 dreams`,
      },
    ])
  })

  // What a placeholder answer says went along with the message (`sentAlong`, copy.ts), in parts:
  // the journal first, then the page in view and the card, when there is one
  const came = (text: string) => {
    const at = text.indexOf("Sent along: ")
    // without it nothing can be said about what went along: not "nothing did"
    if (at < 0) throw new Error('the answer has no "Sent along"')
    return text
      .slice(at + "Sent along: ".length, -1)
      .split("; ")
      .slice(2)
  }

  // The sheep's "brain" (maintainer, 2026-12-10): the journal goes along with every typed
  // message, on every page: the most recent dreams, as many as fit, and the symbols
  it("the caller's own journal goes along with every typed message, and nobody else's", async () => {
    for (const who of [zhuangzi, dalecooper!]) {
      const total = (await rpc(who, "getDreams", { take: 1 })).result.count as number
      const { status, result } = await rpc(who, "sayToElectricSheep", said(`${token}?`))
      expect(status).toBe(200)
      const [, sent, of, symbols] =
        /Sent along: the (\d+) most recent of your (\d+) dreams; your (\d+) symbols[.;]/.exec(
          result.text
        ) ?? []
      expect(Number(of), result.text).toBe(total)
      expect(Number(sent)).toBeGreaterThan(0)
      expect(Number(sent)).toBeLessThanOrEqual(total)
      expect(Number(symbols)).toBeGreaterThan(0)
      // nothing of a page or a card, when none was named
      expect(came(result.text)).toEqual([])
    }
  })

  it("a message may be about the card the sheep was brought to, with what was said before", async () => {
    const builtIns = await rpc(zhuangzi, "getSymbols", { where: { builtIn: true }, take: 1 })
    const history = [
      { from: "sheep", text: "baa. a field of clocks." },
      { from: "you", text: `${token} which clock?` },
      { from: "sheep", text: "the one that was right." },
    ]
    const answers: Record<string, string[]> = {}
    for (const [card, about] of [
      ["a dream", { kind: "dream", id: rich }],
      ["a dream too short to interpret", { kind: "dream", id: thin }],
      ["a symbol", { kind: "symbol", id: mine }],
      // the sheep can be brought to a built-in symbol too: it has the chat, no interpretation
      ["a built-in symbol", { kind: "symbol", id: builtIns.result.symbols[0].id as number }],
    ] as const) {
      const { status, result } = await rpc(
        zhuangzi,
        "sayToElectricSheep",
        said(`${token} and then?`, { about, history })
      )
      expect(status, card).toBe(200)
      answers[card] = came(result.text)
    }
    // the placeholder says which card came with the message. What is too little to interpret is
    // still a card in front of whoever types
    expect(answers).toEqual({
      "a dream": ["the dream you brought me to"],
      "a dream too short to interpret": ["the dream you brought me to"],
      "a symbol": ["the symbol you brought me to"],
      "a built-in symbol": ["the built-in symbol you brought me to"],
    })
  })

  // Not a 404: a card deleted since must not leave its conversation stuck on a shrug. What matters
  // is that nothing of such a card goes with the message, and the placeholder says so.
  it("another user's dream or symbol and a card that is not there are no card: answered without one", async () => {
    const answers: Record<string, string[]> = {}
    for (const [card, who, named] of [
      ["another user's dream", dalecooper!, { kind: "dream", id: rich }],
      ["another user's symbol", dalecooper!, { kind: "symbol", id: mine }],
      ["a dream that is not there", zhuangzi, { kind: "dream", id: 2_000_000_000 }],
      ["a symbol that is not there", zhuangzi, { kind: "symbol", id: 2_000_000_000 }],
    ] as const) {
      // as the card the sheep was brought to, and as the card it rests on
      for (const extra of [{ about: named }, { view: { card: named } }]) {
        const { status, result } = await rpc(who, "sayToElectricSheep", said(`${token}?`, extra))
        expect(status, card).toBe(200)
        answers[`${card}, ${Object.keys(extra)[0]}`] = came(result.text)
      }
    }
    expect(
      Object.values(answers).every((parts) => parts.length === 0),
      JSON.stringify(answers)
    ).toBe(true)
  })

  // "that can count as page context even if it is built in" (maintainer, 2026-12-10)
  it("the card the sheep only rests on goes along too: a dream, a symbol, a built-in symbol", async () => {
    const builtIns = await rpc(zhuangzi, "getSymbols", { where: { builtIn: true }, take: 1 })
    const builtIn = builtIns.result.symbols[0].id
    const answers: Record<string, string[]> = {}
    for (const [card, named] of [
      ["a dream", { kind: "dream", id: rich }],
      ["a dream too short to interpret", { kind: "dream", id: thin }],
      ["a symbol of their own", { kind: "symbol", id: mine }],
      ["a built-in symbol", { kind: "symbol", id: builtIn }],
    ] as const) {
      const { status, result } = await rpc(
        zhuangzi,
        "sayToElectricSheep",
        said(`${token}?`, { view: { card: named } })
      )
      expect(status, card).toBe(200)
      answers[card] = came(result.text)
    }
    expect(answers).toEqual({
      "a dream": ["the dream I stand on"],
      "a dream too short to interpret": ["the dream I stand on"],
      "a symbol of their own": ["the symbol I stand on"],
      "a built-in symbol": ["the built-in symbol I stand on"],
    })
    // the card it was brought to is the one that counts
    const both = await rpc(
      zhuangzi,
      "sayToElectricSheep",
      said(`${token}?`, {
        about: { kind: "dream", id: rich },
        view: { card: { kind: "symbol", id: mine } },
      })
    )
    expect(came(both.result.text)).toEqual(["the dream you brought me to"])
  })

  it("the page in view goes along by name only: the server reads the caller's own rows", async () => {
    const day = new Date().toISOString().slice(0, 10)
    const view = async (who: Page, page: string, view: unknown) => {
      const { status, result } = await rpc(
        who,
        "sayToElectricSheep",
        said(`${token}?`, { page, view })
      )
      expect(status, page).toBe(200)
      return came(result.text)
    }
    // Dreams: the day and its dream cards
    expect(await view(zhuangzi, "dreams", { day, dreams: [rich, thin] })).toEqual([
      `the Dreams page on ${day} with 2 dreams`,
    ])
    expect(await view(zhuangzi, "dreams", { day, dreams: [] })).toEqual([
      `the Dreams page on ${day} with 0 dreams`,
    ])
    // Search: the filters of its address, counted on the server, and the results in view
    expect(await view(zhuangzi, "search", { search: { q: token }, dreams: [rich] })).toEqual([
      "the Search page: 2 dreams found, 1 on screen",
    ])
    // Symbols: the cards in view
    expect(await view(zhuangzi, "symbols", { symbols: [mine] })).toEqual([
      "the Symbols page with 1 symbol",
    ])
    // Stats: what the charts are drawn from, counted on the server
    expect(
      await view(zhuangzi, "stats", { stats: { q: token, range: "all", bounds: null } })
    ).toEqual(["the Stats page: 2 dreams in the charts"])
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString()
    const later = new Date(Date.now() + 2 * 86_400_000).toISOString()
    expect(
      await view(zhuangzi, "stats", {
        stats: { q: token, range: "custom", bounds: { gte: tomorrow, lte: later } },
      })
    ).toEqual(["the Stats page: 0 dreams in the charts"])
    // the view of a page is for that page: a day is nothing on Search
    expect(await view(zhuangzi, "faq", { day, dreams: [rich] })).toEqual([])
  })

  it("someone else's ids in the view name nothing: no dream, no symbol, no count of theirs", async () => {
    const day = new Date().toISOString().slice(0, 10)
    const view = async (page: string, view: unknown) => {
      const { status, result } = await rpc(
        dalecooper!,
        "sayToElectricSheep",
        said(`${token}?`, { page, view })
      )
      expect(status, page).toBe(200)
      return came(result.text)
    }
    expect(await view("dreams", { day, dreams: [rich, thin] })).toEqual([
      `the Dreams page on ${day} with 0 dreams`,
    ])
    expect(await view("search", { search: { q: token }, dreams: [rich] })).toEqual([
      "the Search page: 0 dreams found, 0 on screen",
    ])
    expect(await view("search", { search: { symbolIds: [mine] }, dreams: [] })).toEqual([
      "the Search page: 0 dreams found, 0 on screen",
    ])
    expect(await view("symbols", { symbols: [mine] })).toEqual(["the Symbols page with 0 symbols"])
    expect(await view("stats", { stats: { q: token, range: "all", bounds: null } })).toEqual([
      "the Stats page: 0 dreams in the charts",
    ])
  })

  it("a view that makes no sense never stops an answer", async () => {
    for (const view of [
      "everything",
      { dreams: "all" },
      { search: { mood: ["x"] }, dreams: [rich] },
      { stats: { bounds: { gte: token, lte: token } } },
      { card: { kind: token, id: 1 } },
    ]) {
      const { status, result } = await rpc(
        zhuangzi,
        "sayToElectricSheep",
        said(`${token}?`, { page: "search", view, zone: token })
      )
      expect(status, JSON.stringify(view)).toBe(200)
      expect(result.ok, JSON.stringify(view)).toBe(true)
    }
  })

  // What gets past the parse goes into a query of the database, and a database error prints
  // what it was given: the search's words, into the server's log. An id no row can have and a
  // date that is none never arrive there; the part that held them is left out, the message is
  // answered. (The log is read by the last test of this group.)
  it("ids and dates the database cannot hold name nothing, and stop nothing", async () => {
    const TOO_BIG = 2_147_483_648
    const noDate = { gte: "2026-99-99T00:00:00Z", lte: "2026-13-45T99:99:99Z" }
    for (const [page, view, left] of [
      ["dreams", { dreams: [TOO_BIG] }, []],
      ["symbols", { symbols: [99_999_999_999] }, []],
      ["dreams", { card: { kind: "dream", id: 99_999_999_999 } }, []],
      ["symbols", { card: { kind: "symbol", id: TOO_BIG } }, []],
      ["search", { search: { q: token, symbolIds: [TOO_BIG] } }, []],
      ["search", { search: { q: token, range: "week", bounds: noDate } }, []],
      ["stats", { stats: { q: token, range: "week", bounds: noDate } }, []],
      // a range the server would have to cut itself is not believed either
      ["stats", { stats: { q: token, range: "month" } }, []],
      [
        "search",
        { search: { q: token, range: "custom", custom: { from: "9999-12-31", to: "9999-12-31" } } },
        [],
      ],
      // the rest of a view stays: the search without its cards
      [
        "search",
        { dreams: [TOO_BIG], search: { q: token } },
        ["the Search page: N found, 0 on screen"],
      ],
    ] as const) {
      const { status, result } = await rpc(
        zhuangzi,
        "sayToElectricSheep",
        said(`${token}?`, { page, view })
      )
      // every case is tried, whatever the one before did
      expect.soft(status, JSON.stringify(view)).toBe(200)
      expect.soft(result?.ok, JSON.stringify(view)).toBe(true)
      // (how many dreams hold the token depends on the fixtures of the tests before)
      expect
        .soft(
          result?.ok
            ? came(result.text).map((part) => part.replace(/\d+ dreams? found/, "N found"))
            : null,
          JSON.stringify(view)
        )
        .toEqual(left)
    }
    // the conversation's own card is part of the message, not a help: refused, and nothing repeated
    const { status, error } = await rpc(
      zhuangzi,
      "sayToElectricSheep",
      said(token, { about: { kind: "dream", id: TOO_BIG } })
    )
    expect(status).toBe(400)
    expect(error?.name).toBe("InvalidMessageError")
  })

  it("what is too long, too much or not a message is refused with a 400 that repeats nothing", async () => {
    const entry = { from: "you", text: token }
    for (const [why, input] of [
      [
        `${MAX_MESSAGE_CHARS + 1} characters`,
        said(token + "a".repeat(MAX_MESSAGE_CHARS + 1 - token.length)),
      ],
      ["nothing but spaces", said("   ")],
      ["21 earlier messages", said(token, { history: Array(21).fill(entry) })],
      [
        `an earlier message of ${MAX_HISTORY_TEXT_CHARS + 1}`,
        said(token, { history: [{ from: "you", text: "a".repeat(MAX_HISTORY_TEXT_CHARS + 1) }] }),
      ],
      ["a third voice", said(token, { history: [{ from: "system", text: token }] })],
      ["an unknown page", said(token, { page: `${token}-page` })],
      ["an unknown kind of card", said(token, { about: { kind: token, id: 1 } })],
      ["no message at all", null],
    ] as const) {
      const { status, error } = await rpc(zhuangzi, "sayToElectricSheep", input)
      expect(status, why).toBe(400)
      expect(error?.name, why).toBe("InvalidMessageError")
      expect(error?.message, why).not.toContain(token)
    }
    // exactly MAX_MESSAGE_CHARS and exactly ten exchanges go through
    const most = await rpc(
      zhuangzi,
      "sayToElectricSheep",
      said(token + " " + "a".repeat(MAX_MESSAGE_CHARS - 1 - token.length), {
        history: Array(20).fill(entry),
      })
    )
    expect(most.status).toBe(200)
  })

  it("nobody logged in: 401", async () => {
    const context = await browser.createIncognitoBrowserContext()
    const anonymous = await context.newPage()
    try {
      await anonymous.goto(`${BASE}/faq`, { waitUntil: "domcontentloaded" })
      const { status } = await rpc(anonymous, "sayToElectricSheep", said(`${token}?`))
      expect(status).toBe(401)
    } finally {
      await context.close()
    }
  })

  // only where the suite was told where that server writes (see vitest.config.e2e.mts)
  it.skipIf(!process.env.E2E_SERVER_LOG)(
    "nothing that was typed is in the server's log, answered or refused",
    async () => {
      await sleep(500)
      const log = readFileSync(process.env.E2E_SERVER_LOG!, "utf8")
      expect(log).toContain("sayToElectricSheep") // the right file: the requests are in it
      expect(log).not.toContain(token)
    }
  )

  it("switched off: 403", async () => {
    await setCheckboxSetting(zhuangzi, "electric-sheep", false)
    for (const [name, input] of [
      ["interpretDream", { id: rich }],
      ["interpretSymbol", { id: mine }],
      ["sayToElectricSheep", said("hello")],
    ] as const) {
      const { status, error } = await rpc(zhuangzi, name, input)
      expect(status, name).toBe(403)
      expect(error?.name, name).toBe("AuthorizationError")
    }
  })
})

const CUT_NOTE = partialNote("dream", { cutText: true })!
// A card's speech bubble button brings the sheep to that card and sends nothing (maintainer,
// 2026-12-11). On a card it was brought to, the sheep's bubble offers the interpretation as a
// link (the hint), and that link asks. What the sheep says is kept in the browser tab only, one
// chat per page; the ✕ of the chat box forgets it, and so does bringing the sheep to another card.
const CALL = BUTTON_LABELS.call
const HINT = '[data-sheep-bubble="hint"]'
const INTERPRET = "[data-interpret]"
const THREAD = '[data-sheep-bubble="thread"]'
const CHAT = "[data-chat-box]"
const SEND = `button[aria-label="${CHAT_LABELS.send}"]`
const FORGET = `button[aria-label="${CHAT_LABELS.forget}"]`

/** ✕: forgets the conversation in the sheep's bubble. */
async function forgetChat(page: Page) {
  await page.$eval(FORGET, (forget) => (forget as HTMLElement).click())
  await page.waitForFunction(
    (thread) => !document.querySelector(thread),
    { timeout: 30_000 },
    THREAD
  )
}

/** Click `button[aria-label=…]` inside the dream card containing the text; throws when there is none. */
async function clickInCard(page: Page, cardText: string, ariaLabel: string) {
  const clicked = await page.evaluate(
    (cardText, ariaLabel) => {
      const card = [...document.querySelectorAll(".MuiCard-root")].find((candidate) =>
        candidate.textContent?.includes(cardText)
      )
      const button = card?.querySelector(`button[aria-label="${ariaLabel}"]`) as HTMLElement | null
      button?.click()
      return !!button
    },
    cardText,
    ariaLabel
  )
  if (!clicked) throw new Error(`No "${ariaLabel}" button in a card containing "${cardText}"`)
}

function hasButton(page: Page, cardText: string, ariaLabel: string): Promise<boolean> {
  return page.evaluate(
    (cardText, ariaLabel) => {
      const card = [...document.querySelectorAll(".MuiCard-root")].find((candidate) =>
        candidate.textContent?.includes(cardText)
      )
      return !!card?.querySelector(`button[aria-label="${ariaLabel}"]`)
    },
    cardText,
    ariaLabel
  )
}

/** The card's speech bubble button: brings the sheep there, and waits until it has arrived. */
async function bringSheep(page: Page, cardText: string) {
  await clickInCard(page, cardText, CALL)
  await page.waitForFunction(
    (standing, cardText) =>
      !!document.querySelector(standing)?.closest(".relative")?.textContent?.includes(cardText),
    { timeout: 30_000 },
    STANDING,
    cardText
  )
}

/** Asks for a card's interpretation: its button brings the sheep, the link in the bubble asks. */
async function interpret(page: Page, cardText: string) {
  await bringSheep(page, cardText)
  await page.waitForSelector(INTERPRET, { timeout: 30_000 })
  await page.$eval(INTERPRET, (link) => (link as HTMLElement).click())
}

/** Whether that button of the card cannot be pressed; null when the card has no such button. */
function buttonDisabled(page: Page, cardText: string, ariaLabel: string): Promise<boolean | null> {
  return page.evaluate(
    (cardText, ariaLabel) => {
      const card = [...document.querySelectorAll(".MuiCard-root")].find((candidate) =>
        candidate.textContent?.includes(cardText)
      )
      const button = card?.querySelector(`button[aria-label="${ariaLabel}"]`)
      return button ? (button as HTMLButtonElement).disabled : null
    },
    cardText,
    ariaLabel
  )
}

// From md up a card's sheep stands in its margin; below md it hangs from the card's bottom edge,
// over the bubble, and only while there is one. Both can be in the page, CSS hides the other one
const STANDING = '[data-electric-sheep="standing"]'
const HANGING = '[data-electric-sheep="hanging"]'

/** The text of the card the electric sheep stands on (md up), or null when there is no sheep. */
function sheepCardText(page: Page): Promise<string | null> {
  return page.evaluate(
    (selector) => document.querySelector(selector)?.closest(".relative")?.textContent ?? null,
    STANDING
  )
}

function countOf(page: Page, selector: string): Promise<number> {
  return page.evaluate((selector) => document.querySelectorAll(selector).length, selector)
}

/** How many elements matching the selector take up room on the page. */
function visibleCount(page: Page, selector: string): Promise<number> {
  return page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].filter(
        (element) => element.getBoundingClientRect().width > 0
      ).length,
    selector
  )
}

interface Hanging {
  above: string // the text of what it hangs from
  aboveBottom: number
  // the column's edges there: a wide card (the sheep's card of a hand-written page) reaches 16px
  // beyond the column on both sides, and the sheep hangs at the column's left, as from a list's
  // card (whose wrapper, the thing above the sheep there, keeps the column's width)
  aboveLeft: number
  aboveWidth: number
  sheepTop: number // the turned image's box (the drawing's base is 16.54% of it lower)
  sheepHeight: number
  rotate: string
  frameLeft: number
  frameWidth: number
  frameBottom: number
  bubbleLeft: number
  bubbleWidth: number
  caretTop: number
  caretCenter: number
}

/** Every hanging sheep on the page that shows, measured with what it hangs from and its bubble. */
function hangingSheep(page: Page): Promise<Hanging[]> {
  return page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)]
        .filter((sheep) => sheep.getBoundingClientRect().width > 0)
        .map((sheep) => {
          const box = (element: Element | null | undefined) =>
            element?.getBoundingClientRect() ?? new DOMRect(NaN, NaN, NaN, NaN)
          const frame = sheep.parentElement!
          const block = frame.parentElement!
          const above = block.previousElementSibling
          const bubble = block.querySelector("[data-sheep-bubble]")
          const caret = bubble?.querySelector("[data-bubble-caret]")
          const beyond = above?.className.includes("-mx-4") ? 16 : 0
          return {
            above: above?.textContent ?? "",
            aboveBottom: box(above).bottom,
            aboveLeft: box(above).left + beyond,
            aboveWidth: box(above).width - 2 * beyond,
            sheepTop: box(sheep).top,
            sheepHeight: box(sheep).height,
            rotate: getComputedStyle(sheep).rotate,
            frameLeft: box(frame).left,
            frameWidth: box(frame).width,
            frameBottom: box(frame).bottom,
            bubbleLeft: box(bubble).left,
            bubbleWidth: box(bubble).width,
            caretTop: box(caret).top,
            caretCenter: box(caret).left + box(caret).width / 2,
          }
        }),
    HANGING
  )
}

function expectNear(actual: number, expected: number, tolerance = 1.5) {
  expect(Math.abs(actual - expected), `${actual} vs ${expected}`).toBeLessThan(tolerance)
}

/** Turned upside down, its base on the bottom edge of what is above, at the column's left, a
 * quarter of its width; the bubble below it 16px in on both sides, the caret just under the
 * drawing. */
function expectHangsUnder(hanging: Hanging) {
  expect(hanging.rotate).toBe("180deg")
  expectNear(hanging.sheepTop + 0.1654 * hanging.sheepHeight, hanging.aboveBottom)
  expectNear(hanging.frameLeft, hanging.aboveLeft)
  expectNear(hanging.frameWidth, hanging.aboveWidth / 4)
  expectNear(hanging.bubbleLeft, hanging.aboveLeft + 16)
  expectNear(hanging.bubbleWidth, hanging.aboveWidth - 32)
  expect(hanging.caretTop).toBeGreaterThanOrEqual(hanging.frameBottom - 0.5)
  expect(hanging.caretTop - hanging.frameBottom).toBeLessThan(8)
  // under the drawing's middle (14.77%..86.77% of the turned file's width)
  expectNear(hanging.caretCenter, hanging.frameLeft + 0.5077 * hanging.frameWidth, 4)
}

// The sheep's card always has a bubble: the card's answer while one is open, otherwise a tip of
// the tour (a click on the sheep shows the next one; nothing folds)
const TIP_BUBBLE = '[data-sheep-bubble="tip"]'
// every tip there is, whatever the account's settings
const EVERY_TIP = new Set(
  [
    tipPool({ optedIn: true, advancedCharting: true, trackSleepingTime: true }),
    tipPool({ optedIn: false, advancedCharting: false, trackSleepingTime: false }),
  ]
    .flat()
    .map(tipText)
)

/** The one tip bubble that shows, by its text; fails when there is none, or more than one. */
async function theTip(page: Page): Promise<string> {
  const [tip, ...more] = await visibleTexts(page, TIP_BUBBLE)
  expect(more).toEqual([])
  expect(tip, "a tip bubble").toBeDefined()
  expect(EVERY_TIP.has(tip!), tip).toBe(true)
  return tip!
}
// the card button's own outlined speech bubble, drawn inline in a line that points at the button
const BUTTON_ICON = 'svg[data-testid="TextsmsOutlinedIcon"]'

/** The text of each element matching the selector that takes up room on the page. A bubble's
 * chat box is not what it says (and its outline holds a hidden zero-width space, MUI's). */
function visibleTexts(page: Page, selector: string): Promise<string[]> {
  return page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)]
        .filter((element) => element.getBoundingClientRect().width > 0)
        .map((element) => {
          const words = element.cloneNode(true) as HTMLElement
          words.querySelectorAll("[data-chat-box]").forEach((box) => box.remove())
          return words.textContent ?? ""
        }),
    selector
  )
}

/** Counts what the page sends to the sheep from now on: interpret requests and typed messages. */
function countAsks(page: Page): { count: () => number; stop: () => void } {
  let asks = 0
  const listener = (request: HTTPRequest) => {
    if (
      request.method() === "POST" &&
      /\/api\/rpc\/(interpret(Dream|Symbol)|sayToElectricSheep)$/.test(request.url())
    )
      asks++
  }
  page.on("request", listener)
  return { count: () => asks, stop: () => page.off("request", listener) }
}

// While the sheep thinks, its card's bubble is open already, with the page loader in it
const WAITING = '[data-sheep-bubble="waiting"]'

/**
 * Holds the page's interpret requests back (the placeholder answers at once) until `release()`:
 * the waiting state is there for as long as a test looks at it, however slow the run. `stop()`
 * lets go of whatever is still held and ends the hold.
 */
async function holdAsks(page: Page): Promise<{ release: () => void; stop: () => Promise<void> }> {
  const held: HTTPRequest[] = []
  let holding = true
  const onRequest = (request: HTTPRequest) => {
    if (request.isInterceptResolutionHandled()) return
    const ask =
      request.method() === "POST" && /\/api\/rpc\/interpret(Dream|Symbol)$/.test(request.url())
    if (ask && holding) held.push(request)
    else void request.continue()
  }
  const release = () => {
    holding = false
    for (const request of held.splice(0)) void request.continue().catch(() => undefined)
  }
  await page.setRequestInterception(true)
  page.on("request", onRequest)
  return {
    release,
    stop: async () => {
      release()
      page.off("request", onRequest)
      await page.setRequestInterception(false)
    },
  }
}

// real mouse clicks: in development Next's error overlay (the known hydration warning) lies open
// over the page and would take them
async function hideDevOverlay(page: Page) {
  await page.addStyleTag({ content: "nextjs-portal { display: none !important }" })
}

describe("on the dreams page (placeholder mode)", () => {
  const run = `${FIXTURE_PREFIX}${Date.now()}`
  const FIRST = `${run} first`
  const SECOND = `${run} second`
  const LAST = `${run} last`
  let browser: Browser
  let page: Page
  let sheepBefore: boolean | undefined
  let day: { noon: Date; param: string } // a day holding nothing but this run's fixtures
  const dreamIds: number[] = []

  async function createDream(title: string, description: string) {
    const { status, result, error } = await rpc(page, "createDream", {
      dreamAt: day.noon.toISOString(),
      title,
      description,
      type: "REGULAR",
      time: "NIGHT",
      recall: "N_A",
      mood: 3,
      favorite: false,
      symbols: [],
    })
    if (status !== 200) throw new Error(`createDream: ${status} ${error?.name} ${error?.message}`)
    dreamIds.push(result.id)
  }

  async function openDreams() {
    await page.goto(`${BASE}/dreams?date=${day.param}`, { waitUntil: "networkidle2" })
    await waitForText(page, LAST)
    await sleep(500)
  }

  async function reload() {
    await page.reload({ waitUntil: "networkidle2" })
    await waitForText(page, LAST)
    await sleep(500)
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    sheepBefore = await setCheckboxSetting(page, "electric-sheep", true)
    day = await emptyDay(page)
    // the dreams page lists a day by id, so creation order is the order on the page
    await createDream(FIRST, LONG_DREAM)
    await createDream(SECOND, RICH)
    await createDream(LAST, "short")
  })
  afterAll(async () => {
    // tolerant on purpose: runs after a test failed midway, and rpc() never throws
    if (page) {
      const left = await rpc(page, "getDreams", {
        where: { title: { startsWith: FIXTURE_PREFIX } },
      })
      const leftIds: number[] = (left.result?.dreams ?? []).map((d: { id: number }) => d.id)
      for (const id of new Set([...dreamIds, ...leftIds])) await rpc(page, "deleteDream", { id })
      await page.setOfflineMode(false).catch(() => undefined)
      if (sheepBefore !== undefined) await setCheckboxSetting(page, "electric-sheep", sheepBefore)
    }
    await browser?.close()
  })

  it("nothing asked yet: the sheep rests on the second-to-last card, with a tip", async () => {
    await openDreams()
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    expect(await visibleCount(page, STANDING)).toBe(1)
    expect(await sheepCardText(page)).toContain(SECOND)
    await theTip(page)
    // every card has its speech bubble button; at rest nothing is offered
    for (const title of [FIRST, SECOND, LAST]) expect(await hasButton(page, title, CALL)).toBe(true)
    expect(await countOf(page, HINT)).toBe(0)
    expect(await countOf(page, INTERPRET)).toBe(0)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
  })

  it("a click on the sheep brings the next tip, folds nothing and asks nothing", async () => {
    await hideDevOverlay(page)
    const asks = countAsks(page)
    try {
      const first = await theTip(page)
      await (await page.$(STANDING))!.click()
      await sleep(300)
      const second = await theTip(page)
      expect(second).not.toBe(first)
      await (await page.$(STANDING))!.click()
      await sleep(300)
      expect(await theTip(page)).not.toBe(second)
      expect(await sheepCardText(page)).toContain(SECOND)
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
  })

  it("offline the sheep and its tip go, and the connection brings them back", async () => {
    await theTip(page)
    await page.setOfflineMode(true)
    try {
      await page.waitForFunction(() => !document.querySelector("[data-electric-sheep]"), {
        timeout: 30_000,
      })
      expect(await countOf(page, "[data-sheep-bubble]")).toBe(0)
    } finally {
      await page.setOfflineMode(false)
    }
    // back online it is the tour again: the sheep on its card, a tip in its bubble
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    expect(await sheepCardText(page)).toContain(SECOND)
    await theTip(page)
  })

  it("search: the sheep rests on the second-to-last result with a tip, and a click brings the next", async () => {
    // the three fixture dreams, newest first: LAST, SECOND, FIRST
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(500)
    expect(await visibleCount(page, STANDING)).toBe(1)
    expect(await sheepCardText(page)).toContain(SECOND)
    // the tip is right under the sheep's card
    expect(
      await page.evaluate(
        (standing, tip) =>
          document.querySelector(standing)!.closest(".MuiGrid-item") ===
          document.querySelector(tip)!.closest(".MuiGrid-item"),
        STANDING,
        TIP_BUBBLE
      )
    ).toBe(true)
    await hideDevOverlay(page)
    const asks = countAsks(page)
    try {
      const first = await theTip(page)
      await (await page.$(STANDING))!.click()
      await sleep(300)
      expect(await theTip(page)).not.toBe(first)
      expect(await sheepCardText(page)).toContain(SECOND)
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
    // back to the day, freshly loaded, for the tests below
    await openDreams()
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
  })

  it("a card's speech bubble button brings the sheep and sends nothing: it offers to interpret", async () => {
    const asks = countAsks(page)
    try {
      await bringSheep(page, FIRST)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      await sleep(300)
      expect(await sheepCardText(page)).toContain(FIRST)
      // the address names the card, as a link to it would
      expect(new URL(page.url()).searchParams.get("id")).toBe(String(dreamIds[0]))
      // no tip is left behind where it rested: one bubble, the offer, with the chat box under it
      expect(await countOf(page, TIP_BUBBLE)).toBe(0)
      expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
      const hint = CARD_HINT.dream
      expect((await visibleTexts(page, HINT))[0]).toContain(hint.before + hint.link + hint.after)
      expect(await visibleTexts(page, INTERPRET)).toEqual([hint.link])
      expect(await countOf(page, `${HINT} ${CHAT}`)).toBe(1)
      // nothing was said: nothing to forget, and no caption of an AI's answer
      expect(await countOf(page, FORGET)).toBe(0)
      expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
      // a click on the sheep would set the offer aside for a tip (a test of its own, below)
      expect(
        await page.$eval(STANDING, (sheep) => window.getComputedStyle(sheep).pointerEvents)
      ).toBe("auto")
      // and all of that without a word to the server
      expect(asks.count()).toBe(0)
      // FIRST is taller than the window. The click was for the sheep: its bubble is what comes
      // into view, not the top of the card (where a link to the card, or its "… more", leads).
      // To the pixel: a scroll lands on whole pixels, and a card's edge need not be on one
      await sleep(1000)
      expect(
        await page.$eval(HINT, (bubble) => {
          const box = bubble.getBoundingClientRect()
          return box.top >= -1 && box.bottom <= window.innerHeight + 1
        })
      ).toBe(true)
    } finally {
      asks.stop()
    }
  })

  it("the link asks, and the answer appears in the bubble, with a note when the dream was cut", async () => {
    const asks = countAsks(page)
    try {
      // the sheep at FIRST with its offer, whatever ran before this
      await openDreams()
      await bringSheep(page, FIRST)
      await page.waitForSelector(INTERPRET, { timeout: 30_000 })
      await page.$eval(INTERPRET, (link) => (link as HTMLElement).click())
      await waitForText(page, BUBBLE_CAPTION)
      await sleep(300)
      const text = await bodyText(page)
      expect(text).toContain("[Placeholder interpretation")
      expect(text).toContain(CUT_NOTE)
      expect(await sheepCardText(page)).toContain(FIRST)
      expect(await countOf(page, TIP_BUBBLE)).toBe(0)
      expect(await countOf(page, HINT)).toBe(0)
      expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
      expect(await visibleCount(page, THREAD)).toBe(1)
      // asked once, nothing was typed, and the link is gone: this card's interpretation is here
      expect(asks.count()).toBe(1)
      expect(await countOf(page, '[data-said-by="you"]')).toBe(0)
      expect(await countOf(page, INTERPRET)).toBe(0)
      // the card's button is what it was: it only brings the sheep
      expect(await hasButton(page, FIRST, CALL)).toBe(true)
      expect(await countOf(page, 'button[aria-label*="interpretation"]')).toBe(0)
    } finally {
      asks.stop()
    }
  })

  // maintainer, 2026-12-11: an interpretation of one dream left under another one is confusing.
  // The sheep brought to another card by that card's button starts the page's chat over.
  it("another card's button takes the sheep, and the chat starts over there", async () => {
    const answers = async () =>
      (await bodyText(page)).split("[Placeholder interpretation").length - 1
    const asks = countAsks(page)
    try {
      await bringSheep(page, SECOND)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      await sleep(300)
      expect(await sheepCardText(page)).toContain(SECOND)
      // The sheep left a card taller than the window, which wraps its text anew as it narrows,
      // so the page is still moving when the sheep arrives. Once it has settled, the card whose
      // button was clicked is in view with the sheep's bubble under it: both fit into the window
      await sleep(1200)
      const arrived = await page.evaluate((standing) => {
        const item = document.querySelector(standing)?.closest(".relative")?.parentElement
        const bubble = item?.querySelector("[data-sheep-bubble]")
        if (!item || !bubble) return null
        const whole = item.getBoundingClientRect()
        const said = bubble.getBoundingClientRect()
        return {
          fits: whole.height <= window.innerHeight,
          cardInView: whole.top >= -1,
          bubbleInView: said.top >= -1 && said.bottom <= window.innerHeight + 1,
        }
      }, STANDING)
      expect(arrived).toEqual({ fits: true, cardInView: true, bubbleInView: true })
      // nothing of FIRST's interpretation came along (not in the tab's storage either), and
      // moving asked nothing: the bubble offers SECOND
      expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
      expect(await visibleCount(page, THREAD)).toBe(0)
      expect(await bodyText(page)).not.toContain(CUT_NOTE)
      expect(await answers()).toBe(0)
      expect(
        await page.evaluate(
          () =>
            Object.keys(window.sessionStorage).filter((key) => key.startsWith("ds.chat.")).length
        )
      ).toBe(0)
      expect(asks.count()).toBe(0)
      expect(await visibleTexts(page, INTERPRET)).toEqual([CARD_HINT.dream.link])
      await page.$eval(INTERPRET, (link) => (link as HTMLElement).click())
      await page.waitForFunction(
        () => document.querySelectorAll('[data-said-by="sheep"]').length === 1,
        { timeout: 30_000 }
      )
      await sleep(300)
      expect(await answers()).toBe(1)
      expect(asks.count()).toBe(1)
      expect(await countOf(page, INTERPRET)).toBe(0)
      // its own button again: the sheep is here already, and the chat stays
      await bringSheep(page, SECOND)
      await sleep(500)
      expect(await answers()).toBe(1)
      // back on FIRST: a new chat again, which offers FIRST; interpreted once more for the
      // tests that follow
      await bringSheep(page, FIRST)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      await sleep(300)
      expect(await sheepCardText(page)).toContain(FIRST)
      expect(await answers()).toBe(0)
      await page.$eval(INTERPRET, (link) => (link as HTMLElement).click())
      await waitForText(page, CUT_NOTE)
      await sleep(300)
      expect(await answers()).toBe(1)
      expect(asks.count()).toBe(2)
    } finally {
      asks.stop()
    }
  })

  it("reload: the conversation is still in the tab, and nobody is asked again", async () => {
    const asks = countAsks(page)
    try {
      await reload()
      await page.waitForSelector(THREAD, { timeout: 30_000 })
      await sleep(300)
      const text = await bodyText(page)
      expect(text).toContain("[Placeholder interpretation")
      expect(text).toContain(CUT_NOTE)
      expect(text).toContain(BUBBLE_CAPTION)
      expect(await sheepCardText(page)).toContain(FIRST)
      expect(await countOf(page, TIP_BUBBLE)).toBe(0)
      // which card the interpretation is of came back with it: it is not offered again
      expect(await countOf(page, INTERPRET)).toBe(0)
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
  })

  it("✕ forgets it: the sheep stays on its card and offers again, and nothing was saved", async () => {
    await forgetChat(page)
    await page.waitForSelector(HINT, { timeout: 30_000 })
    await sleep(300)
    expect(await sheepCardText(page)).toContain(FIRST)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    expect(await visibleTexts(page, INTERPRET)).toEqual([CARD_HINT.dream.link])
    // a fresh load has nothing to bring back: the card can only be interpreted again
    await reload()
    await page.waitForSelector(HINT, { timeout: 30_000 })
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    expect(await sheepCardText(page)).toContain(FIRST)
    // with no card named in the address the sheep rests again, with a tip
    await openDreams()
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    expect(await sheepCardText(page)).toContain(SECOND)
    await theTip(page)
    for (const title of [FIRST, SECOND]) expect(await hasButton(page, title, CALL)).toBe(true)
  })

  it("while it talks the sheep is not clickable; at rest only the drawing takes a click", async () => {
    await interpret(page, FIRST)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    expect(await sheepCardText(page)).toContain(FIRST)
    // nothing to show or hide, and no tip to turn: clicks pass through the sheep
    expect(
      await page.$eval(STANDING, (sheep) => window.getComputedStyle(sheep).pointerEvents)
    ).toBe("none")
    await forgetChat(page)
    await page.waitForSelector(HINT, { timeout: 30_000 })
    // at rest it has its tips again
    await openDreams()
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    expect(await sheepCardText(page)).toContain(SECOND)
    await hideDevOverlay(page)
    const before = await theTip(page)
    // the image's box reaches below the card, over the gap and the bubble's top edge; the drawing
    // does not: a click in the gap under the card leaves the tip alone
    const gap = await page.evaluate((selector) => {
      const card = document
        .querySelector(selector)!
        .parentElement!.querySelector(".MuiCard-root")!
        .getBoundingClientRect()
      return { x: card.left - 10, y: card.bottom + 6 }
    }, STANDING)
    await page.mouse.click(gap.x, gap.y)
    await sleep(300)
    expect(await theTip(page)).toBe(before)
    // a real mouse click on the drawing's middle, scrolled into view first: it has to win the
    // hit test (turned by `rotate`, older Chromium skipped it without a layer of its own)
    await (await page.$(STANDING))!.click()
    await sleep(300)
    expect(await theTip(page)).not.toBe(before)
    expect(await sheepCardText(page)).toContain(SECOND)
  })

  it("a click while it offers brings a tip, the sheep stays; the card's button offers again", async () => {
    await openDreams()
    await bringSheep(page, FIRST)
    await page.waitForSelector(HINT, { timeout: 30_000 })
    await sleep(300)
    await hideDevOverlay(page)
    const asks = countAsks(page)
    try {
      // the offer is set aside (maintainer, 2026-12-13): the tour goes on, on the same card
      await (await page.$(STANDING))!.click()
      await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
      await sleep(300)
      expect(await visibleCount(page, HINT)).toBe(0)
      expect(await sheepCardText(page)).toContain(FIRST)
      const first = await theTip(page)
      await (await page.$(STANDING))!.click()
      await sleep(300)
      expect(await theTip(page)).not.toBe(first)
      expect(await sheepCardText(page)).toContain(FIRST)
      // the card's own speech bubble button brings the offer back
      await clickInCard(page, FIRST, CALL)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      await sleep(300)
      expect(await visibleCount(page, TIP_BUBBLE)).toBe(0)
      expect(await sheepCardText(page)).toContain(FIRST)
      // and another card's offer is its own: set aside on one card, offered on the next
      await (await page.$(STANDING))!.click()
      await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
      await bringSheep(page, SECOND)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      expect(await sheepCardText(page)).toContain(SECOND)
      // none of it asked anything
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
  })

  it("a thin dream gets a shrug in the bubble, and nothing is saved", async () => {
    await interpret(page, LAST)
    await waitForText(page, SILENCE_COPY.thin)
    expect(await sheepCardText(page)).toContain(LAST)
    expect(await visibleCount(page, THREAD)).toBe(1)
    // a shrug is no interpretation: the link is still there, on a line of its own
    expect(await visibleTexts(page, INTERPRET)).toEqual([standalone(CARD_HINT.dream.link)])
    await forgetChat(page)
    await waitForText(page, SILENCE_COPY.thin, { absent: true })
    await reload()
    expect(await bodyText(page)).not.toContain(SILENCE_COPY.thin)
    expect(await hasButton(page, LAST, CALL)).toBe(true)
  })

  it("the sheep never asks: under a shrug its click does nothing, and at rest brings the next tip", async () => {
    await interpret(page, LAST)
    await waitForText(page, SILENCE_COPY.thin)
    expect(await sheepCardText(page)).toContain(LAST)
    const asks = countAsks(page)
    try {
      expect(
        await page.$eval(STANDING, (sheep) => window.getComputedStyle(sheep).pointerEvents)
      ).toBe("none")
      await forgetChat(page)
      await waitForText(page, SILENCE_COPY.thin, { absent: true })
      // nothing is said any more: the sheep stays on LAST and offers again
      await page.waitForSelector(HINT, { timeout: 30_000 })
      expect(await sheepCardText(page)).toContain(LAST)
      // at rest (no card named) it has its tips, and a click turns them
      await openDreams()
      await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
      await sleep(300)
      await hideDevOverlay(page)
      expect(await sheepCardText(page)).toContain(SECOND)
      expect(await hasButton(page, LAST, CALL)).toBe(true)
      const before = await theTip(page)
      await (await page.$(STANDING))!.click()
      await sleep(300)
      expect(await theTip(page)).not.toBe(before)
      expect(await bodyText(page)).not.toContain(SILENCE_COPY.thin)
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
  })

  it("the server refuses: a shrug, not a crash", async () => {
    const refuse = (request: HTTPRequest) => {
      if (request.isInterceptResolutionHandled()) return
      if (request.method() === "POST" && request.url().endsWith("/api/rpc/interpretDream")) {
        void request.respond({
          status: 403,
          contentType: "application/json",
          body: '{"json":{"error":{"name":"AuthorizationError","message":"off","statusCode":403}}}',
        })
      } else {
        void request.continue()
      }
    }
    await page.setRequestInterception(true)
    page.on("request", refuse)
    try {
      await interpret(page, LAST)
      await waitForText(page, SILENCE_COPY.unavailable)
      const text = await bodyText(page)
      for (const title of [FIRST, SECOND, LAST]) expect(text).toContain(title)
    } finally {
      page.off("request", refuse)
      await page.setRequestInterception(false)
    }
    await forgetChat(page)
  })

  it("on a phone the sheep hangs from its card over the bubble, a tip or an answer", async () => {
    await page.setViewport({ width: 375, height: 800 })
    try {
      await openDreams()
      // at rest: from the resting card, over its tip
      await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
      await sleep(300)
      expect(await visibleCount(page, STANDING)).toBe(0)
      const [resting, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(resting!.above).toContain(SECOND)
      expectHangsUnder(resting!)
      await theTip(page)
      // a card's button brings it: it hangs from that card now, over the offer
      await bringSheep(page, FIRST)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      await sleep(300)
      const [offering, ...extra] = await hangingSheep(page)
      expect(extra).toEqual([])
      expect(offering!.above).toContain(FIRST)
      expectHangsUnder(offering!)
      // an answer opens under its card, as on desktop, and no dialog
      await page.$eval(INTERPRET, (link) => (link as HTMLElement).click())
      await waitForText(page, BUBBLE_CAPTION)
      await sleep(300)
      expect(await countOf(page, ".MuiDialog-root")).toBe(0)
      expect(await visibleCount(page, STANDING)).toBe(0)
      const [moved, ...others] = await hangingSheep(page)
      expect(others).toEqual([])
      expect(moved!.above).toContain(FIRST)
      expectHangsUnder(moved!)
      // the chat box fits the bubble, its field at 16px (a smaller one makes a phone zoom in)
      const chat = await page.evaluate((selector) => {
        const box = document.querySelector(selector)!
        const bubble = box.closest("[data-sheep-bubble]")!.getBoundingClientRect()
        const field = box.querySelector("input")!
        const rect = box.getBoundingClientRect()
        return {
          inside: rect.left >= bubble.left && rect.right <= bubble.right,
          fontSize: window.getComputedStyle(field).fontSize,
          fieldWidth: field.getBoundingClientRect().width,
        }
      }, CHAT)
      expect(chat).toMatchObject({ inside: true, fontSize: "16px" })
      expect(chat.fieldWidth).toBeGreaterThan(120)
      // ✕ never asks; the sheep stays where it was brought, with its offer
      const asks = countAsks(page)
      try {
        await forgetChat(page)
        await page.waitForSelector(HINT, { timeout: 30_000 })
        await sleep(300)
        const [back, ...rest] = await hangingSheep(page)
        expect(rest).toEqual([])
        expect(back!.above).toContain(FIRST)
        expect(asks.count()).toBe(0)
      } finally {
        asks.stop()
      }
      expect(await countOf(page, ".MuiDialog-root")).toBe(0)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  it("offline: nothing at all, and the conversation is back with the connection", async () => {
    await reload()
    await interpret(page, FIRST)
    await waitForText(page, BUBBLE_CAPTION)
    await page.setOfflineMode(true)
    try {
      await waitForText(page, BUBBLE_CAPTION, { absent: true })
      expect(await countOf(page, 'button[aria-label*="electric sheep"]')).toBe(0)
      expect(await countOf(page, "[data-electric-sheep]")).toBe(0)
      expect(await countOf(page, "[data-sheep-bubble]")).toBe(0)
      expect(await countOf(page, CHAT)).toBe(0)
      expect(await countOf(page, INTERPRET)).toBe(0)
      expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    } finally {
      await page.setOfflineMode(false)
    }
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    expect(await sheepCardText(page)).toContain(FIRST)
    await forgetChat(page)
  })

  it("on the card the sheep rests on, the button turns its tip into the offer, then the answer", async () => {
    // a fresh load without a card in the address: the sheep rests on SECOND with a tip
    await openDreams()
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    expect(await sheepCardText(page)).toContain(SECOND)
    await bringSheep(page, SECOND)
    await page.waitForSelector(HINT, { timeout: 30_000 })
    expect(await countOf(page, TIP_BUBBLE)).toBe(0)
    expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
    await page.$eval(INTERPRET, (link) => (link as HTMLElement).click())
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    expect(await countOf(page, TIP_BUBBLE)).toBe(0)
    expect(await countOf(page, HINT)).toBe(0)
    expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
    expect(await sheepCardText(page)).toContain(SECOND)
  })

  it("while the sheep thinks its bubble is already open, the page loader in it", async () => {
    // the sheep stands on SECOND with its interpretation; FIRST's answer is held back until
    // everything about the waiting is checked
    const held = await holdAsks(page)
    try {
      await interpret(page, FIRST)
      await page.waitForSelector(WAITING, { timeout: 10_000 })
      await sleep(300)
      expect(await countOf(page, `${WAITING} .loading-spiral`)).toBe(1)
      // the sheep is over there, and what it said about SECOND stayed behind: a new chat
      expect(await sheepCardText(page)).toContain(FIRST)
      expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
      expect(await countOf(page, '[data-said-by="sheep"]')).toBe(0)
      // one thing is asked at a time: no link to ask with, and nothing typed
      expect(await countOf(page, INTERPRET)).toBe(0)
      expect(await page.$eval(SEND, (send) => (send as HTMLButtonElement).disabled)).toBe(true)
      // no tip to turn: the sheep is not clickable while it thinks
      expect(
        await page.$eval(STANDING, (sheep) => window.getComputedStyle(sheep).pointerEvents)
      ).toBe("none")
      // a card's button only brings the sheep, so it stays a button, while the sheep thinks too
      for (const title of [FIRST, SECOND, LAST])
        expect(await buttonDisabled(page, title, CALL)).toBe(false)
      // its own card's button changes nothing: the sheep is here, still thinking
      await bringSheep(page, FIRST)
      await sleep(300)
      expect(await countOf(page, WAITING)).toBe(1)
      // another card's button starts the chat over: the sheep offers that card, and the answer
      // that is still on its way is nobody's
      await bringSheep(page, LAST)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      expect(await countOf(page, WAITING)).toBe(0)
      expect(await visibleTexts(page, INTERPRET)).toEqual([CARD_HINT.dream.link])
      held.release()
      await sleep(1500)
      expect(await countOf(page, '[data-said-by="sheep"]')).toBe(0)
      expect(await bodyText(page)).not.toContain(CUT_NOTE)
      expect(await sheepCardText(page)).toContain(LAST)
      expect(await countOf(page, HINT)).toBe(1)
    } finally {
      await held.stop()
    }
  })

  it("on a phone the sheep hangs over the waiting bubble, and a shrug takes the loader's place", async () => {
    await page.setViewport({ width: 375, height: 800 })
    const held = await holdAsks(page)
    try {
      await openDreams()
      await interpret(page, LAST)
      await page.waitForSelector(WAITING, { timeout: 10_000 })
      await sleep(300)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toContain(LAST)
      expectHangsUnder(hanging!)
      // LAST is too thin to read
      held.release()
      await waitForText(page, SILENCE_COPY.thin)
      expect(await countOf(page, WAITING)).toBe(0)
      await forgetChat(page)
      await waitForText(page, SILENCE_COPY.thin, { absent: true })
    } finally {
      await held.stop()
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  it("switched off: no buttons, no chat box, the conversation forgotten, and the same sheep with its tips", async () => {
    // something said, still in the tab when the sheep is switched off
    await openDreams()
    await interpret(page, SECOND)
    await waitForText(page, BUBBLE_CAPTION)
    const chats = () =>
      page.evaluate(() =>
        Object.keys(window.sessionStorage).filter((key) => key.startsWith("ds.chat."))
      )
    expect(await chats()).toHaveLength(1)
    await setCheckboxSetting(page, "electric-sheep", false)
    await openDreams()
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    expect(await countOf(page, 'button[aria-label*="electric sheep"]')).toBe(0)
    expect(await countOf(page, CHAT)).toBe(0)
    expect(await countOf(page, THREAD)).toBe(0)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    expect(await chats()).toEqual([])
    // a card named in the address (a link, its own "… more") still gets the sheep, with a tip:
    // the offer to interpret is for those who opted in
    await page.goto(`${BASE}/dreams?date=${day.param}&id=${dreamIds[0]}`, {
      waitUntil: "networkidle2",
    })
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    expect(await sheepCardText(page)).toContain(FIRST)
    expect(await countOf(page, HINT)).toBe(0)
    expect(await countOf(page, INTERPRET)).toBe(0)
    await theTip(page)
    await openDreams()
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    // the tour is for everyone logged in: the sheep rests where it always does
    expect(await visibleCount(page, STANDING)).toBe(1)
    expect(await sheepCardText(page)).toContain(SECOND)
    const first = await theTip(page)
    await hideDevOverlay(page)
    await (await page.$(STANDING))!.click()
    await sleep(300)
    expect(await theTip(page)).not.toBe(first)
    // a phone gets the same, the sheep hanging over its tip
    await page.setViewport({ width: 375, height: 800 })
    try {
      await openDreams()
      await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
      await sleep(300)
      await theTip(page)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toContain(SECOND)
      expectHangsUnder(hanging!)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })
})

const ANY_SHEEP_BUTTON = 'button[aria-label*="electric sheep"]'

/**
 * Whether the symbol card titled exactly `name` holds an element matching `selector`; null when no
 * card has that title. An exact title, not a substring: built-in names are short words that can
 * turn up in another symbol's description.
 */
function symbolCardHas(page: Page, name: string, selector: string): Promise<boolean | null> {
  return page.evaluate(
    (name, selector) => {
      const card = [...document.querySelectorAll(".MuiCard-root")].find(
        // the header's title is untypographed: its first child node is the name itself (an
        // attached picture adds a marker after it)
        (candidate) =>
          candidate.querySelector(".MuiCardHeader-content")?.childNodes[0]?.textContent === name
      )
      return card ? !!card.querySelector(selector) : null
    },
    name,
    selector
  )
}

type ListedSymbol = { id: number; name: string; builtIn: boolean; interpretation: unknown }

describe("on the symbols page (placeholder mode)", () => {
  const run = `${FIXTURE_PREFIX}${Date.now()}`
  const MINE = `${run}-mine`
  let browser: Browser
  let page: Page
  let sheepBefore: boolean | undefined
  let mine: number
  const dreamIds: number[] = []

  async function symbolsPage(n: number): Promise<{ symbols: ListedSymbol[]; count: number }> {
    const { result } = await rpc(page, "getSymbolsWithUsage", {
      skip: ITEMS_PER_PAGE * (n - 1),
      take: ITEMS_PER_PAGE,
    })
    return { symbols: result.symbols, count: result.count }
  }

  // the page a symbol sits on, as the server sorts them (by use, then by id)
  async function pageOf(symbolId: number): Promise<number> {
    const { result } = await rpc(page, "getSymbolsWithUsage", { positionOfId: symbolId, take: 1 })
    return Math.ceil(result.symbolPosition / ITEMS_PER_PAGE)
  }

  async function openSymbols(n: number, waitFor: string) {
    await page.goto(`${BASE}/symbols?page=${n}`, { waitUntil: "networkidle2" })
    await waitForText(page, waitFor)
    await sleep(500)
  }

  // a new symbol without dreams sorts after every other one: the last page
  async function openLastPage() {
    await page.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
    await page.waitForSelector(".MuiPagination-ul", { timeout: 30_000 })
    await gotoLastPaginationPage(page)
    await waitForText(page, MINE)
    await sleep(500)
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    sheepBefore = await setCheckboxSetting(page, "electric-sheep", true)
    const symbol = await rpc(page, "createSymbol", { name: MINE, code: MINE })
    if (symbol.status !== 200) throw new Error(`createSymbol: ${symbol.status}`)
    mine = symbol.result.id
  })
  afterAll(async () => {
    // tolerant on purpose: runs after a test failed midway, and rpc() never throws. Dreams first,
    // then the symbol they are tagged with
    if (page) {
      const dreams = await rpc(page, "getDreams", {
        where: { title: { startsWith: FIXTURE_PREFIX } },
      })
      const leftDreams: number[] = (dreams.result?.dreams ?? []).map((d: { id: number }) => d.id)
      for (const id of new Set([...dreamIds, ...leftDreams])) await rpc(page, "deleteDream", { id })
      const symbols = await rpc(page, "getSymbolsWithUsage", { customOnly: true })
      const leftSymbols: number[] = (symbols.result?.symbols ?? [])
        .filter((s: { name: string }) => s.name.startsWith(FIXTURE_PREFIX))
        .map((s: { id: number }) => s.id)
      const symbolIds = mine === undefined ? leftSymbols : [mine, ...leftSymbols]
      for (const id of new Set(symbolIds)) await rpc(page, "deleteSymbol", { id })
      if (sheepBefore !== undefined) await setCheckboxSetting(page, "electric-sheep", sheepBefore)
    }
    await browser?.close()
  })

  it("a custom symbol's button brings the sheep, its link asks, and a thin one gets its own shrug", async () => {
    await openLastPage()
    const asks = countAsks(page)
    try {
      await bringSheep(page, MINE)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      const hint = CARD_HINT.symbol
      expect((await visibleTexts(page, HINT))[0]).toContain(hint.before + hint.link + hint.after)
      expect(await visibleTexts(page, INTERPRET)).toEqual([hint.link])
      expect(asks.count()).toBe(0)
      await page.$eval(INTERPRET, (link) => (link as HTMLElement).click())
      await waitForText(page, SILENCE_COPY_SYMBOL_THIN)
      expect(asks.count()).toBe(1)
    } finally {
      asks.stop()
    }
    expect(await bodyText(page)).toContain(BUBBLE_CAPTION)
    expect(await sheepCardText(page)).toContain(MINE)
    await forgetChat(page)
    await waitForText(page, SILENCE_COPY_SYMBOL_THIN, { absent: true })
  })

  it("a built-in symbol has the button too: the sheep comes to talk, with no interpretation to offer", async () => {
    const { symbols } = await symbolsPage(1)
    const builtIns = symbols.filter((s) => s.builtIn)
    expect(builtIns.length).toBeGreaterThan(0)
    await openSymbols(1, builtIns[0]!.name)
    for (const symbol of symbols) {
      expect(await symbolCardHas(page, symbol.name, ANY_SHEEP_BUTTON), symbol.name).toBe(true)
    }
    const asks = countAsks(page)
    try {
      const clicked = await page.evaluate(
        (name, label) => {
          const card = [...document.querySelectorAll(".MuiCard-root")].find(
            (candidate) =>
              candidate.querySelector(".MuiCardHeader-content")?.childNodes[0]?.textContent === name
          )
          const button = card?.querySelector<HTMLElement>(`button[aria-label="${label}"]`)
          button?.click()
          return !!button
        },
        builtIns[0]!.name,
        CALL
      )
      expect(clicked).toBe(true)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      await sleep(300)
      expect(new URL(page.url()).searchParams.get("id")).toBe(String(builtIns[0]!.id))
      expect((await visibleTexts(page, HINT))[0]).toContain(CARD_HINT.builtIn)
      expect(await countOf(page, INTERPRET)).toBe(0)
      expect(await countOf(page, `${HINT} ${CHAT}`)).toBe(1)
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
  })

  it("the sheep rests on the second-to-last card of a page, a built-in symbol's too", async () => {
    await openLastPage()
    const { count } = await symbolsPage(1)
    const pages = Math.ceil(count / ITEMS_PER_PAGE)
    const last = (await symbolsPage(pages)).symbols
    expect(last.map((s) => s.id)).toContain(mine)
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    expect(await visibleCount(page, STANDING)).toBe(1)
    const restsOn = (list: ListedSymbol[]) =>
      list.find((s) => s.id === restingCardId(list.map((s) => s.id)))!
    expect(await sheepCardText(page)).toContain(restsOn(last).name)
    await theTip(page)

    // a page of built-ins only: the same sheep; every card has its button, none an interpretation
    let bare: ListedSymbol[] = []
    let bareAt = 0
    for (let n = 1; n <= pages && !bareAt; n++) {
      const { symbols } = await symbolsPage(n)
      if (symbols.every((s) => s.builtIn)) {
        bare = symbols
        bareAt = n
      }
    }
    expect(bareAt, "the demo account has a page of built-in symbols only").toBeGreaterThan(0)
    await openSymbols(bareAt, bare[0]!.name)
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    expect(await visibleCount(page, STANDING)).toBe(1)
    expect(await sheepCardText(page)).toContain(restsOn(bare).name)
    expect(await countOf(page, ANY_SHEEP_BUTTON)).toBe(bare.length)
    expect(await countOf(page, INTERPRET)).toBe(0)
    const first = await theTip(page)
    await hideDevOverlay(page)
    await (await page.$(STANDING))!.click()
    await sleep(300)
    expect(await theTip(page)).not.toBe(first)
  })

  it("a custom symbol on three dreams is read; the tab keeps what was said, the server nothing", async () => {
    const tag = [{ id: mine, name: MINE, code: MINE }]
    for (const n of [1, 2, 3]) {
      const { status, result, error } = await rpc(page, "createDream", {
        // long ago, so they stay off today's dreams page
        dreamAt: "2020-01-01T03:00:00.000Z",
        title: `${run} tagged ${n}`,
        description: RICH,
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
        symbols: tag,
      })
      if (status !== 200) throw new Error(`createDream: ${status} ${error?.name} ${error?.message}`)
      dreamIds.push(result.id)
    }
    await openSymbols(await pageOf(mine), MINE)
    await interpret(page, MINE)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    expect(await bodyText(page)).toContain("[Placeholder interpretation")
    expect(await sheepCardText(page)).toContain(MINE)
    expect(await hasButton(page, MINE, CALL)).toBe(true)
    expect(await countOf(page, INTERPRET)).toBe(0)

    // a reload (the address names the card): the conversation is the tab's, under the sheep on
    // that card, and nobody is asked again
    const asks = countAsks(page)
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await waitForText(page, MINE)
      await page.waitForSelector(THREAD, { timeout: 30_000 })
      await sleep(300)
      expect(await bodyText(page)).toContain("[Placeholder interpretation")
      expect(await sheepCardText(page)).toContain(MINE)
      expect(await countOf(page, INTERPRET)).toBe(0)
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
    // forgotten, nothing is left anywhere: the symbol can only be interpreted again
    await forgetChat(page)
    await openSymbols(await pageOf(mine), MINE)
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    expect(await hasButton(page, MINE, CALL)).toBe(true)
  })

  it("switched off: no buttons, and the same sheep with its tips", async () => {
    await setCheckboxSetting(page, "electric-sheep", false)
    await openSymbols(await pageOf(mine), MINE)
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(300)
    expect(await countOf(page, ANY_SHEEP_BUTTON)).toBe(0)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    expect(await visibleCount(page, STANDING)).toBe(1)
    await theTip(page)
  })
})

// What a fresh sign-up sees: verifying an account switches every built-in symbol on, and there is
// not a single symbol of their own yet (no card on the page can be asked about). dalecooper has no symbols at all, so for this block they
// get every built-in, the way verifyUser does it, and their own choice back afterwards.
describe("on the symbols page without a symbol of one's own", () => {
  let browser: Browser
  let page: Page
  let me: { id: number; email: string; username: string; trackSleepingTime: boolean }
  let advancedCharting: boolean
  let relatedBefore: { id: number }[] | undefined

  async function relate(relatedSymbols: { id: number }[]) {
    const { status } = await rpc(page, "updateUser", {
      id: me.id,
      email: me.email,
      username: me.username,
      trackSleepingTime: me.trackSleepingTime,
      advancedCharting,
      relatedSymbols,
    })
    if (status !== 200) throw new Error(`updateUser: ${status}`)
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page, DALECOOPER)
    const current = await rpc(page, "getCurrentUser", null)
    me = current.result
    advancedCharting = !!current.result.advancedCharting
    const related: { id: number }[] = []
    for (let skip = 0; ; skip += 100) {
      const { result } = await rpc(page, "getSymbolsWithUsage", { skip, take: 100 })
      for (const symbol of result.symbols as ListedSymbol[])
        if (symbol.builtIn) related.push({ id: symbol.id })
      if (!result.hasMore) break
    }
    relatedBefore = related
    const builtIns = await rpc(page, "getSymbols", {
      where: { builtIn: true },
      orderBy: { id: "asc" },
    })
    await relate(builtIns.result.symbols.map((symbol: { id: number }) => ({ id: symbol.id })))
  })
  afterAll(async () => {
    // a failed restore fails the run (dalecooper would keep every built-in); the browser closes
    // either way
    try {
      if (page && relatedBefore) await relate(relatedBefore)
    } finally {
      await page?.setViewport({ width: 1280, height: 900 }).catch(() => undefined)
      await browser?.close()
    }
  })

  it("the sheep rests on a built-in symbol with a tip, as on any other page", async () => {
    const own = await rpc(page, "getSymbolsWithUsage", { skip: 0, take: 1, customOnly: true })
    expect(own.result.count).toBe(0)
    const { result } = await rpc(page, "getSymbolsWithUsage", { skip: 0, take: ITEMS_PER_PAGE })
    // the server no longer counts the user's own symbols for the sheep's sake
    expect(result).not.toHaveProperty("customCount")
    const resting = result.symbols[result.symbols.length - 2]!.name
    await page.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
    await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
    await sleep(500)
    await theTip(page)
    expect(await visibleCount(page, STANDING)).toBe(1)
    expect(await sheepCardText(page)).toContain(resting)
    await page.setViewport({ width: 375, height: 800 })
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await page.waitForSelector(TIP_BUBBLE, { timeout: 30_000 })
      await sleep(500)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toContain(resting)
      expectHangsUnder(hanging!)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })
})

// The dreams page asks getDreams three ways: the day's list and the day jumps' two lookups (the
// nearest dream before the day, and after it)
type DreamsAsk = "list" | "before" | "after"
const NO_DREAMS = '{"json":{"result":{"dreams":[],"nextPage":null,"hasMore":false,"count":0}}}'
const oneDreamOn = (dayIso: string) =>
  JSON.stringify({
    json: {
      result: {
        dreams: [{ id: 1, dreamAt: `${dayIso}T10:00:00.000Z` }],
        nextPage: null,
        hasMore: false,
        count: 1,
      },
    },
    meta: { values: { "result.dreams.0.dreamAt": ["Date"] } },
  })

/**
 * Answers every getDreams request of the page from `answer`, after `delay` ms: the seeded users'
 * journals are not reliably empty, so the answers are, not the database. `asked` collects what
 * was asked; `stop` puts the page back.
 */
async function fakeGetDreams(
  page: Page,
  answer: (ask: DreamsAsk) => { body: string; delay?: number }
) {
  const asked: DreamsAsk[] = []
  const onRequest = (request: HTTPRequest) => {
    if (request.isInterceptResolutionHandled()) return
    if (request.method() !== "POST" || !request.url().endsWith("/api/rpc/getDreams")) {
      void request.continue()
      return
    }
    const params = JSON.parse(request.postData() || "{}").json ?? {}
    const ask: DreamsAsk =
      params.take !== 1 ? "list" : params.orderBy?.dreamAt === "desc" ? "before" : "after"
    asked.push(ask)
    const { body, delay = 0 } = answer(ask)
    setTimeout(
      () => void request.respond({ status: 200, contentType: "application/json", body }),
      delay
    )
  }
  await page.setRequestInterception(true)
  page.on("request", onRequest)
  return {
    asked,
    stop: async () => {
      page.off("request", onRequest)
      await page.setRequestInterception(false)
    },
  }
}

/** Clicks a day of the month the dreams calendar shows: a day switch that keeps the query cache. */
async function clickCalendarDay(page: Page, dayIso: string) {
  await page.evaluate((dayOfMonth) => {
    const day = [...document.querySelectorAll<HTMLElement>("button.MuiPickersDay-root")].find(
      (button) => button.textContent === dayOfMonth
    )
    if (!day) throw new Error(`no day ${dayOfMonth} in the calendar`)
    day.click()
  }, String(Number(dayIso.slice(8))))
  await page.waitForFunction(
    (day) => window.location.search.includes(`date=${day}`),
    { timeout: 30_000 },
    dayIso
  )
}

// The hardcoded sheep on the home page, the blog, FAQ, the privacy policy, the terms, Stats and
// Settings: never clickable, nothing sent anywhere; from md up standing on what is above, below md
// hanging from it.
describe("the sheep says (hardcoded)", () => {
  const SAYS = "[data-sheep-says]"
  // with plenty of dreams in view the Stats sheep has no line of its own and gives a tip of the
  // tour: every tip there is, whatever the settings
  const PLENTY = [
    tipPool({ optedIn: true, advancedCharting: true, trackSleepingTime: true }),
    tipPool({ optedIn: false, advancedCharting: false, trackSleepingTime: false }),
  ]
    .flat()
    .map(tipText)
  const isPlenty = (said: string) => PLENTY.includes(said)
  const BUBBLE = `${SAYS} [data-sheep-bubble="says"]`
  let browser: Browser
  let page: Page

  // the dreams page's welcome, said by the sheep of an empty journal's "no dreams" card
  const welcomes = async () =>
    (await visibleTexts(page, BUBBLE)).filter((said) => said === welcomeText()).length
  const waitForWelcome = () =>
    page.waitForFunction(
      (bubble, welcome) =>
        [...document.querySelectorAll(bubble)].some((said) => {
          const words = said.cloneNode(true) as HTMLElement
          words.querySelectorAll("[data-chat-box]").forEach((box) => box.remove())
          return words.textContent === welcome
        }),
      { timeout: 30_000 },
      BUBBLE,
      welcomeText()
    )

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
  })
  afterAll(async () => {
    await page?.setViewport({ width: 1280, height: 900 }).catch(() => undefined)
    await browser?.close()
  })

  it("FAQ, logged out: under the electric sheep card, plain text, hanging on a phone", async () => {
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await waitForText(page, "What is the electric sheep?")
    // the button it talks about is shown, not only named: its icon sits in the line
    expect(await visibleTexts(page, SAYS)).toEqual([aroundIconText(FAQ_SHEEP)])
    expect(await countOf(page, `${SAYS} ${BUTTON_ICON}`)).toBe(1)
    expect(await countOf(page, `${SAYS} a`)).toBe(0)
    expect(await visibleCount(page, `${SAYS} ${STANDING}`)).toBe(1)
    expect(await hangingSheep(page)).toEqual([])
    await page.setViewport({ width: 375, height: 800 })
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await waitForText(page, "What is the electric sheep?")
      expect(await visibleTexts(page, SAYS)).toEqual([aroundIconText(FAQ_SHEEP)])
      expect(await visibleCount(page, `${SAYS} ${STANDING}`)).toBe(0)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toContain("What is the electric sheep?")
      expectHangsUnder(hanging!)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  it("home, logged out: the site's numbers under the Join us card, no link, no AI", async () => {
    await page.goto(BASE, { waitUntil: "networkidle2" })
    await waitForText(page, "Join us")
    const said = await visibleTexts(page, SAYS)
    expect(said).toHaveLength(1)
    expect(said[0]).toMatch(/^(Last month we've collected \d+ dreams|No dreams last month)/)
    // the footer introduces the sheep, and nothing on this page says it is an AI
    expect(said[0]).toContain(LANDING_SHEEP_SIGNATURE)
    expect(said[0]).not.toMatch(/\bAI\b/)
    expect(await countOf(page, `${SAYS} a`)).toBe(0)
    // it stands on the Join us card, which no longer opens with the numbers
    const above = await page.$eval(SAYS, (says) => says.previousElementSibling?.textContent ?? "")
    expect(above).toContain("Join us")
    expect(above).not.toContain("Last month")
    expect(above).not.toContain("No dreams last month")
    expect(await visibleCount(page, `${SAYS} ${STANDING}`)).toBe(1)
    await page.setViewport({ width: 375, height: 800 })
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await waitForText(page, "Join us")
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toContain("Join us")
      expectHangsUnder(hanging!)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  // A public page's sheep: this text only, no link, no word about AI; from md up standing on the
  // card above it, on a phone hanging from it. Gives the titles of the cards around it.
  async function publicSheep(url: string, waitFor: string, text: string) {
    await page.goto(url, { waitUntil: "networkidle2" })
    await waitForText(page, waitFor)
    expect(await visibleTexts(page, SAYS)).toEqual([text])
    expect(text).not.toMatch(/\bAI\b/)
    expect(await countOf(page, `${SAYS} a`)).toBe(0)
    expect(await visibleCount(page, `${SAYS} ${STANDING}`)).toBe(1)
    const around = await page.$eval(SAYS, (says) => ({
      above: says.previousElementSibling?.querySelector("h2")?.textContent ?? null,
      below: says.nextElementSibling?.querySelector("h2")?.textContent ?? null,
    }))
    await page.setViewport({ width: 375, height: 800 })
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await waitForText(page, waitFor)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toContain(around.above)
      expectHangsUnder(hanging!)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
    return around
  }

  it("blog, logged out: under the Patreon post's card, on whichever page it is", async () => {
    let pageWithIt: number | undefined
    for (let n = 1; n <= 5 && pageWithIt === undefined; n++) {
      await page.goto(`${BASE}/blog?page=${n}`, { waitUntil: "networkidle2" })
      if ((await countOf(page, 'h2 a[href$="support-us-on-patreon"]')) > 0) pageWithIt = n
    }
    expect(pageWithIt).toBeDefined()
    const around = await publicSheep(
      `${BASE}/blog?page=${pageWithIt}`,
      "Support us on Patreon",
      BLOG_PATREON_SHEEP
    )
    expect(around.above).toBe("Support us on Patreon")
    // one sheep on the blog, not one a page
    await page.goto(`${BASE}/blog?page=${pageWithIt === 1 ? 2 : 1}`, { waitUntil: "networkidle2" })
    await page.waitForSelector("h2 a", { timeout: 30_000 })
    expect(await countOf(page, SAYS)).toBe(0)
  })

  it("privacy policy, logged out: between Contact and The Fun Stuff", async () => {
    const around = await publicSheep(`${BASE}/privacy-policy`, "The Fun Stuff", PRIVACY_SHEEP)
    expect(around).toEqual({ above: "Contact", below: "The Fun Stuff" })
  })

  it("terms of service, logged out: under the last card", async () => {
    const around = await publicSheep(`${BASE}/terms-of-service`, "10. Contact", TERMS_SHEEP)
    expect(around).toEqual({ above: "10. Contact", below: null })
  })

  it("Stats: one line about the charts in view, under the symbols row, on a phone too", async () => {
    await login(page)
    await page.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
    await page.waitForSelector(SAYS, { timeout: 30_000 })
    await sleep(500)
    const said = await visibleTexts(page, SAYS)
    expect(said).toHaveLength(1)
    const lines = Object.values(STATS_COPY).flatMap((line) =>
      typeof line === "string" ? [line] : Array.isArray(line) ? line : []
    )
    expect([...lines, ...PLENTY].some((line) => said[0]!.startsWith(line))).toBe(true)
    // the last row of the charts grid, right after the symbols chart and the one beside it
    const place = () =>
      page.evaluate((says) => {
        const item = document.querySelector(says)!.closest(".MuiGrid-item")!
        const symbols = document.querySelector(".chart-card")!
        const beside = symbols.nextElementSibling!
        return {
          afterTheSymbolsRow: beside.nextElementSibling === item,
          last: item.nextElementSibling === null,
          below:
            document.querySelector(says)!.getBoundingClientRect().top >
            Math.max(symbols.getBoundingClientRect().bottom, beside.getBoundingClientRect().bottom),
          besideBottom: beside.getBoundingClientRect().bottom,
        }
      }, SAYS)
    expect(await place()).toMatchObject({ afterTheSymbolsRow: true, last: true, below: true })
    await page.setViewport({ width: 375, height: 800 })
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await sleep(500)
      // the same line, unless the charts have plenty of dreams: then every visit picks one
      const again = await visibleTexts(page, SAYS)
      if (isPlenty(said[0]!)) expect(again.map(isPlenty)).toEqual([true])
      else expect(again).toEqual(said)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.rotate).toBe("180deg")
      // the cards stack on a phone: it hangs from the last one, the chart beside the symbols one
      const { besideBottom } = await place()
      expectNear(hanging!.sheepTop + 0.1654 * hanging!.sheepHeight, besideBottom)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  it("Stats, advanced: while the next charts load, the line stays the one of the charts in view", async () => {
    // a week of 2020 with no dreams in it, then "all" while the next getDreams is held back (a
    // range this page has not asked for yet, so nothing cached answers it): until that answer is
    // in, the charts in view are still the empty week's, and "no dreams yet" would be a lie
    const chartingBefore = await setCheckboxSetting(page, "advanced-charting", true)
    const zeroLines = [STATS_COPY.noneFiltered, STATS_COPY.noneInRange, STATS_COPY.noneAtAll]
    const line = async () => (await visibleTexts(page, SAYS))[0] ?? ""
    const held = (request: HTTPRequest) => {
      if (request.url().endsWith("/api/rpc/getDreams"))
        setTimeout(() => void request.continue().catch(() => undefined), 3000)
      else void request.continue().catch(() => undefined)
    }
    const remembered = [
      STATS_RANGE_STORAGE_KEY,
      STATS_CUSTOM_RANGE_STORAGE_KEY,
      ADVANCED_STATS_FILTERS_STORAGE_KEY,
    ]
    try {
      await page.evaluate(([range, custom, filters]) => {
        sessionStorage.setItem(range!, "custom")
        sessionStorage.setItem(custom!, JSON.stringify({ from: "2020-01-01", to: "2020-01-07" }))
        sessionStorage.removeItem(filters!)
      }, remembered)
      await page.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await waitForText(page, STATS_COPY.noneInRange)
      await hideDevOverlay(page)
      await page.setRequestInterception(true)
      page.on("request", held)
      await page.click('button[value="all"]')
      const seen = new Set<string>()
      for (let sample = 0; sample < 14; sample++) {
        await sleep(150)
        seen.add(await line())
      }
      expect([...seen].filter((said) => !said.startsWith(STATS_COPY.noneInRange))).toEqual([])
      // the answer in, the line follows the charts: the seeded journal has dreams
      await waitForText(page, STATS_COPY.noneInRange, { absent: true })
      const after = await line()
      expect(
        zeroLines.some((zero) => after.startsWith(zero)),
        after
      ).toBe(false)
    } finally {
      page.off("request", held)
      await page.setRequestInterception(false)
      await page.evaluate(
        (keys) => keys.forEach((key) => sessionStorage.removeItem(key)),
        remembered
      )
      await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    }
  })

  it("Stats, plenty: a random line that stays while plenty lasts, a new one after a thin stretch", async () => {
    // the static charts (advanced charting off), whose grid suspends on every range change; "all"
    // and the last year both hold plenty of the seeded dreams, a day holds a handful at most
    const chartingBefore = await setCheckboxSetting(page, "advanced-charting", false)
    const remembered = [STATS_RANGE_STORAGE_KEY, STATS_CUSTOM_RANGE_STORAGE_KEY]
    const day = (date: Date) => date.toISOString().slice(0, 10)
    const lastYear = { from: day(new Date(Date.now() - 365 * 86_400_000)), to: day(new Date()) }
    const said = async () => (await visibleTexts(page, SAYS))[0] ?? ""
    // the line in view once the charts in view have plenty of dreams, or once they do not
    const lineWhen = async (plenty: boolean) => {
      for (let attempt = 0; attempt < 30; attempt++) {
        const line = await said()
        if (line && isPlenty(line) === plenty) return line
        await sleep(500)
      }
      throw new Error(`still ${plenty ? "not " : ""}plenty: ${await said()}`)
    }
    try {
      await page.evaluate(
        ([range, custom, window]) => {
          sessionStorage.setItem(range!, "all")
          sessionStorage.setItem(custom!, window!)
        },
        [...remembered, JSON.stringify(lastYear)]
      )
      await page.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await hideDevOverlay(page)
      const first = await lineWhen(true)
      // another range with plenty in it: the same line, on the same element
      await page.$eval(SAYS, (says) => says.querySelector("p")!.setAttribute("data-first", ""))
      const answered = page.waitForResponse(
        (response) => response.url().endsWith("/api/rpc/getDreams"),
        { timeout: 30_000 }
      )
      await page.click('button[value="custom"]')
      await answered
      expect(await lineWhen(true)).toBe(first)
      expect(await countOf(page, `${SAYS} [data-first]`)).toBe(1)
      // a thin stretch, then plenty again: another line
      await page.click('button[value="day"]')
      await lineWhen(false)
      await page.click('button[value="all"]')
      expect(await lineWhen(true)).not.toBe(first)
    } finally {
      await page.evaluate(
        (keys) => keys.forEach((key) => sessionStorage.removeItem(key)),
        remembered
      )
      await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    }
  })

  it("Stats, plenty: a tip about a blog post links to its card on the blog index", async () => {
    const chartingBefore = await setCheckboxSetting(page, "advanced-charting", false)
    const { result: user } = await rpc(page, "getCurrentUser", null)
    const pool = tipPool({
      optedIn: !!user.electricSheep,
      advancedCharting: false,
      trackSleepingTime: !!user.trackSleepingTime,
    })
    const HOME_SCREEN = "Did you know you can add dreamingsheep to your home screen"
    const wanted = pool.findIndex((tip) => tipText(tip).startsWith(HOME_SCREEN))
    expect(wanted).toBeGreaterThanOrEqual(0)
    const card = "/blog?id=use-case-four-dreaming-offline"
    // a tab of its own (same login), so the pinned Math.random never reaches another test
    const tab = await browser.newPage()
    try {
      await tab.setViewport({ width: 1280, height: 900 })
      await tab.evaluateOnNewDocument((value) => {
        Math.random = () => value
      }, (wanted + 0.5) / pool.length)
      await tab.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
      await tab.evaluate((key) => sessionStorage.setItem(key, "all"), STATS_RANGE_STORAGE_KEY)
      await tab.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
      await tab.waitForSelector(`${SAYS} a[href="${card}"]`, { timeout: 30_000 })
      const said = await visibleTexts(tab, SAYS)
      expect(said).toEqual([tipText(pool[wanted]!)])
      expect(await tab.$eval(`${SAYS} a[href="${card}"]`, (a) => a.textContent?.trim())).toBe(
        "Read more on the blog"
      )
      // following it lands on the blog index, on that post's card, the sheep with it
      await tab.$eval(`${SAYS} a[href="${card}"]`, (a) => (a as HTMLElement).click())
      await tab.waitForSelector("[data-card-expanded]", { timeout: 30_000 })
      expect(new URL(tab.url()).pathname).toBe("/blog")
      expect(
        await tab.$eval("[data-card-expanded]", (expanded) => expanded.getAttribute("data-card-id"))
      ).toBe("use-case-four-dreaming-offline")
      await tab.waitForSelector("[data-sheep-tip]", { timeout: 30_000 })
      expect(
        await tab.$eval("[data-sheep-tip]", (sheep) =>
          sheep.previousElementSibling?.getAttribute("data-card-id")
        )
      ).toBe("use-case-four-dreaming-offline")
      // and there it says the tip that led here (maintainer, 2026-12-11: not a fresh one, which
      // would have nothing to do with the click), its link in plain words: it leads here
      await sleep(500)
      expect(await visibleTexts(tab, SAYS)).toEqual([tipText(pool[wanted]!)])
      expect(await tab.$$eval(`${SAYS} a`, (anchors) => anchors.length)).toBe(0)
      // once: the next click on the sheep is the next tip
      await tab.$eval("[data-sheep-tip] [data-electric-sheep]", (sheep) =>
        (sheep as HTMLElement).click()
      )
      await sleep(500)
      const [next] = await visibleTexts(tab, SAYS)
      expect(next).not.toBe(tipText(pool[wanted]!))
    } finally {
      await tab.close()
      await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    }
  })

  // maintainer, 2026-12-11: "some tips have links to their own page which is weird"
  it("Stats: a tip that names the Stats page says so in plain words there, and links to it elsewhere", async () => {
    const chartingBefore = await setCheckboxSetting(page, "advanced-charting", true)
    const { result: user } = await rpc(page, "getCurrentUser", null)
    const pool = tipPool({
      optedIn: !!user.electricSheep,
      advancedCharting: true,
      trackSleepingTime: !!user.trackSleepingTime,
    })
    const wanted = pool.findIndex((tip) => tipText(tip).startsWith("Did you know View as list"))
    expect(wanted).toBeGreaterThanOrEqual(0)
    const tab = await browser.newPage()
    try {
      await tab.setViewport({ width: 1280, height: 900 })
      await tab.evaluateOnNewDocument((value) => {
        Math.random = () => value
      }, (wanted + 0.5) / pool.length)
      await tab.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
      await tab.evaluate((key) => sessionStorage.setItem(key, "all"), STATS_RANGE_STORAGE_KEY)
      await tab.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
      await tab.waitForFunction(
        (says) =>
          [...document.querySelectorAll(says)].some((line) =>
            line.textContent?.includes("View as list")
          ),
        { timeout: 30_000 },
        SAYS
      )
      expect(await visibleTexts(tab, SAYS)).toEqual([tipText(pool[wanted]!)])
      expect(await tab.$$eval(`${SAYS} a`, (anchors) => anchors.length)).toBe(0)
      // the same tip under a card of another page: there the Stats page is a place to go
      await tab.goto(`${BASE}/terms-of-service?id=your-content`, { waitUntil: "networkidle2" })
      await tab.waitForSelector(`${SAYS} a[href="/stats"]`, { timeout: 30_000 })
      expect(await visibleTexts(tab, SAYS)).toEqual([tipText(pool[wanted]!)])
      expect(await tab.$eval(`${SAYS} a[href="/stats"]`, (a) => a.textContent)).toBe("Stats page")
    } finally {
      await tab.close()
      await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    }
  })

  it("Dreams: an empty journal is welcomed, an empty day of a full journal gets a tip", async () => {
    // an empty day of zhuangzi's journal: the day jumps' lookups find dreams on other days
    await page.goto(`${BASE}/dreams?date=2001-01-01`, { waitUntil: "networkidle2" })
    await waitForText(page, "No dreams on this day yet.")
    await page.waitForSelector('[data-day-jump="next"]:not([disabled])', { timeout: 30_000 })
    await page.waitForSelector(SAYS, { timeout: 30_000 })
    await sleep(500)
    // the empty page's sheep, on the "no dreams" card, with a tip of the tour: no welcome
    const [tip, ...others] = await visibleTexts(page, BUBBLE)
    expect(others).toEqual([])
    expect(isPlenty(tip!), tip).toBe(true)
    expect(await page.$eval(SAYS, (says) => says.previousElementSibling?.textContent ?? null)).toBe(
      "No dreams on this day yet."
    )
    expect(await visibleCount(page, STANDING)).toBe(1)
    // the same day of an empty journal: every getDreams answer says "none"
    const fake = await fakeGetDreams(page, () => ({ body: NO_DREAMS }))
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await waitForWelcome()
      await sleep(500)
      expect(await visibleTexts(page, BUBBLE)).toEqual([welcomeText()])
      const links = WELCOME_SHEEP.flatMap((part) =>
        typeof part !== "string" && "link" in part ? [part] : []
      )
      expect(
        await page.$$eval(`${SAYS} a`, (anchors) =>
          anchors.map((a) => [a.textContent, a.getAttribute("href")])
        )
      ).toEqual(links.map((part) => [part.link, part.href.pathname]))
      // on the "no dreams" card, before the New dream button
      expect(
        await page.evaluate((says) => {
          const text = document.body.innerText
          return (
            document.querySelector(says)!.previousElementSibling?.textContent ===
              "No dreams on this day yet." &&
            text.indexOf("welcome to dreamingsheep") < text.toUpperCase().indexOf("NEW DREAM")
          )
        }, SAYS)
      ).toBe(true)
      expect(await visibleCount(page, STANDING)).toBe(1)
      // a phone: it hangs from that card
      await page.setViewport({ width: 375, height: 800 })
      await page.reload({ waitUntil: "networkidle2" })
      await waitForWelcome()
      await sleep(500)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toBe("No dreams on this day yet.")
      expectHangsUnder(hanging!)
      // the welcome is the first thing it says: a click on the sheep moves on to the tour's tips
      await page.evaluate((says) => {
        const sheep = [
          ...document.querySelectorAll<HTMLElement>(`${says} [data-electric-sheep]`),
        ].find((image) => image.getBoundingClientRect().width > 0)
        sheep!.click()
      }, SAYS)
      await sleep(300)
      const [next, ...rest] = await visibleTexts(page, BUBBLE)
      expect(rest).toEqual([])
      expect(isPlenty(next!), next).toBe(true)
    } finally {
      await fake.stop()
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  it("Dreams: answers kept from an earlier visit of a day do not bring the welcome", async () => {
    // an empty journal looked at on two days, then its first dream lands on the second: back on
    // the first day, the "none after this day" kept from before is older than that dream
    const [first, second] = ["2001-01-01", "2001-01-05"]
    let dreamOn: string | null = null
    const fake = await fakeGetDreams(page, (ask) =>
      ask === "after" && dreamOn ? { body: oneDreamOn(dreamOn), delay: 1500 } : { body: NO_DREAMS }
    )
    try {
      await page.goto(`${BASE}/dreams?date=${first}`, { waitUntil: "networkidle2" })
      await waitForWelcome()
      await clickCalendarDay(page, second)
      await sleep(1000)
      expect(await welcomes()).toBe(1)
      dreamOn = second
      fake.asked.length = 0
      await clickCalendarDay(page, first)
      // the day's list has answered "none" again, the lookup's fresh answer is still on its way:
      // no welcome, and no tip either that a welcome could still replace
      await sleep(700)
      expect(fake.asked).toEqual(expect.arrayContaining(["list", "after"]))
      expect(await welcomes()).toBe(0)
      expect(await countOf(page, SAYS)).toBe(0)
      // it arrives (the next-day tab comes alive): a dream on the 5th, so this is an empty day of
      // a journal with dreams, and its sheep gives a tip
      await page.waitForSelector('[data-day-jump="next"]:not([disabled])', { timeout: 30_000 })
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await sleep(300)
      expect(await welcomes()).toBe(0)
      const [tip, ...others] = await visibleTexts(page, BUBBLE)
      expect(others).toEqual([])
      expect(isPlenty(tip!), tip).toBe(true)
    } finally {
      await fake.stop()
    }
  })

  it("Dreams: the welcome stays while its answers are asked again", async () => {
    let delay = 0
    const fake = await fakeGetDreams(page, () => ({ body: NO_DREAMS, delay }))
    try {
      await page.goto(`${BASE}/dreams?date=2001-01-01`, { waitUntil: "networkidle2" })
      await waitForWelcome()
      await sleep(500)
      // coming back to the tab asks all three again; with nothing new they say the same
      delay = 1000
      fake.asked.length = 0
      await page.evaluate(() => window.dispatchEvent(new Event("focus")))
      await sleep(400)
      expect(fake.asked).toEqual(expect.arrayContaining(["list", "before", "after"]))
      expect(await welcomes()).toBe(1)
      await sleep(1200)
      expect(await welcomes()).toBe(1)
    } finally {
      await fake.stop()
    }
  })

  it("Settings: a preview under the electric sheep card, there while it is edited too", async () => {
    await page.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
    await page.waitForSelector(SAYS, { timeout: 30_000 })
    await sleep(500)
    const said = await visibleTexts(page, SAYS)
    expect(said).toHaveLength(1)
    expect([aroundIconText(SETTINGS_SHEEP.on), aroundIconText(SETTINGS_SHEEP.off)]).toContain(
      said[0]
    )
    expect(await countOf(page, `${SAYS} ${BUTTON_ICON}`)).toBe(1)
    // right after the card
    expect(
      await page.evaluate(
        (selector) => document.querySelector(selector)?.previousElementSibling?.id,
        SAYS
      )
    ).toBe("electric-sheep")
    // the consent's own label: what is never sent in bold, the Privacy Policy a link
    expect(await page.$eval("#electric-sheep label strong", (b) => b.textContent)).toBe(
      SETTINGS_LABEL.never
    )
    expect(await countOf(page, '#electric-sheep label a[href="/privacy-policy"]')).toBe(1)
    await page.$eval('#electric-sheep button[aria-label="edit electric sheep"]', (button) =>
      (button as HTMLElement).click()
    )
    await sleep(500)
    // the sheep stays where it is: it gives the tour from here, edited card or not
    expect(await visibleTexts(page, SAYS)).toEqual(said)
    await page.$eval('button[type="reset"][form="electric-sheep"]', (button) =>
      (button as HTMLElement).click()
    )
    await sleep(500)
    expect(await visibleTexts(page, SAYS)).toEqual(said)
    await page.setViewport({ width: 375, height: 800 })
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await sleep(500)
      expect(await visibleTexts(page, SAYS)).toEqual(said)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expectHangsUnder(hanging!)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })
})
