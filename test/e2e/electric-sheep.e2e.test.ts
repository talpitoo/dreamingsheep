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
  FAQ_SHEEP,
  FORGET_DIALOG,
  LANDING_SHEEP_SIGNATURE,
  partialNote,
  PRIVACY_SHEEP,
  SETTINGS_LABEL,
  SETTINGS_SHEEP,
  SILENCE_COPY,
  SILENCE_COPY_SYMBOL_THIN,
  STATS_COPY,
  TEASER_COPY,
  TERMS_SHEEP,
  WELCOME_SHEEP,
  welcomeText,
} from "src/electricSheep/copy"
import { interpretationText } from "src/electricSheep/interpretation"
import { onLoad } from "src/electricSheep/sheepPlacement"
import { OFFLINE_TIP, lineText, plentyLines } from "src/electricSheep/statsLines"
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
    expect(sent[0]).toMatchObject({ electricSheep: true })
    expect(await setCheckboxSetting(page, "electric-sheep")).toBe(true)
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
    // asked here too (the stub answers at once), so there is something to forget even when this
    // test runs on its own
    await rpc(zhuangzi, "interpretDream", { id: rich })
    const before = await rpc(zhuangzi, "getDreams", { where: { id: rich } })
    expect(before.result.dreams[0].interpretation).not.toBeNull()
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
          return {
            above: above?.textContent ?? "",
            aboveBottom: box(above).bottom,
            aboveLeft: box(above).left,
            aboveWidth: box(above).width,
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

/** Turned upside down, its base on the bottom edge of what is above, at its left, a quarter of its
 * width; the bubble below it 16px in on both sides, the caret just under the drawing. */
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

const TEASER = '[data-sheep-bubble="teaser"]'
// the card button's own outlined speech bubble, drawn inline in a line that points at the button
const BUTTON_ICON = 'svg[data-testid="TextsmsOutlinedIcon"]'

/** The text of each element matching the selector that takes up room on the page. */
function visibleTexts(page: Page, selector: string): Promise<string[]> {
  return page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)]
        .filter((element) => element.getBoundingClientRect().width > 0)
        .map((element) => element.textContent ?? ""),
    selector
  )
}

/** Counts the interpret requests the page sends from now on. */
function countAsks(page: Page): { count: () => number; stop: () => void } {
  let asks = 0
  const listener = (request: HTTPRequest) => {
    if (request.method() === "POST" && /\/api\/rpc\/interpret(Dream|Symbol)$/.test(request.url()))
      asks++
  }
  page.on("request", listener)
  return { count: () => asks, stop: () => page.off("request", listener) }
}

// While the sheep thinks, its card's bubble is open already, with the page loader in it
const WAITING = '[data-sheep-bubble="waiting"]'

/** Holds the page's interpret requests back for `ms` (the placeholder answers at once); returns the undo. */
async function holdAsks(page: Page, ms: number): Promise<() => Promise<void>> {
  const onRequest = (request: HTTPRequest) => {
    if (request.isInterceptResolutionHandled()) return
    if (request.method() === "POST" && /\/api\/rpc\/interpret(Dream|Symbol)$/.test(request.url()))
      setTimeout(() => void request.continue().catch(() => undefined), ms)
    else void request.continue()
  }
  await page.setRequestInterception(true)
  page.on("request", onRequest)
  return async () => {
    page.off("request", onRequest)
    await page.setRequestInterception(false)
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

  it("nothing read yet: the teaser opens on the second-to-last card", async () => {
    await openDreams()
    expect(await countOf(page, STANDING)).toBe(1)
    expect(await sheepCardText(page)).toContain(SECOND)
    expect(await visibleTexts(page, TEASER)).toEqual([
      expect.stringContaining(TEASER_COPY.dream.before),
    ])
    // the card's button still asks; the teaser points at it
    expect(await hasButton(page, SECOND, ASK)).toBe(true)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
  })

  it("the sheep folds and unfolds the teaser, and asks nothing", async () => {
    await hideDevOverlay(page)
    const asks = countAsks(page)
    try {
      const sheep = await page.$(STANDING)
      await sheep!.click()
      await waitForText(page, TEASER_COPY.dream.before, { absent: true })
      await sheep!.click()
      await waitForText(page, TEASER_COPY.dream.before)
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
  })

  it("offline the teaser goes too, and the connection does not bring it back", async () => {
    // unfolded by the test above
    expect(await visibleTexts(page, TEASER)).toHaveLength(1)
    await page.setOfflineMode(true)
    try {
      await waitForText(page, TEASER_COPY.dream.before, { absent: true })
      expect(await countOf(page, TEASER)).toBe(0)
      expect(await countOf(page, "[data-electric-sheep]")).toBe(0)
    } finally {
      await page.setOfflineMode(false)
    }
    // back online the sheep returns to its card, the teaser does not: a reconnect is not a load
    await page.waitForSelector(STANDING, { timeout: 30_000 })
    await sleep(1000)
    expect(await countOf(page, TEASER)).toBe(0)
    // a fresh load brings it back, as the tests below expect
    await reload()
    await waitForText(page, TEASER_COPY.dream.before)
  })

  it("search: nothing opens on its own, and the sheep's click folds the teaser out and back", async () => {
    // the three fixture dreams, none of them read yet: the sheep rests with nothing of its card's
    // own to show (it used to be a dead sheep there, on every page of the results)
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(STANDING, { timeout: 30_000 })
    await sleep(500)
    expect(await visibleCount(page, STANDING)).toBe(1)
    expect(await countOf(page, "[data-sheep-bubble]")).toBe(0)
    await hideDevOverlay(page)
    const asks = countAsks(page)
    try {
      const sheep = await page.$(STANDING)
      await sheep!.click()
      await waitForText(page, TEASER_COPY.dream.before)
      expect(await visibleTexts(page, TEASER)).toHaveLength(1)
      // still on the same card, the teaser right under it
      expect(await visibleCount(page, STANDING)).toBe(1)
      expect(
        await page.evaluate(
          (standing, teaser) =>
            document.querySelector(standing)!.closest(".MuiGrid-item") ===
            document.querySelector(teaser)!.closest(".MuiGrid-item"),
          STANDING,
          TEASER
        )
      ).toBe(true)
      await sheep!.click()
      await waitForText(page, TEASER_COPY.dream.before, { absent: true })
      expect(asks.count()).toBe(0)
    } finally {
      asks.stop()
    }
    // back to the day, freshly loaded: its teaser is there for the tests below
    await openDreams()
    await waitForText(page, TEASER_COPY.dream.before)
  })

  it("asks, and the bubble appears, with a note when the dream was cut", async () => {
    await clickInCard(page, FIRST, ASK)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    const text = await bodyText(page)
    expect(text).toContain("[placeholder interpretation")
    expect(text).toContain(CUT_NOTE)
    expect(await sheepCardText(page)).toContain(FIRST)
    // another card opened: the teaser is gone, and the list's refetch (the answer was saved)
    // did not bring it back
    expect(await countOf(page, TEASER)).toBe(0)
  })

  it("one bubble at a time: a dream that fit opens with no note and folds the first", async () => {
    const bubbles = async () => (await bodyText(page)).split(BUBBLE_CAPTION).length - 1
    await clickInCard(page, SECOND, ASK)
    await waitForButton(page, SECOND, HIDE)
    // FIRST's bubble, the one with the note, folded on its own
    await waitForButton(page, FIRST, SHOW)
    await sleep(300)
    expect(await bubbles()).toBe(1)
    expect(await bodyText(page)).not.toContain(CUT_NOTE)
    // and back: showing FIRST again folds SECOND
    await clickInCard(page, FIRST, SHOW)
    await waitForButton(page, SECOND, SHOW)
    await sleep(300)
    expect(await bubbles()).toBe(1)
    expect(await bodyText(page)).toContain(CUT_NOTE)
  })

  it("reload: the bottom-most interpretation opens, the sheep on it", async () => {
    await reload()
    // FIRST was opened last, but SECOND is lower on the page
    await waitForButton(page, SECOND, HIDE)
    expect(await hasButton(page, FIRST, SHOW)).toBe(true)
    expect(await hasButton(page, FIRST, ASK)).toBe(false)
    expect((await bodyText(page)).split(BUBBLE_CAPTION).length - 1).toBe(1)
    expect(await sheepCardText(page)).toContain(SECOND)
    expect(await countOf(page, TEASER)).toBe(0)
  })

  it("shows and hides", async () => {
    await clickInCard(page, FIRST, SHOW)
    await waitForText(page, BUBBLE_CAPTION)
    await clickInCard(page, FIRST, HIDE)
    await waitForText(page, BUBBLE_CAPTION, { absent: true })
  })

  it("clicking the sheep shows and hides its card's interpretation", async () => {
    // it follows the reading opened last: FIRST's, collapsed again above
    expect(await sheepCardText(page)).toContain(FIRST)
    await hideDevOverlay(page)
    const sheep = await page.$(STANDING)
    // a real mouse click on the drawing's middle, scrolled into view first: it has to win the
    // hit test (turned by `rotate`, older Chromium skipped it without a layer of its own)
    await sheep!.click()
    await waitForButton(page, FIRST, HIDE)
    expect(await bodyText(page)).toContain(BUBBLE_CAPTION)
    // the image's box reaches below the card, over the gap and the bubble's top edge; the drawing
    // does not: a click in the gap under the card leaves the bubble alone
    const gap = await page.evaluate((selector) => {
      const card = document
        .querySelector(selector)!
        .parentElement!.querySelector(".MuiCard-root")!
        .getBoundingClientRect()
      return { x: card.left - 10, y: card.bottom + 6 }
    }, STANDING)
    await page.mouse.click(gap.x, gap.y)
    await sleep(300)
    expect(await hasButton(page, FIRST, HIDE)).toBe(true)
    await sheep!.click()
    await waitForButton(page, FIRST, SHOW)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
  })

  it("a thin dream gets a shrug and nothing is saved", async () => {
    await clickInCard(page, LAST, ASK)
    await waitForText(page, SILENCE_COPY.thin)
    await clickInCard(page, LAST, ASK)
    await waitForText(page, SILENCE_COPY.thin, { absent: true })
    await reload()
    expect(await hasButton(page, LAST, ASK)).toBe(true)
  })

  it("the sheep never asks: with nothing of its card's to show, its click brings the teaser", async () => {
    await clickInCard(page, LAST, ASK)
    await waitForText(page, SILENCE_COPY.thin)
    expect(await sheepCardText(page)).toContain(LAST)
    await hideDevOverlay(page)
    const sheep = await page.$(STANDING)
    // the shrug is something to hide
    await sheep!.click()
    await waitForText(page, SILENCE_COPY.thin, { absent: true })
    const asks = countAsks(page)
    try {
      await sheep!.click()
      await waitForText(page, TEASER_COPY.dream.before)
      expect(asks.count()).toBe(0)
      expect(await bodyText(page)).not.toContain(SILENCE_COPY.thin)
      expect(await hasButton(page, LAST, ASK)).toBe(true)
      expect(await sheepCardText(page)).toContain(LAST)
      // and folds it again
      await sheep!.click()
      await waitForText(page, TEASER_COPY.dream.before, { absent: true })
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
      await clickInCard(page, LAST, ASK)
      await waitForText(page, SILENCE_COPY.unavailable)
      const text = await bodyText(page)
      for (const title of [FIRST, SECOND, LAST]) expect(text).toContain(title)
    } finally {
      page.off("request", refuse)
      await page.setRequestInterception(false)
    }
  })

  it("on a phone the sheep hangs from the card over its bubble, and a load opens the same", async () => {
    await page.setViewport({ width: 375, height: 800 })
    try {
      await reload()
      // the bottom-most saved interpretation opened on load, as on desktop, and no dialog
      await waitForButton(page, SECOND, HIDE)
      await sleep(300)
      expect(await countOf(page, ".MuiDialog-root")).toBe(0)
      expect(await visibleCount(page, STANDING)).toBe(0)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toContain(SECOND)
      expectHangsUnder(hanging!)
      // its click hides the bubble, and the sheep goes with it; it never asks
      await hideDevOverlay(page)
      const asks = countAsks(page)
      try {
        await (await page.$(HANGING))!.click()
        await waitForButton(page, SECOND, SHOW)
        await sleep(300)
        expect(await hangingSheep(page)).toEqual([])
        expect(asks.count()).toBe(0)
      } finally {
        asks.stop()
      }
      // another card's bubble brings it back, under that card
      await clickInCard(page, FIRST, SHOW)
      await waitForText(page, BUBBLE_CAPTION)
      await sleep(300)
      const [moved, ...others] = await hangingSheep(page)
      expect(others).toEqual([])
      expect(moved!.above).toContain(FIRST)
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

  it("a forget confirmation cut short by going offline does not come back with the bubble", async () => {
    const forget = `button[aria-label="${BUTTON_LABELS.forget}"]`
    await reload()
    await clickInCard(page, FIRST, SHOW)
    await waitForText(page, BUBBLE_CAPTION)
    await page.$eval(forget, (button) => (button as HTMLElement).click())
    await waitForText(page, FORGET_DIALOG.title)
    await page.setOfflineMode(true)
    try {
      await waitForText(page, FORGET_DIALOG.title, { absent: true })
    } finally {
      await page.setOfflineMode(false)
    }
    await waitForButton(page, FIRST, SHOW)
    await clickInCard(page, FIRST, SHOW)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(500)
    expect(await bodyText(page)).not.toContain(FORGET_DIALOG.title)
    // nothing was forgotten, and the next test finds the bubble closed
    await clickInCard(page, FIRST, HIDE)
    await waitForText(page, BUBBLE_CAPTION, { absent: true })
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

  it("asking on the teaser's card replaces the teaser with the interpretation", async () => {
    // nothing read again: the next load opens the teaser on SECOND
    for (const id of dreamIds) await rpc(page, "forgetDreamInterpretation", { id })
    await reload()
    await waitForText(page, TEASER_COPY.dream.before)
    expect(await sheepCardText(page)).toContain(SECOND)
    await clickInCard(page, SECOND, ASK)
    await waitForButton(page, SECOND, HIDE)
    await waitForText(page, BUBBLE_CAPTION)
    expect(await countOf(page, TEASER)).toBe(0)
    expect(await sheepCardText(page)).toContain(SECOND)
  })

  it("while the sheep thinks its bubble is already open, the page loader in it", async () => {
    // SECOND's interpretation is open, FIRST has none; FIRST's answer is held back
    const release = await holdAsks(page, 2500)
    try {
      await clickInCard(page, FIRST, ASK)
      // long before the answer
      await page.waitForSelector(WAITING, { timeout: 2000 })
      await sleep(300)
      expect(await countOf(page, `${WAITING} .loading-spiral`)).toBe(1)
      // with the click the sheep is over there, SECOND's bubble has folded, the button waits
      expect(await sheepCardText(page)).toContain(FIRST)
      expect(await hasButton(page, SECOND, SHOW)).toBe(true)
      expect(await hasButton(page, FIRST, BUTTON_LABELS.asking)).toBe(true)
      expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
      // nothing to show or hide yet: the sheep is not clickable while it thinks
      expect(
        await page.$eval(STANDING, (sheep) => window.getComputedStyle(sheep).pointerEvents)
      ).toBe("none")
      // the answer takes the loader's place, in the same bubble
      await waitForText(page, BUBBLE_CAPTION)
      await sleep(300)
      expect(await countOf(page, WAITING)).toBe(0)
      expect(await hasButton(page, FIRST, HIDE)).toBe(true)
      expect(await sheepCardText(page)).toContain(FIRST)
      expect(await bodyText(page)).toContain(CUT_NOTE)
    } finally {
      await release()
    }
  })

  it("on a phone the sheep hangs over the waiting bubble, and a shrug takes the loader's place", async () => {
    await page.setViewport({ width: 375, height: 800 })
    const release = await holdAsks(page, 2000)
    try {
      await reload()
      await clickInCard(page, LAST, ASK)
      await page.waitForSelector(WAITING, { timeout: 2000 })
      await sleep(300)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toContain(LAST)
      expectHangsUnder(hanging!)
      // LAST is too thin to read
      await waitForText(page, SILENCE_COPY.thin)
      expect(await countOf(page, WAITING)).toBe(0)
      await clickInCard(page, LAST, ASK)
      await waitForText(page, SILENCE_COPY.thin, { absent: true })
    } finally {
      await release()
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  it("switched off: no buttons, and the teaser invites to Settings", async () => {
    await setCheckboxSetting(page, "electric-sheep", false)
    await openDreams()
    expect(await countOf(page, 'button[aria-label*="electric sheep"]')).toBe(0)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    // SECOND's saved interpretation stays hidden: the sheep stands where it rests, inviting
    expect(await countOf(page, STANDING)).toBe(1)
    expect(await sheepCardText(page)).toContain(SECOND)
    expect(await visibleTexts(page, TEASER)).toEqual([
      expect.stringContaining(TEASER_COPY.optIn.before),
    ])
    expect(await countOf(page, `${TEASER} a[href="/settings"]`)).toBe(1)
    expect(await countOf(page, `${TEASER} a[href="/privacy-policy"]`)).toBe(1)
    // a phone gets the same invitation, the sheep hanging over it
    await page.setViewport({ width: 375, height: 800 })
    try {
      await openDreams()
      expect(await visibleTexts(page, TEASER)).toEqual([
        expect.stringContaining(TEASER_COPY.optIn.before),
      ])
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

  it("a custom symbol can be asked, and a thin one gets its own shrug", async () => {
    await openLastPage()
    await clickInCard(page, MINE, ASK)
    await waitForText(page, SILENCE_COPY_SYMBOL_THIN)
    expect(await bodyText(page)).toContain(BUBBLE_CAPTION)
    // the sheep follows the reading that was opened last
    expect(await sheepCardText(page)).toContain(MINE)
  })

  it("built-in symbols have no button", async () => {
    const { symbols } = await symbolsPage(1)
    const builtIns = symbols.filter((s) => s.builtIn)
    expect(builtIns.length).toBeGreaterThan(0)
    await openSymbols(1, builtIns[0]!.name)
    for (const symbol of builtIns) {
      expect(await symbolCardHas(page, symbol.name, ANY_SHEEP_BUTTON), symbol.name).toBe(false)
    }
    // and the button is there to be found: every custom symbol on the page has one
    for (const symbol of symbols.filter((s) => !s.builtIn)) {
      expect(await symbolCardHas(page, symbol.name, ANY_SHEEP_BUTTON), symbol.name).toBe(true)
    }
  })

  it("the sheep stands among the custom symbols only", async () => {
    await openLastPage()
    const { count } = await symbolsPage(1)
    const pages = Math.ceil(count / ITEMS_PER_PAGE)
    const custom = (await symbolsPage(pages)).symbols.filter((s) => !s.builtIn)
    expect(custom.map((s) => s.id)).toContain(mine)
    expect(await countOf(page, STANDING)).toBe(1)
    // on load: on the bottom-most custom symbol with an interpretation, open; with none, on the
    // second-to-last custom symbol (`mine`, when it is the only one there) with the teaser
    const decision = onLoad(
      custom.map((s) => ({ id: s.id, hasReading: interpretationText(s.interpretation) !== null })),
      true
    )!
    const standsOn = custom.find((s) => s.id === decision.sheepAt)!
    expect(await sheepCardText(page)).toContain(standsOn.name)
    if (decision.open === "teaser") {
      expect(await visibleTexts(page, TEASER)).toEqual([
        expect.stringContaining(TEASER_COPY.symbol.before),
      ])
    } else {
      expect(await countOf(page, TEASER)).toBe(0)
      expect(await symbolCardHas(page, standsOn.name, `button[aria-label="${HIDE}"]`)).toBe(true)
    }

    // and on a page of built-ins only, no sheep at all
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
    expect(await countOf(page, "[data-electric-sheep]")).toBe(0)
    expect(await countOf(page, ANY_SHEEP_BUTTON)).toBe(0)
  })

  it("a custom symbol on three dreams is read, and forgetting it brings the ask button back", async () => {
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
    await clickInCard(page, MINE, ASK)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    expect(await bodyText(page)).toContain("[placeholder interpretation")
    expect(await hasButton(page, MINE, HIDE)).toBe(true)

    // the forget control sits in the reading's own card: clicked at page level, with only this
    // one reading open
    const forget = `button[aria-label="${BUTTON_LABELS.forget}"]`
    expect(await countOf(page, forget)).toBe(1)
    await page.$eval(forget, (button) => (button as HTMLElement).click())
    await confirmDeletionDialog(page)
    await waitForText(page, BUBBLE_CAPTION, { absent: true })
    await waitForButton(page, MINE, ASK)
  })

  it("a page of built-in symbols has no sheep for someone with symbols of their own", async () => {
    const { count } = await symbolsPage(1)
    let builtInOnly: ListedSymbol[] | undefined
    for (let n = 1; n <= Math.ceil(count / ITEMS_PER_PAGE) && !builtInOnly; n++) {
      const { symbols } = await symbolsPage(n)
      if (symbols.every((symbol) => symbol.builtIn)) {
        builtInOnly = symbols
        await openSymbols(n, symbols[0]!.name)
      }
    }
    expect(builtInOnly).toBeDefined()
    expect(await countOf(page, STANDING)).toBe(0)
    expect(await countOf(page, "[data-sheep-bubble]")).toBe(0)
  })

  it("switched off: no buttons, and the teaser invites to Settings", async () => {
    await setCheckboxSetting(page, "electric-sheep", false)
    await openSymbols(await pageOf(mine), MINE)
    expect(await countOf(page, ANY_SHEEP_BUTTON)).toBe(0)
    expect(await bodyText(page)).not.toContain(BUBBLE_CAPTION)
    // `mine` is a custom symbol on this page, so the sheep has somewhere to stand
    expect(await countOf(page, STANDING)).toBe(1)
    expect(await visibleTexts(page, TEASER)).toEqual([
      expect.stringContaining(TEASER_COPY.optIn.before),
    ])
    expect(await countOf(page, `${TEASER} a[href="/settings"]`)).toBe(1)
    expect(await countOf(page, `${TEASER} a[href="/privacy-policy"]`)).toBe(1)
  })
})

// What a fresh sign-up sees: verifying an account switches every built-in symbol on, and there is
// not a single symbol of their own yet. dalecooper has no symbols at all, so for this block they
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

  it("the resting card explains the built-in symbols, with a link to Settings", async () => {
    const own = await rpc(page, "getSymbolsWithUsage", { skip: 0, take: 1, customOnly: true })
    expect(own.result.count).toBe(0)
    const { result } = await rpc(page, "getSymbolsWithUsage", { skip: 0, take: ITEMS_PER_PAGE })
    expect(result.customCount).toBe(0)
    const resting = result.symbols[result.symbols.length - 2]!.name
    await page.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
    await page.waitForSelector(TEASER, { timeout: 30_000 })
    await sleep(500)
    expect(await visibleTexts(page, TEASER)).toEqual([
      expect.stringContaining(TEASER_COPY.builtIn.before),
    ])
    expect(await countOf(page, `${TEASER} a[href="/settings"]`)).toBe(1)
    expect(await visibleCount(page, STANDING)).toBe(1)
    expect(await sheepCardText(page)).toContain(resting)
    await page.setViewport({ width: 375, height: 800 })
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await page.waitForSelector(TEASER, { timeout: 30_000 })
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
  // every line the Stats sheep may pick from with plenty of dreams in view, whatever the settings
  const PLENTY = plentyLines({ advancedCharting: true, trackSleepingTime: true }).map(lineText)
  const isPlenty = (said: string) => PLENTY.some((line) => said.startsWith(line))
  let browser: Browser
  let page: Page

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

  it("Stats, plenty: the home screen tip links its blog post", async () => {
    const chartingBefore = await setCheckboxSetting(page, "advanced-charting", false)
    const { result: user } = await rpc(page, "getCurrentUser", null)
    const pool = plentyLines({
      advancedCharting: false,
      trackSleepingTime: !!user.trackSleepingTime,
    })
    // a tab of its own (same login), so the pinned Math.random never reaches another test
    const tab = await browser.newPage()
    try {
      await tab.setViewport({ width: 1280, height: 900 })
      const random = (pool.indexOf(OFFLINE_TIP) + 0.5) / pool.length
      await tab.evaluateOnNewDocument((value) => {
        Math.random = () => value
      }, random)
      await tab.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
      await tab.evaluate((key) => sessionStorage.setItem(key, "all"), STATS_RANGE_STORAGE_KEY)
      await tab.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
      await tab.waitForSelector(`${SAYS} a[href="/blog/use-case-four-dreaming-offline"]`, {
        timeout: 30_000,
      })
      const said = await visibleTexts(tab, SAYS)
      // the Settings tip follows it (advanced charting is off here)
      expect(said[0]!.startsWith(lineText(OFFLINE_TIP))).toBe(true)
      expect(
        await tab.$eval(`${SAYS} a[href="/blog/use-case-four-dreaming-offline"]`, (a) =>
          a.textContent?.trim()
        )
      ).toBe(OFFLINE_TIP.link)
    } finally {
      await tab.close()
      await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    }
  })

  it("Dreams: an empty journal is welcomed, an empty day of a full journal is not", async () => {
    // an empty day of zhuangzi's journal: the day jumps' lookups find dreams on other days
    await page.goto(`${BASE}/dreams?date=2001-01-01`, { waitUntil: "networkidle2" })
    await waitForText(page, "No dreams on this day yet.")
    await page.waitForSelector('[data-day-jump="next"]:not([disabled])', { timeout: 30_000 })
    await sleep(500)
    expect(await countOf(page, SAYS)).toBe(0)
    // the same day of an empty journal: every getDreams answer says "none"
    const fake = await fakeGetDreams(page, () => ({ body: NO_DREAMS }))
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await sleep(500)
      expect(await visibleTexts(page, `${SAYS} [data-sheep-bubble="says"]`)).toEqual([
        welcomeText(),
      ])
      const links = WELCOME_SHEEP.flatMap((part) => (typeof part === "string" ? [] : [part]))
      expect(
        await page.$$eval(`${SAYS} a`, (anchors) =>
          anchors.map((a) => [a.textContent, a.getAttribute("href")])
        )
      ).toEqual(links.map((part) => [part.link, `/${part.to}`]))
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
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await sleep(500)
      const [hanging, ...more] = await hangingSheep(page)
      expect(more).toEqual([])
      expect(hanging!.above).toBe("No dreams on this day yet.")
      expectHangsUnder(hanging!)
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
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await clickCalendarDay(page, second)
      await sleep(1000)
      expect(await countOf(page, SAYS)).toBe(1)
      dreamOn = second
      fake.asked.length = 0
      await clickCalendarDay(page, first)
      // the day's list has answered "none" again, the lookup's fresh answer is still on its way
      await sleep(700)
      expect(fake.asked).toEqual(expect.arrayContaining(["list", "after"]))
      expect(await countOf(page, SAYS)).toBe(0)
      // it arrives (the next-day tab comes alive): a dream on the 5th, and still no welcome
      await page.waitForSelector('[data-day-jump="next"]:not([disabled])', { timeout: 30_000 })
      await sleep(300)
      expect(await countOf(page, SAYS)).toBe(0)
    } finally {
      await fake.stop()
    }
  })

  it("Dreams: the welcome stays while its answers are asked again", async () => {
    let delay = 0
    const fake = await fakeGetDreams(page, () => ({ body: NO_DREAMS, delay }))
    try {
      await page.goto(`${BASE}/dreams?date=2001-01-01`, { waitUntil: "networkidle2" })
      await page.waitForSelector(SAYS, { timeout: 30_000 })
      await sleep(500)
      // coming back to the tab asks all three again; with nothing new they say the same
      delay = 1000
      fake.asked.length = 0
      await page.evaluate(() => window.dispatchEvent(new Event("focus")))
      await sleep(400)
      expect(fake.asked).toEqual(expect.arrayContaining(["list", "before", "after"]))
      expect(await countOf(page, SAYS)).toBe(1)
      await sleep(1200)
      expect(await countOf(page, SAYS)).toBe(1)
    } finally {
      await fake.stop()
    }
  })

  it("Settings: a preview under the electric sheep card, gone while it is edited", async () => {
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
    expect(await countOf(page, SAYS)).toBe(0)
    await page.$eval('button[type="reset"][form="electric-sheep"]', (button) =>
      (button as HTMLElement).click()
    )
    await page.waitForSelector(SAYS, { timeout: 10_000 })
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
