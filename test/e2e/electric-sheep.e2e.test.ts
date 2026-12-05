import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import { bodyText, launchBrowser, login, newPage, rpc, setCheckboxSetting } from "./helpers"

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
})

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

  it("reads a dream and saves it", async () => {
    const { status, result } = await rpc(zhuangzi, "interpretDream", { id: rich })
    expect(status).toBe(200)
    expect(result.ok).toBe(true)
    expect(result.interpretation.v).toBe(1)
    expect(result.interpretation.messages[0].role).toBe("sheep")
    expect(result.interpretation.model, "restart the dev server with ELECTRIC_SHEEP_STUB=1").toBe(
      "placeholder"
    )
  })

  it("asking again returns the saved reading", async () => {
    const first = await rpc(zhuangzi, "interpretDream", { id: rich })
    const second = await rpc(zhuangzi, "interpretDream", { id: rich })
    expect(first.result.interpretation.messages[0].at).toBe(
      second.result.interpretation.messages[0].at
    )
  })

  it("the reading travels with the list", async () => {
    const reading = await rpc(zhuangzi, "interpretDream", { id: rich })
    const list = await rpc(zhuangzi, "getDreams", { where: { id: rich } })
    expect(list.result.dreams[0].interpretation.messages[0].text).toBe(
      reading.result.interpretation.messages[0].text
    )
  })

  it("a thin dream is not read and nothing is saved", async () => {
    const { result } = await rpc(zhuangzi, "interpretDream", { id: thin })
    expect(result).toEqual({ ok: false, reason: "thin" })
    const list = await rpc(zhuangzi, "getDreams", { where: { id: thin } })
    expect(list.result.dreams[0].interpretation).toBeNull()
  })

  it("a dream that had to be cut says so", async () => {
    const description = "a corridor of doors, each one ajar. ".repeat(240).slice(0, 8100)
    const long = await createDream("long", description)
    const cut = await rpc(zhuangzi, "interpretDream", { id: long })
    expect(cut.result.interpretation.partial).toEqual({ cutText: true })
    const whole = await rpc(zhuangzi, "interpretDream", { id: rich })
    expect(whole.result.interpretation).not.toHaveProperty("partial")
  })

  it("forgets", async () => {
    const { result } = await rpc(zhuangzi, "forgetDreamInterpretation", { id: rich })
    expect(result).toEqual({ forgotten: true })
    const list = await rpc(zhuangzi, "getDreams", { where: { id: rich } })
    expect(list.result.dreams[0].interpretation).toBeNull()
  })

  it("another user's dream is a 404, both endpoints", async () => {
    for (const name of ["interpretDream", "forgetDreamInterpretation"]) {
      const { status, error } = await rpc(dalecooper!, name, { id: rich })
      expect(status, name).toBe(404)
      expect(error?.name, name).toBe("NotFoundError")
    }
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
  })

  it("a symbol's reading stays out of the dream list", async () => {
    const list = await rpc(zhuangzi, "getDreams", { where: { id: tagged[0] } })
    expect(list.result.dreams[0].symbols[0].interpretation).toBeNull()
    const usage = await rpc(zhuangzi, "getSymbolsWithUsage", { customOnly: true })
    const symbol = usage.result.symbols.find((s: { id: number }) => s.id === mine)
    expect(symbol.interpretation.messages[0].role).toBe("sheep")
  })

  it("a symbol's reading stays out of the symbol picker lists", async () => {
    for (const name of ["getSymbols", "getAutocompleteSymbols"]) {
      const { result } = await rpc(zhuangzi, name, { where: { id: mine } })
      expect(result.symbols[0].interpretation, name).toBeNull()
    }
  })

  it("another user's symbol and a built-in are 404", async () => {
    const foreign = await rpc(dalecooper!, "interpretSymbol", { id: mine })
    expect(foreign.status).toBe(404)
    const builtIns = await rpc(zhuangzi, "getSymbols", { where: { builtIn: true }, take: 1 })
    const builtIn = builtIns.result.symbols[0].id
    const read = await rpc(zhuangzi, "interpretSymbol", { id: builtIn })
    expect(read.status).toBe(404)
    const forget = await rpc(zhuangzi, "forgetSymbolInterpretation", { id: builtIn })
    expect(forget.status).toBe(404)
  })

  it("switched off: 403, and forgetting still works", async () => {
    await setCheckboxSetting(zhuangzi, "electric-sheep", false)
    for (const [name, id] of [
      ["interpretDream", rich],
      ["interpretSymbol", mine],
    ] as const) {
      const { status, error } = await rpc(zhuangzi, name, { id })
      expect(status, name).toBe(403)
      expect(error?.name, name).toBe("AuthorizationError")
    }
    const { result } = await rpc(zhuangzi, "forgetSymbolInterpretation", { id: mine })
    expect(result).toEqual({ forgotten: true })
  })
})
