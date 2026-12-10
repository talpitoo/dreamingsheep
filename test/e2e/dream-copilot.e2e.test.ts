import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, HTTPRequest, Page } from "puppeteer"
import {
  BASE,
  launchBrowser,
  login,
  newPage,
  rpc,
  setCheckboxSetting,
  sleep,
  waitForText,
} from "./helpers"
import {
  aroundIconText,
  BUBBLE_CAPTION,
  BUTTON_LABELS,
  FAQ_SHEEP,
  SETTINGS_SHEEP,
  STATS_COPY,
} from "src/electricSheep/copy"
import { tipPool, tipText } from "src/electricSheep/tips"
import { ITEMS_PER_PAGE } from "src/core/constants/general"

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

// On the lists (a dreams day, search results, a symbols page) the sheep stands on a card: the one
// it is talking about, else the one a link names (`?id=`, which "more…" sets too), else at rest
// on the second-to-last. That card's bubble is always open: its answer, otherwise a tip. An empty
// list has its sheep on the card that says so.
const STANDING = '[data-electric-sheep="standing"]'
const LIST_TIP = '[data-sheep-bubble="tip"]'
const MORE = "[data-card-more]"
const LONG =
  "a meadow of clocks, each one a minute ahead of the last, and no two agreeing. ".repeat(8)

/** Where the list's sheep stands (md up) among the page's cards, and every bubble that shows. */
function sheepSpot(page: Page) {
  return page.evaluate((standing) => {
    const shows = (element: Element) => element.getBoundingClientRect().width > 0
    // the list's cards: the sheep's bubble is drawn as a card too
    const cards = [...document.querySelectorAll("div.relative > .MuiCard-root")].filter(
      (card) => !card.closest("[data-sheep-bubble]")
    )
    const sheep = [...document.querySelectorAll(standing)].filter(shows)
    const wrapper = sheep[0]?.closest(".relative") ?? null
    return {
      sheep: sheep.length,
      cards: cards.length,
      index: cards.findIndex((card) => card.parentElement === wrapper),
      on: wrapper?.textContent ?? null,
      expanded: !!wrapper?.hasAttribute("data-card-expanded"),
      bubbles: [...document.querySelectorAll("[data-sheep-bubble]")]
        .filter(shows)
        .map((bubble) => ({
          kind: bubble.getAttribute("data-sheep-bubble"),
          text: bubble.textContent ?? "",
        })),
    }
  }, STANDING)
}

async function clickInCard(page: Page, text: string, selector: string) {
  const clicked = await page.evaluate(
    (text, selector) => {
      const card = [...document.querySelectorAll(".MuiCard-root")].find((candidate) =>
        candidate.textContent?.includes(text)
      )
      const target = card?.querySelector(selector) as HTMLElement | null
      target?.click()
      return !!target
    },
    text,
    selector
  )
  if (!clicked) throw new Error(`no ${selector} in a card containing "${text}"`)
}

/** Answers the page's requests to one RPC endpoint with `body`; returns the undo. */
async function fakeRpc(page: Page, endpoint: string, body: string): Promise<() => Promise<void>> {
  const onRequest = (request: HTTPRequest) => {
    if (request.isInterceptResolutionHandled()) return
    if (request.method() === "POST" && request.url().endsWith(`/api/rpc/${endpoint}`))
      void request.respond({ status: 200, contentType: "application/json", body })
    else void request.continue()
  }
  await page.setRequestInterception(true)
  page.on("request", onRequest)
  return async () => {
    page.off("request", onRequest)
    await page.setRequestInterception(false)
  }
}

describe("a sheep with a tip on the lists and the empty pages", () => {
  const run = `e2e-sheep-tour-${Date.now()}`
  const FIRST = `${run} first`
  const SECOND = `${run} second`
  const LAST = `${run} last`
  const ASK = `button[aria-label="${BUTTON_LABELS.ask}"]`
  const HIDE = `button[aria-label="${BUTTON_LABELS.hide}"]`
  let browser: Browser
  let page: Page
  let sheepBefore: boolean | undefined
  let day: { noon: Date; param: string } | undefined
  const dreamIds: number[] = []

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    sheepBefore = await setCheckboxSetting(page, "electric-sheep", true)
    // a day of its own, far from anyone's dreams
    for (let offset = 0; offset < 120 && !day; offset++) {
      const from = new Date(2016, 4, 10 + offset)
      const to = new Date(2016, 4, 11 + offset)
      const found = await rpc(page, "getDreams", {
        where: { dreamAt: { gte: from.toISOString(), lt: to.toISOString() } },
        skip: 0,
        take: 1,
      })
      if (found.status !== 200) throw new Error(`getDreams: ${found.status}`)
      if (found.result.count === 0) {
        const two = (n: number) => String(n).padStart(2, "0")
        day = {
          noon: new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12),
          param: `${from.getFullYear()}-${two(from.getMonth() + 1)}-${two(from.getDate())}`,
        }
      }
    }
    if (!day) throw new Error("no day without dreams found for the fixtures")
    // a day lists its dreams oldest first, a search newest first: SECOND is second-to-last in both
    for (const [title, description] of [
      [FIRST, LONG],
      [SECOND, LONG],
      [LAST, "short"],
    ] as const) {
      const dream = await rpc(page, "createDream", {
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
      if (dream.status !== 200) throw new Error(`createDream: ${dream.status}`)
      dreamIds.push(dream.result.id)
    }
  })
  afterAll(async () => {
    // tolerant on purpose: runs after a test failed midway, and rpc() never throws
    if (page) {
      await page.setOfflineMode(false).catch(() => undefined)
      const left = await rpc(page, "getDreams", { where: { title: { startsWith: run } } })
      const leftIds: number[] = (left.result?.dreams ?? []).map((d: { id: number }) => d.id)
      for (const id of new Set([...dreamIds, ...leftIds])) await rpc(page, "deleteDream", { id })
      if (sheepBefore !== undefined) await setCheckboxSetting(page, "electric-sheep", sheepBefore)
    }
    await browser?.close()
  })

  it("Search: the sheep rests on the second-to-last result, on page 2 as on page 1", async () => {
    const journal = await rpc(page, "getDreams", { skip: 0, take: 1 })
    expect(journal.result.count, "the demo journal fills two pages").toBeGreaterThan(ITEMS_PER_PAGE)
    for (const path of ["/search", "/search?page=2"]) {
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
      await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
      await sleep(500)
      const spot = await sheepSpot(page)
      expect(spot.sheep, path).toBe(1)
      if (path === "/search") expect(spot.cards).toBe(ITEMS_PER_PAGE)
      expect(spot.cards, path).toBeGreaterThan(0)
      expect(spot.index, path).toBe(Math.max(spot.cards - 2, 0))
      expect(
        spot.bubbles.map((bubble) => bubble.kind),
        path
      ).toEqual(["tip"])
      const tip = spot.bubbles[0]!.text
      expect(EVERY_TIP.has(tip), tip).toBe(true)
      // a click on the sheep: the next tip, on the same card, and still one bubble
      await page.$eval(STANDING, (sheep) => (sheep as HTMLElement).click())
      await sleep(300)
      const after = await sheepSpot(page)
      expect(after.index, path).toBe(spot.index)
      expect(after.bubbles).toHaveLength(1)
      expect(after.bubbles[0]!.text, path).not.toBe(tip)
      expect(EVERY_TIP.has(after.bubbles[0]!.text), after.bubbles[0]!.text).toBe(true)
    }
  })

  it("more… on another card moves the sheep there, and less sends it back to rest", async () => {
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(500)
    const resting = await sheepSpot(page)
    expect(resting.cards).toBe(3)
    expect(resting.on).toContain(SECOND)
    expect(resting.expanded).toBe(false)
    await clickInCard(page, FIRST, MORE)
    await page.waitForSelector("[data-card-expanded]", { timeout: 10_000 })
    await sleep(600)
    const moved = await sheepSpot(page)
    expect(moved.sheep).toBe(1)
    expect(moved.on).toContain(FIRST)
    expect(moved.expanded).toBe(true)
    // it goes on with the tip it was giving
    expect(moved.bubbles).toEqual(resting.bubbles)
    await clickInCard(page, FIRST, MORE)
    await page.waitForFunction(() => !document.querySelector("[data-card-expanded]"), {
      timeout: 10_000,
    })
    await sleep(600)
    const back = await sheepSpot(page)
    expect(back.sheep).toBe(1)
    expect(back.on).toContain(SECOND)
  })

  it("a link to a card puts the sheep on it; asked about another card it goes there, and comes back", async () => {
    // on its day: FIRST, SECOND, LAST. At rest the sheep would be on SECOND; the link names LAST
    await page.goto(`${BASE}/dreams?date=${day!.param}&id=${dreamIds[2]}`, {
      waitUntil: "networkidle2",
    })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(800)
    const linked = await sheepSpot(page)
    expect(linked.sheep).toBe(1)
    expect(linked.on).toContain(LAST)
    expect(linked.expanded).toBe(true)
    expect(linked.bubbles.map((bubble) => bubble.kind)).toEqual(["tip"])
    // the card it is asked about comes first
    await clickInCard(page, FIRST, ASK)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    const asked = await sheepSpot(page)
    expect(asked.sheep).toBe(1)
    expect(asked.on).toContain(FIRST)
    expect(asked.bubbles.map((bubble) => bubble.kind)).toEqual(["interpretation"])
    // with its answer hidden the sheep is back on the linked card, not at rest
    await clickInCard(page, FIRST, HIDE)
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(300)
    const back = await sheepSpot(page)
    expect(back.on).toContain(LAST)
    expect(back.bubbles.map((bubble) => bubble.kind)).toEqual(["tip"])
  })

  it("a search without results: the sheep stands on the card that says so, with a tip", async () => {
    await page.goto(`${BASE}/search?q=${encodeURIComponent(`${run} nothing like this`)}`, {
      waitUntil: "networkidle2",
    })
    await waitForText(page, "No dreams matching your query.")
    await page.waitForSelector(TIP, { timeout: 30_000 })
    await sleep(500)
    expect(await visibleCount(page, TIP)).toBe(1)
    expect(await visibleCount(page, `${TIP} [data-electric-sheep]`)).toBe(1)
    expect(await above(page)).toBe("No dreams matching your query.")
    const first = await said(page)
    expect(EVERY_TIP.has(first), first).toBe(true)
    await clickSheep(page)
    expect(await said(page)).not.toBe(first)
  })

  it("an empty list's sheep never says the same tip twice in a row", async () => {
    // two pieces of the page give tips there (the list, which has no card to put one on, and the
    // sheep of the empty page): the one that shows must not repeat itself because of the other.
    // With chance pinned the picks are the same on every run
    const tab = await newPage(browser)
    try {
      await tab.evaluateOnNewDocument(() => {
        Math.random = () => 0
      })
      await tab.goto(`${BASE}/search?q=${encodeURIComponent(`${run} nothing like this`)}`, {
        waitUntil: "networkidle2",
      })
      await tab.waitForSelector(TIP, { timeout: 30_000 })
      await sleep(500)
      let before = await said(tab)
      for (let click = 1; click <= 4; click++) {
        await clickSheep(tab)
        const now = await said(tab)
        expect(now, `click ${click}`).not.toBe(before)
        before = now
      }
    } finally {
      await tab.close()
    }
  })

  it("an empty symbols list: the sheep stands on the card that says so, with a tip", async () => {
    // the demo account has symbols: the list's answer is made empty, not the database
    const stop = await fakeRpc(
      page,
      "getSymbolsWithUsage",
      '{"json":{"result":{"symbols":[],"nextPage":null,"hasMore":false,"count":0,"symbolPosition":null}}}'
    )
    try {
      await page.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
      await waitForText(page, "You haven't created any symbols yet.")
      await page.waitForSelector(TIP, { timeout: 30_000 })
      await sleep(500)
      expect(await visibleCount(page, TIP)).toBe(1)
      expect(await above(page)).toBe("You haven't created any symbols yet.")
      const first = await said(page)
      expect(EVERY_TIP.has(first), first).toBe(true)
      await clickSheep(page)
      expect(await said(page)).not.toBe(first)
    } finally {
      await stop()
    }
  })

  it("offline: no sheep on a list, and none on an empty page", async () => {
    await page.goto(`${BASE}/dreams?date=${day!.param}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await page.setOfflineMode(true)
    try {
      await page.waitForFunction(() => !document.querySelector("[data-electric-sheep]"), {
        timeout: 30_000,
      })
      expect(await page.$$eval("[data-sheep-bubble]", (list) => list.length)).toBe(0)
    } finally {
      await page.setOfflineMode(false)
    }
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    // an empty day of this journal: its sheep gives a tip, and goes with the connection too
    await page.goto(`${BASE}/dreams?date=2001-01-01`, { waitUntil: "networkidle2" })
    await waitForText(page, "No dreams on this day yet.")
    await page.waitForSelector(TIP, { timeout: 30_000 })
    await page.setOfflineMode(true)
    try {
      await page.waitForFunction(() => !document.querySelector("[data-electric-sheep]"), {
        timeout: 30_000,
      })
      expect(await page.$$eval("[data-sheep-bubble]", (list) => list.length)).toBe(0)
    } finally {
      await page.setOfflineMode(false)
    }
  })
})
