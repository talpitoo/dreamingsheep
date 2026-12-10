import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import { BASE, launchBrowser, login, newPage, sleep } from "./helpers"
import { aroundIconText, FAQ_SHEEP, SETTINGS_SHEEP, STATS_COPY } from "src/electricSheep/copy"
import { tipPool, tipText } from "src/electricSheep/tips"

// The electric sheep, your dream copilot (issue #49). A sheep stands on every page a logged-in
// user sees, its bubble always open with a "did you know…" tip; a click on the sheep shows the
// next tip, and nothing folds. Logged-out visitors keep the hardcoded sheep of the public pages.
const TIP = "[data-sheep-tip]"
const SAYS = "[data-sheep-says]"
// every tip there is, whatever the account's settings
const EVERY_TIP = new Set(
  [
    tipPool({ optedIn: true, advancedCharting: true, trackSleepingTime: true }),
    tipPool({ optedIn: false, advancedCharting: false, trackSleepingTime: false }),
  ]
    .flat()
    .map(tipText)
)

function visibleCount(page: Page, selector: string): Promise<number> {
  return page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].filter(
        (element) => element.getBoundingClientRect().width > 0
      ).length,
    selector
  )
}

/** What the sheep's bubble says: links by their words, the button's icon by its name. */
function said(page: Page, selector = TIP): Promise<string> {
  return page.$eval(`${selector} [data-sheep-bubble]`, (bubble) => bubble.textContent ?? "")
}

/** A click on the sheep itself (the pose that shows), as the page's own handler gets it. */
async function clickSheep(page: Page, selector = TIP) {
  const clicked = await page.evaluate((selector) => {
    const sheep = [
      ...document.querySelectorAll<HTMLElement>(`${selector} [data-electric-sheep]`),
    ].find((image) => image.getBoundingClientRect().width > 0)
    sheep?.click()
    return !!sheep
  }, selector)
  if (!clicked) throw new Error("no sheep to click")
  await sleep(250)
}

/** What is right above the sheep: a card's slug, or the start of its text. */
function above(page: Page, selector = TIP): Promise<string | null> {
  return page.$eval(selector, (sheep) => {
    const before = sheep.previousElementSibling as HTMLElement | null
    return before?.getAttribute("data-card-id") ?? before?.textContent?.slice(0, 40) ?? null
  })
}

describe("a sheep with a tip on the hand-written pages", () => {
  let browser: Browser
  let page: Page // logged in
  let visitor: Page // logged out

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    const incognito = await browser.createIncognitoBrowserContext()
    visitor = await incognito.newPage()
    await visitor.setViewport({ width: 1280, height: 900 })
  })
  afterAll(async () => {
    await browser?.close()
  })

  it.each([
    "/faq",
    "/blog",
    "/blog?page=2",
    "/privacy-policy",
    "/terms-of-service",
    "/stats",
    "/settings",
    "/blog/the-brainstorming",
  ])("%s: one sheep, its bubble open, and a click brings another tip", async (path) => {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(TIP, { timeout: 30_000 })
    await sleep(800)
    expect(await visibleCount(page, TIP)).toBe(1)
    expect(await visibleCount(page, `${TIP} [data-electric-sheep]`)).toBe(1)
    const first = await said(page)
    expect(first.length).toBeGreaterThan(0)
    await clickSheep(page)
    const second = await said(page)
    expect(second).not.toBe(first)
    expect(EVERY_TIP.has(second), second).toBe(true)
    await clickSheep(page)
    const third = await said(page)
    expect(third).not.toBe(second)
    expect(EVERY_TIP.has(third), third).toBe(true)
    // never folded: there is always exactly one bubble
    expect(await visibleCount(page, `${TIP} [data-sheep-bubble]`)).toBe(1)
  })

  it("a page's own line shows first where the sheep is in its own spot", async () => {
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await page.waitForSelector(TIP, { timeout: 30_000 })
    await sleep(800)
    expect(await said(page)).toBe(aroundIconText(FAQ_SHEEP))
    expect(await above(page)).toBe("electric-sheep")
    await page.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
    await page.waitForSelector(TIP, { timeout: 30_000 })
    await sleep(800)
    expect([aroundIconText(SETTINGS_SHEEP.on), aroundIconText(SETTINGS_SHEEP.off)]).toContain(
      await said(page)
    )
  })

  it("moved by a link, the sheep stands under that card and starts with a tip", async () => {
    for (const [path, id] of [
      ["/faq", "export"],
      ["/privacy-policy", "cookies"],
      ["/terms-of-service", "your-content"],
      ["/settings", "your-data"],
    ] as const) {
      await page.goto(`${BASE}${path}?id=${id}`, { waitUntil: "networkidle2" })
      await page.waitForSelector(TIP, { timeout: 30_000 })
      await sleep(1000)
      expect(await visibleCount(page, TIP), path).toBe(1)
      expect(await above(page), path).toBe(id)
      // a tip, not the line that belongs to the usual spot
      expect(EVERY_TIP.has(await said(page)), path).toBe(true)
    }
  })

  it("on Settings the sheep stays while a card is edited, under a card opened by a link too", async () => {
    await page.goto(`${BASE}/settings?id=bedtime`, { waitUntil: "networkidle2" })
    await page.waitForSelector('button[type="submit"][form="bedtime"]', { timeout: 30_000 })
    await sleep(1000)
    expect(await visibleCount(page, TIP)).toBe(1)
    expect(
      await page.$eval(TIP, (sheep) => (sheep.previousElementSibling as HTMLElement | null)?.id)
    ).toBe("bedtime")
    expect(EVERY_TIP.has(await said(page))).toBe(true)
  })

  it("Stats: the line about the charts in view shows first, then tips", async () => {
    await page.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
    await page.waitForSelector(TIP, { timeout: 30_000 })
    await sleep(1500)
    const fixed: string[] = [
      STATS_COPY.noneFiltered,
      STATS_COPY.noneInRange,
      STATS_COPY.noneAtAll,
      STATS_COPY.fewFiltered,
      STATS_COPY.fewNarrow,
      STATS_COPY.few,
      STATS_COPY.some,
    ]
    const first = await said(page)
    expect(fixed.includes(first) || EVERY_TIP.has(first), first).toBe(true)
    // one paragraph, no second one with an invitation
    expect(await page.$$eval(`${TIP} [data-sheep-bubble] p`, (list) => list.length)).toBe(1)
  })

  it("no page throws while it loads, logged in or logged out", async () => {
    // a sheep that updates the page around a part still being hydrated makes React give up on
    // the server's HTML there ("This Suspense boundary received an update before it finished
    // hydrating"): the page works, and an error is logged. None must be
    const publicPaths = [
      "/",
      "/faq",
      "/faq?id=export",
      "/blog",
      "/blog?page=2",
      "/blog?id=the-brainstorming",
      "/blog/the-brainstorming",
      "/privacy-policy",
      "/terms-of-service",
    ]
    const privatePaths = ["/dreams", "/symbols", "/search", "/stats", "/settings"]
    for (const [who, paths] of [
      [visitor, publicPaths],
      [page, [...publicPaths.slice(1), ...privatePaths]],
    ] as const) {
      const errors: string[] = []
      let at = ""
      const onError = (error: Error) => errors.push(`${at}: ${String(error).slice(0, 120)}`)
      who.on("pageerror", onError)
      try {
        for (const path of paths) {
          at = path
          await who.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
          await sleep(1000)
        }
      } finally {
        who.off("pageerror", onError)
      }
      expect(errors).toEqual([])
    }
  })

  it("logged out, the public pages keep their hardcoded sheep, not clickable, even with a link", async () => {
    await visitor.goto(`${BASE}/faq?id=export`, { waitUntil: "networkidle2" })
    await visitor.waitForSelector("[data-card-expanded]", { timeout: 30_000 })
    await sleep(800)
    expect(await visibleCount(visitor, SAYS)).toBe(1)
    expect(await said(visitor, SAYS)).toBe(aroundIconText(FAQ_SHEEP))
    expect(await above(visitor, SAYS)).toBe("electric-sheep")
    expect(
      await visitor.$$eval(`${SAYS} [data-electric-sheep]`, (images) =>
        images.map((image) => window.getComputedStyle(image).pointerEvents)
      )
    ).toEqual(["none", "none"])
    // and no sheep where there was none: an article, a blog page without the Patreon post
    await visitor.goto(`${BASE}/blog/the-brainstorming`, { waitUntil: "networkidle2" })
    await sleep(800)
    expect(await visitor.$$eval("[data-electric-sheep]", (list) => list.length)).toBe(0)
  })
})
