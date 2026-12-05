import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, HTTPRequest, Page } from "puppeteer"
import {
  BASE,
  bodyText,
  clickButtonWithText,
  confirmDeletionDialog,
  launchBrowser,
  login,
  newPage,
  rpc,
  setCheckboxSetting,
  sleep,
  waitForText,
} from "./helpers"
import { BUBBLE_CAPTION, BUTTON_LABELS, partialNote, SILENCE_COPY } from "src/electricSheep/copy"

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

const CUT_NOTE = partialNote("dream", { cutText: true })!
const ASK = BUTTON_LABELS.ask
const SHOW = BUTTON_LABELS.show
const HIDE = BUTTON_LABELS.hide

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

async function waitForButton(page: Page, cardText: string, ariaLabel: string) {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (await hasButton(page, cardText, ariaLabel)) return
    await sleep(500)
  }
  throw new Error(`Timed out waiting for "${ariaLabel}" in the card containing "${cardText}"`)
}

/** The text of the card the electric sheep stands on, or null when there is no sheep. */
function sheepCardText(page: Page): Promise<string | null> {
  return page.evaluate(
    () => document.querySelector("[data-electric-sheep]")?.closest(".relative")?.textContent ?? null
  )
}

function countOf(page: Page, selector: string): Promise<number> {
  return page.evaluate((selector) => document.querySelectorAll(selector).length, selector)
}

describe("on the dreams page (placeholder mode)", () => {
  const run = `${FIXTURE_PREFIX}${Date.now()}`
  const FIRST = `${run} first`
  const SECOND = `${run} second`
  const LAST = `${run} last`
  let browser: Browser
  let page: Page
  let sheepBefore: boolean | undefined
  const dreamIds: number[] = []

  async function createDream(title: string, description: string) {
    const { status, result, error } = await rpc(page, "createDream", {
      dreamAt: new Date().toISOString(),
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
    await page.goto(`${BASE}/dreams`, { waitUntil: "networkidle2" })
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
    // the dreams page lists a day by id, so creation order is the order on the page
    await createDream(FIRST, "a corridor of doors, each one ajar. ".repeat(240).slice(0, 8100))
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

  it("the sheep rests on the second-to-last card", async () => {
    await openDreams()
    expect(await countOf(page, "[data-electric-sheep]")).toBe(1)
    expect(await sheepCardText(page)).toContain(SECOND)
  })

  it("asks, and the bubble appears, with a note when the dream was cut", async () => {
    await clickInCard(page, FIRST, ASK)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    const text = await bodyText(page)
    expect(text).toContain("[placeholder reading")
    expect(text).toContain(CUT_NOTE)
    expect(await sheepCardText(page)).toContain(FIRST)
  })

  it("a dream that fit has no note", async () => {
    await clickInCard(page, SECOND, ASK)
    await waitForButton(page, SECOND, HIDE)
    await clickInCard(page, FIRST, HIDE)
    await sleep(300)
    const text = await bodyText(page)
    expect(text).toContain(BUBBLE_CAPTION)
    expect(text).not.toContain(CUT_NOTE)
  })

  it("reload: collapsed, and the button remembers", async () => {
    await reload()
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    expect(await hasButton(page, FIRST, SHOW)).toBe(true)
    expect(await hasButton(page, FIRST, ASK)).toBe(false)
  })

  it("shows and hides", async () => {
    await clickInCard(page, FIRST, SHOW)
    await waitForText(page, BUBBLE_CAPTION)
    await clickInCard(page, FIRST, HIDE)
    await waitForText(page, BUBBLE_CAPTION, { absent: true })
  })

  it("a thin dream gets a shrug and nothing is saved", async () => {
    await clickInCard(page, LAST, ASK)
    await waitForText(page, SILENCE_COPY.thin)
    await clickInCard(page, LAST, ASK)
    await waitForText(page, SILENCE_COPY.thin, { absent: true })
    await reload()
    expect(await hasButton(page, LAST, ASK)).toBe(true)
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
      await clickInCard(page, LAST, ASK)
      await waitForText(page, SILENCE_COPY.unavailable)
      const text = await bodyText(page)
      for (const title of [FIRST, SECOND, LAST]) expect(text).toContain(title)
    } finally {
      page.off("request", refuse)
      await page.setRequestInterception(false)
    }
  })

  it("on a phone the reading opens in a dialog", async () => {
    await page.setViewport({ width: 375, height: 800 })
    try {
      await reload()
      await clickInCard(page, FIRST, SHOW)
      await page.waitForSelector(".MuiDialog-root", { timeout: 10_000 })
      const dialog = await page.evaluate(() => {
        const root = document.querySelector(".MuiDialog-root")
        return { text: root?.textContent ?? "", images: root?.querySelectorAll("img").length ?? 0 }
      })
      expect(dialog.text).toContain(BUBBLE_CAPTION)
      expect(dialog.images).toBeGreaterThan(0)
      const visibleSheep = await page.evaluate(
        () =>
          [...document.querySelectorAll("[data-electric-sheep]")].filter(
            (sheep) => sheep.getBoundingClientRect().width > 0
          ).length
      )
      expect(visibleSheep).toBe(0)
      await clickButtonWithText(page, "Close")
      await sleep(500)
      expect(await countOf(page, ".MuiDialog-root")).toBe(0)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  it("offline: nothing at all", async () => {
    await reload()
    await clickInCard(page, FIRST, SHOW)
    await waitForText(page, BUBBLE_CAPTION)
    await page.setOfflineMode(true)
    try {
      await waitForText(page, BUBBLE_CAPTION, { absent: true })
      expect(await countOf(page, 'button[aria-label*="electric sheep"]')).toBe(0)
      expect(await countOf(page, "[data-electric-sheep]")).toBe(0)
      expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    } finally {
      await page.setOfflineMode(false)
    }
    await waitForButton(page, FIRST, SHOW)
  })

  it("forget asks first, then the button asks again", async () => {
    await clickInCard(page, FIRST, SHOW)
    await waitForText(page, BUBBLE_CAPTION)
    // the forget control sits in the reading's own card, not the dream's: clicked at page level,
    // with only this one reading open (an in-page click, like the helpers: the dev server's error
    // overlay would catch a mouse click)
    const forget = `button[aria-label="${BUTTON_LABELS.forget}"]`
    expect(await countOf(page, forget)).toBe(1)
    await page.$eval(forget, (button) => (button as HTMLElement).click())
    await confirmDeletionDialog(page)
    await waitForText(page, BUBBLE_CAPTION, { absent: true })
    await waitForButton(page, FIRST, ASK)
  })

  it("switched off: nothing at all", async () => {
    await setCheckboxSetting(page, "electric-sheep", false)
    await openDreams()
    expect(await countOf(page, 'button[aria-label*="electric sheep"]')).toBe(0)
    expect(await countOf(page, "[data-electric-sheep]")).toBe(0)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
  })
})
