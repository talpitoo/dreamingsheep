import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, HTTPRequest, Page } from "puppeteer"
import {
  BASE,
  bodyText,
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
  CARD_HINT,
  CHAT_LABELS,
  FAQ_SHEEP,
  PLACEHOLDER_ANSWER,
  PLACEHOLDER_READING,
  SETTINGS_HELP,
  SETTINGS_SHEEP,
  SILENCE_COPY,
  silenceText,
  STATS_COPY,
} from "src/electricSheep/copy"
import { MAX_EXCHANGES, MAX_MESSAGE_CHARS } from "src/electricSheep/conversation"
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

/** What the sheep's bubble says: links by their words, the button's icon by its name. The chat
 * box is not what it says (and its outline holds a hidden zero-width space, MUI's). */
function said(page: Page, selector = TIP): Promise<string> {
  return page.$eval(`${selector} [data-sheep-bubble]`, (bubble) => {
    const words = bubble.cloneNode(true) as HTMLElement
    words.querySelectorAll("[data-chat-box]").forEach((box) => box.remove())
    return words.textContent ?? ""
  })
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

  // maintainer, 2026-12-11: the icons the journal already uses stand right after the words they
  // belong to; none of them is something to click, so none is in the controls' red
  it("a line shows the journal's own icons after their words, in the colour of the words", async () => {
    const { result: user } = await rpc(page, "getCurrentUser", null)
    const pool = tipPool({
      optedIn: !!user.electricSheep,
      advancedCharting: !!user.advancedCharting,
      trackSleepingTime: !!user.trackSleepingTime,
    })
    const glyphsOf = (tip: typeof pool[number]) =>
      tip.flatMap((part) => (typeof part !== "string" && "glyph" in part ? [part.glyph] : []))
    // the tip about built-in symbols: a row of them
    const wanted = pool.findIndex((tip) => glyphsOf(tip).length > 3)
    expect(wanted).toBeGreaterThanOrEqual(0)
    // a tab of its own (same login), so the pinned Math.random never reaches another test
    const tab = await browser.newPage()
    try {
      await tab.setViewport({ width: 1280, height: 900 })
      await tab.evaluateOnNewDocument((value) => {
        Math.random = () => value
      }, (wanted + 0.5) / pool.length)
      await tab.goto(`${BASE}/terms-of-service?id=your-content`, { waitUntil: "networkidle2" })
      await tab.waitForSelector(`${TIP} [data-tip-glyph]`, { timeout: 30_000 })
      await sleep(500)
      expect(await said(tab)).toContain(tipText(pool[wanted]!))
      const icons = await tab.$$eval(`${TIP} [data-sheep-bubble] [data-tip-glyph]`, (icons) =>
        icons.map((icon) => ({
          name: [...icon.classList].find((name) => name.startsWith("lucidicon-")),
          hidden: icon.getAttribute("aria-hidden"),
          width: icon.getBoundingClientRect().width,
          drawn: window.getComputedStyle(icon, "::before").content,
          color: window.getComputedStyle(icon).color,
          words: window.getComputedStyle(icon.parentElement!).color,
          link: !!icon.closest("a, button"),
        }))
      )
      expect(icons.map((icon) => icon.name)).toEqual(
        glyphsOf(pool[wanted]!).map((glyph) => `lucidicon-${glyph}`)
      )
      for (const icon of icons) {
        expect(icon.hidden, icon.name).toBe("true") // the word before it is what is read
        expect(icon.width, icon.name).toBeGreaterThan(0)
        expect(icon.drawn, icon.name).not.toMatch(/^(none|normal)$/) // the font has it
        expect(icon.color, icon.name).toBe(icon.words)
        expect(icon.link, icon.name).toBe(false)
      }
    } finally {
      await tab.close()
    }
    // the card button's own icon in a line that points at it (the FAQ's own line): a picture of
    // the button, in the colour of the words around it
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await page.waitForSelector(`${TIP} [data-sheep-bubble] svg`, { timeout: 30_000 })
    await sleep(500)
    const button = await page.$eval(`${TIP} [data-sheep-bubble] p svg`, (icon) => ({
      color: window.getComputedStyle(icon).color,
      words: window.getComputedStyle(icon.closest("p")!).color,
    }))
    expect(button.color).toBe(button.words)
  })

  it("moved by a link, the sheep stands under that card and starts with a tip", async () => {
    for (const [path, id] of [
      ["/faq", "export"],
      ["/privacy-policy", "cookies"],
      ["/terms-of-service", "your-content"],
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

  // Settings has no tips (maintainer, 2026-12-10: a tip under a card it has nothing to do with is
  // "totally confusing"): the sheep says what the card it stands under is for, wherever a link
  // put it, and a click on it brings nothing else
  it("on Settings the sheep says what its card is for, never a tip, and a click changes nothing", async () => {
    const own = [aroundIconText(SETTINGS_SHEEP.on), aroundIconText(SETTINGS_SHEEP.off)]
    for (const id of [null, "electric-sheep"]) {
      await page.goto(`${BASE}/settings${id ? `?id=${id}` : ""}`, { waitUntil: "networkidle2" })
      await page.waitForSelector(TIP, { timeout: 30_000 })
      await sleep(1000)
      expect(await visibleCount(page, TIP), String(id)).toBe(1)
      expect(
        await page.$eval(TIP, (sheep) => (sheep.previousElementSibling as HTMLElement | null)?.id),
        String(id)
      ).toBe("electric-sheep")
      const line = await said(page)
      expect(own, String(id)).toContain(line)
      for (let click = 0; click < 3; click++) {
        await clickSheep(page)
        expect(await said(page), String(id)).toBe(line)
      }
    }
    for (const id of Object.keys(SETTINGS_HELP) as (keyof typeof SETTINGS_HELP)[]) {
      await page.goto(`${BASE}/settings?id=${id}`, { waitUntil: "networkidle2" })
      await page.waitForSelector(TIP, { timeout: 30_000 })
      await sleep(1000)
      expect(await visibleCount(page, TIP), id).toBe(1)
      // right under its card: a form's own id, or the slug of the one card without a form
      expect(
        await page.$eval(TIP, (sheep) => {
          const before = sheep.previousElementSibling as HTMLElement | null
          return before?.getAttribute("data-card-id") ?? before?.id ?? null
        }),
        id
      ).toBe(id)
      expect(await said(page), id).toBe(tipText(SETTINGS_HELP[id]))
      await clickSheep(page)
      expect(await said(page), id).toBe(tipText(SETTINGS_HELP[id]))
      expect(await visibleCount(page, `${TIP} [data-sheep-bubble]`), id).toBe(1)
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
    expect(await said(page)).toBe(tipText(SETTINGS_HELP.bedtime))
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
// the address names (`?id=`: a link, the card's own "… more" or its speech bubble button), else
// at rest on the second-to-last. That card is the wide one, and its bubble is always open: the
// page's chat, otherwise (opted in, on a card it was brought to) the offer to interpret it,
// otherwise a tip. An empty list has its sheep on the card that says so.
const STANDING = '[data-electric-sheep="standing"]'
const LIST_TIP = '[data-sheep-bubble="tip"]'
const MORE = "[data-card-more]"
// A card's speech bubble button brings the sheep and sends nothing (maintainer, 2026-12-11); the
// bubble of a sheep that was brought to a card offers the interpretation as a link, which asks
const CALL = `button[aria-label="${BUTTON_LABELS.call}"]`
const HINT = '[data-sheep-bubble="hint"]'
const INTERPRET = "[data-interpret]"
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
      bubbles: [...document.querySelectorAll("[data-sheep-bubble]")].filter(shows).map((bubble) => {
        // what it says, without the chat box (as `said` reads it)
        const words = bubble.cloneNode(true) as HTMLElement
        words.querySelectorAll("[data-chat-box]").forEach((box) => box.remove())
        return { kind: bubble.getAttribute("data-sheep-bubble"), text: words.textContent ?? "" }
      }),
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

/** A card's speech bubble button: brings the sheep there, and waits until it has arrived. */
async function bringSheep(page: Page, title: string) {
  await clickInCard(page, title, CALL)
  await page.waitForFunction(
    (standing, title) =>
      !!document.querySelector(standing)?.closest(".relative")?.textContent?.includes(title),
    { timeout: 30_000 },
    STANDING,
    title
  )
}

/** Asks for a card's interpretation: its button brings the sheep, the link in the bubble asks. */
async function interpret(page: Page, title: string) {
  await bringSheep(page, title)
  await page.waitForSelector(INTERPRET, { timeout: 30_000 })
  await page.$eval(INTERPRET, (link) => (link as HTMLElement).click())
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
      // the sheep's card is the expanded one, and the only one
      expect(spot.expanded, path).toBe(true)
      expect(await page.$$eval("[data-card-expanded]", (cards) => cards.length)).toBe(1)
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

  it("more on another card brings the sheep there; less folds a card and the sheep stays", async () => {
    const expandedCards = () =>
      page.$$eval("[data-card-expanded]", (cards) => cards.map((card) => card.textContent ?? ""))
    const moreIn = (title: string) =>
      page.evaluate(
        (title, more) => {
          const card = [...document.querySelectorAll(".MuiCard-root")].find((candidate) =>
            candidate.textContent?.includes(title)
          )
          return card?.querySelector(more)?.textContent ?? null
        },
        title,
        MORE
      )
    const widthOf = (title: string) =>
      page.evaluate((title) => {
        const card = [...document.querySelectorAll("div.relative > .MuiCard-root")].find(
          (candidate) =>
            !candidate.closest("[data-sheep-bubble]") && candidate.textContent?.includes(title)
        )
        return card ? Math.round(card.getBoundingClientRect().width) : null
      }, title)
    const named = () => new URL(page.url()).searchParams.get("id")
    const onlyExpanded = (title: string) =>
      page.waitForFunction(
        (title) => {
          const cards = [...document.querySelectorAll("[data-card-expanded]")]
          return cards.length === 1 && !!cards[0]!.textContent?.includes(title)
        },
        { timeout: 10_000 },
        title
      )
    const noneExpanded = () =>
      page.waitForFunction(() => !document.querySelector("[data-card-expanded]"), {
        timeout: 10_000,
      })
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(500)
    const resting = await sheepSpot(page)
    expect(resting.cards).toBe(3)
    expect(resting.on).toContain(SECOND)
    // at rest the sheep's card shows the whole dream, and the others are cut
    expect(resting.expanded).toBe(true)
    expect(await expandedCards()).toHaveLength(1)
    expect(await moreIn(FIRST)).toBe("…\u00a0more")
    // Its own "less" folds it, the text and nothing else: the sheep stays, with the tip it was
    // giving, on a card as wide as before, and the address names no card
    expect(await moreIn(SECOND)).toBe("less")
    const wide = await widthOf(SECOND)
    await clickInCard(page, SECOND, MORE)
    await noneExpanded()
    await sleep(600)
    const folded = await sheepSpot(page)
    expect(folded.sheep).toBe(1)
    expect(folded.on).toContain(SECOND)
    expect(folded.expanded).toBe(false)
    expect(folded.bubbles).toEqual(resting.bubbles)
    expect(await widthOf(SECOND)).toBe(wide)
    expect(await moreIn(SECOND)).toBe("…\u00a0more")
    expect(await named()).toBeNull()
    // "… more" on another card brings the sheep there: the address names that card and, opted
    // in, the sheep offers to interpret it
    await clickInCard(page, FIRST, MORE)
    await onlyExpanded(FIRST)
    await sleep(600)
    const moved = await sheepSpot(page)
    expect(moved.sheep).toBe(1)
    expect(moved.on).toContain(FIRST)
    expect(moved.expanded).toBe(true)
    expect(await named()).toBe(String(dreamIds[0]))
    expect(moved.bubbles.map((bubble) => bubble.kind)).toEqual(["hint"])
    // the card it left is cut again, and offers "more"
    expect(await moreIn(SECOND)).toBe("…\u00a0more")
    expect(await moreIn(FIRST)).toBe("less")
    // "less" there folds the text again and does not send the sheep back to rest
    await clickInCard(page, FIRST, MORE)
    await noneExpanded()
    await sleep(600)
    const stayed = await sheepSpot(page)
    expect(stayed.sheep).toBe(1)
    expect(stayed.on).toContain(FIRST)
    expect(stayed.bubbles).toEqual(moved.bubbles)
    expect(await named()).toBe(String(dreamIds[0]))
    expect(await moreIn(FIRST)).toBe("…\u00a0more")
    // and "… more" shows it whole again
    await clickInCard(page, FIRST, MORE)
    await onlyExpanded(FIRST)
    expect(await moreIn(FIRST)).toBe("less")
    expect((await sheepSpot(page)).on).toContain(FIRST)
  })

  // The pencil of the card the sheep rests on: the sheep stays, nothing moves, and the card is
  // now the one it was brought to (the address names it, as after its speech bubble button)
  it("the pencil keeps the sheep on the card that is edited, as the card it was brought to", async () => {
    // on its day: FIRST, SECOND, LAST: the sheep rests on SECOND
    await page.goto(`${BASE}/dreams?date=${day!.param}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(600)
    const box = () =>
      page.evaluate((title) => {
        const card = [...document.querySelectorAll<HTMLElement>(".MuiCard-root")].find(
          (candidate) =>
            !candidate.closest("[data-sheep-bubble]") &&
            (candidate.textContent?.includes(title) ||
              !!candidate.querySelector(`input[value="${title}"]`))
        )
        const rect = card?.getBoundingClientRect()
        return rect ? { left: Math.round(rect.left), width: Math.round(rect.width) } : null
      }, SECOND)
    const resting = await sheepSpot(page)
    expect(resting.on).toContain(SECOND)
    expect(resting.bubbles.map((bubble) => bubble.kind)).toEqual(["tip"])
    expect(page.url()).not.toContain("id=")
    const before = await box()
    await clickInCard(page, SECOND, 'button[aria-label="edit dream"]')
    await page.waitForSelector(`#update-dream_${dreamIds[1]}`, { timeout: 10_000 })
    await sleep(600)
    const editing = await sheepSpot(page)
    expect(editing.sheep).toBe(1)
    expect(editing.index).toBe(resting.index)
    expect(new URL(page.url()).searchParams.get("id")).toBe(String(dreamIds[1]))
    // one bubble still: for someone who opted in (this block's account) it offers the card now
    expect(editing.bubbles.map((bubble) => bubble.kind)).toEqual(["hint"])
    expect(editing.bubbles[0]!.text).toContain(CARD_HINT.dream.before)
    // the expanded card is already as wide as the form: nothing moves
    expect(await box()).toEqual(before)
    await page.evaluate((id) => {
      const form = document.getElementById(`update-dream_${id}`)
      const cancel = [...(form?.closest(".MuiCard-root")?.querySelectorAll("button") ?? [])].find(
        (button) => button.textContent?.trim() === "Cancel"
      )
      cancel?.click()
    }, dreamIds[1])
    await sleep(500)
    expect((await sheepSpot(page)).on).toContain(SECOND)
  })

  it("a link to a card puts the sheep on it, offering; another card's button takes it there, and ✕ leaves it there", async () => {
    // on its day: FIRST, SECOND, LAST. At rest the sheep would be on SECOND; the link names LAST
    await page.goto(`${BASE}/dreams?date=${day!.param}&id=${dreamIds[2]}`, {
      waitUntil: "networkidle2",
    })
    await page.waitForSelector(HINT, { timeout: 30_000 })
    await sleep(800)
    const linked = await sheepSpot(page)
    expect(linked.sheep).toBe(1)
    expect(linked.on).toContain(LAST)
    expect(linked.expanded).toBe(true)
    // opted in: a card the address names is a card the sheep was brought to
    expect(linked.bubbles.map((bubble) => bubble.kind)).toEqual(["hint"])
    // FIRST's own button: the sheep goes there, and the link in its bubble asks
    await interpret(page, FIRST)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    const asked = await sheepSpot(page)
    expect(asked.sheep).toBe(1)
    expect(asked.on).toContain(FIRST)
    expect(asked.expanded).toBe(true)
    expect(asked.bubbles.map((bubble) => bubble.kind)).toEqual(["thread"])
    expect(new URL(page.url()).searchParams.get("id")).toBe(String(dreamIds[0]))
    // with the chat forgotten the sheep is still where it was brought last: not on the card the
    // page was opened with, and not at rest
    await page.$eval(`button[aria-label="${CHAT_LABELS.forget}"]`, (forget) =>
      (forget as HTMLElement).click()
    )
    await page.waitForSelector(HINT, { timeout: 30_000 })
    await sleep(300)
    const back = await sheepSpot(page)
    expect(back.on).toContain(FIRST)
    expect(back.bubbles.map((bubble) => bubble.kind)).toEqual(["hint"])
  })

  // maintainer, 2026-12-11: an interpretation of one dream left under another one is confusing.
  // A card's speech bubble button and its "… more" bring the sheep from another card, and with
  // that the page's chat starts over; on the card the sheep already stands on they keep it.
  it("the sheep brought to another card starts the chat over, by its button or by more; its own card keeps it", async () => {
    const kinds = async () => (await sheepSpot(page)).bubbles.map((bubble) => bubble.kind)
    // on Search: a day's page shows every dream whole, and has no "… more"
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(500)
    await interpret(page, FIRST)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    expect(await kinds()).toEqual(["thread"])
    expect(await bodyText(page)).toContain(PLACEHOLDER_READING)
    expect(await chatKeys(page)).toHaveLength(1)
    // its own button, its own "less" and its own "… more": the sheep is here already
    await clickInCard(page, FIRST, CALL)
    await sleep(500)
    await clickInCard(page, FIRST, MORE)
    await sleep(600)
    await clickInCard(page, FIRST, MORE)
    await sleep(600)
    expect((await sheepSpot(page)).on).toContain(FIRST)
    expect(await kinds()).toEqual(["thread"])
    expect(await chatKeys(page)).toHaveLength(1)

    // another card's button: the sheep offers that dream, and nothing of the first one is left
    await bringSheep(page, SECOND)
    await page.waitForSelector(HINT, { timeout: 30_000 })
    await sleep(300)
    const called = await sheepSpot(page)
    expect(called.on).toContain(SECOND)
    expect(called.bubbles.map((bubble) => bubble.kind)).toEqual(["hint"])
    expect(called.bubbles[0]!.text).toContain(CARD_HINT.dream.before)
    expect(await bodyText(page)).not.toContain(PLACEHOLDER_READING)
    expect(await chatKeys(page)).toEqual([])

    // a typed chat goes the same way when "… more" brings the sheep to another card
    await say(page, "and this one?")
    await waitForAnswers(page, 1)
    expect(await kinds()).toEqual(["thread"])
    await clickInCard(page, FIRST, MORE)
    await page.waitForSelector(HINT, { timeout: 30_000 })
    await sleep(600)
    const more = await sheepSpot(page)
    expect(more.on).toContain(FIRST)
    expect(more.bubbles.map((bubble) => bubble.kind)).toEqual(["hint"])
    expect(await bodyText(page)).not.toContain(PLACEHOLDER_ANSWER)
    expect(await chatKeys(page)).toEqual([])
  })

  // The pencil is one more way to bring the sheep (maintainer, 2026-12-11): the card that is
  // opened for editing is the one it stands on, as with the card's speech bubble button
  it("a card's pencil brings the sheep too: its own card's keeps the chat, another card's starts it over", async () => {
    const kinds = async () => (await sheepSpot(page)).bubbles.map((bubble) => bubble.kind)
    // what the form of the card the sheep stands on holds, while that card is edited
    const edited = () =>
      page.evaluate((standing) => {
        const sheep = [...document.querySelectorAll(standing)].find(
          (one) => one.getBoundingClientRect().width > 0
        )
        const card = sheep?.closest(".relative")?.querySelector(".MuiCard-root")
        if (!card?.querySelector("form")) return null
        return [...card.querySelectorAll<HTMLInputElement>("input, textarea")].map(
          (field) => field.value
        )
      }, STANDING)
    const cancel = () =>
      page.evaluate(() => {
        const button = [
          ...document.querySelectorAll<HTMLElement>("div.relative > .MuiCard-root button"),
        ].find((candidate) => candidate.textContent?.trim() === "Cancel")
        button?.click()
      })
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(500)
    await interpret(page, FIRST)
    await waitForText(page, BUBBLE_CAPTION)
    await sleep(300)
    expect(await kinds()).toEqual(["thread"])
    expect(await chatKeys(page)).toHaveLength(1)

    // the pencil of the card the sheep stands on: the sheep is here already, the chat stays
    await clickInCard(page, FIRST, ".lucidicon-pencil")
    await sleep(700)
    expect(await edited()).toContain(FIRST)
    expect(await kinds()).toEqual(["thread"])
    expect(await bodyText(page)).toContain(PLACEHOLDER_READING)
    expect(await chatKeys(page)).toHaveLength(1)
    await cancel()
    await sleep(500)
    expect((await sheepSpot(page)).on).toContain(FIRST)
    expect(await kinds()).toEqual(["thread"])

    // another card's pencil: the sheep comes over to the card being edited, named in the
    // address, and nothing of what was said under the first one is left
    await clickInCard(page, SECOND, ".lucidicon-pencil")
    await page.waitForSelector(HINT, { timeout: 30_000 })
    await sleep(500)
    expect(await edited()).toContain(SECOND)
    expect(new URL(page.url()).searchParams.get("id")).toBe(String(dreamIds[1]))
    expect(await kinds()).toEqual(["hint"])
    expect(await bodyText(page)).not.toContain(PLACEHOLDER_READING)
    expect(await chatKeys(page)).toEqual([])
    // and it stays there when the edit is over
    await cancel()
    await sleep(500)
    const after = await sheepSpot(page)
    expect(after.on).toContain(SECOND)
    expect(after.sheep).toBe(1)
    expect(after.bubbles.map((bubble) => bubble.kind)).toEqual(["hint"])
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

  it("results that come back after a search without any get a new tip, not the one from before", async () => {
    // The list and the empty page's sheep each give tips. While a search finds nothing the
    // list has no card to say one on, and the other sheep may come round to the very tip the
    // list showed before: back with the results, that one must not show again right after it.
    // With chance pinned the picks are the same on every run
    const tab = await newPage(browser)
    const search = (words: string) =>
      tab.evaluate(
        (url) => (window as any).next.router.push(url),
        `/search?q=${encodeURIComponent(words)}`
      )
    const listSays = () =>
      tab.$eval(LIST_TIP, (bubble) => {
        const words = bubble.cloneNode(true) as HTMLElement
        words.querySelectorAll("[data-chat-box]").forEach((box) => box.remove())
        return words.textContent ?? ""
      })
    try {
      await tab.evaluateOnNewDocument(() => {
        Math.random = () => 0
      })
      await tab.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
      await waitForText(tab, SECOND)
      await tab.waitForSelector(LIST_TIP, { timeout: 30_000 })
      await sleep(500)
      const before = await listSays()
      // a search that finds nothing, without leaving the page: the empty page's sheep takes over
      await search(`${run} nothing like this`)
      await waitForText(tab, "No dreams matching your query.")
      await tab.waitForSelector(TIP, { timeout: 30_000 })
      await sleep(500)
      let last = await said(tab)
      for (let click = 0; click < 5 && last !== before; click++) {
        await clickSheep(tab)
        last = await said(tab)
      }
      expect(last, "the empty page's sheep came round to the list's old tip").toBe(before)
      // the results again
      await search(run)
      await waitForText(tab, SECOND)
      await tab.waitForSelector(LIST_TIP, { timeout: 30_000 })
      await sleep(500)
      expect(await listSays()).not.toBe(last)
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

// ---- the conversation ----------------------------------------------------------------------
// Opted in, the sheep's bubble has a chat box under its tip. What is typed there is answered in
// the bubble (text, and links our code wrote). A card's speech bubble button brings the sheep to
// that card and sends nothing; there the bubble offers "interpret this dream", which adds that
// interpretation to the chat. The conversation lives in the browser tab and belongs to the page
// it was started on, one per page, whichever card the sheep stands on: it survives a reload, and
// another page, ✕ and logout forget it. An answer that names one card of its own page takes the
// sheep there by itself.
const CHAT = "[data-chat-box]"
const FIELD = `${CHAT} input`
const SEND = `button[aria-label="${CHAT_LABELS.send}"]`
const FORGET = `button[aria-label="${CHAT_LABELS.forget}"]`
const THREAD = '[data-sheep-bubble="thread"]'
const SHEEPS = '[data-said-by="sheep"]'
const DALECOOPER = { email: "dalecooper@dreamingsheep.net", password: "Password_123" }

/** Types into the sheep's chat box and presses Enter. */
async function say(page: Page, text: string) {
  await page.waitForSelector(FIELD, { timeout: 30_000 })
  await page.focus(FIELD)
  await page.keyboard.type(text)
  await page.keyboard.press("Enter")
}

type Said = { by: string | null; text: string; links: string[] }
/** What the thread shows, in order: who said what, and the links under it by their words. */
function thread(page: Page): Promise<Said[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-said-by]")]
      .filter((message) => message.getBoundingClientRect().width > 0)
      .map((message) => ({
        by: message.getAttribute("data-said-by"),
        text: message.querySelector("[data-said]")?.textContent ?? "",
        // under it: a symbol linked inside the text is part of the text (`mentionsShown`)
        links: [...message.querySelectorAll("a:not([data-mention])")].map(
          (link) => link.textContent ?? ""
        ),
      }))
  )
}

/** The symbols the thread's last answer names inside its text: words, address, icon, link or not. */
function mentionsShown(
  page: Page
): Promise<{ words: string; href: string | null; icon: string | null }[]> {
  return page.evaluate(() => {
    const answers = [...document.querySelectorAll('[data-said-by="sheep"]')].filter(
      (message) => message.getBoundingClientRect().width > 0
    )
    const last = answers[answers.length - 1]
    return [...(last?.querySelectorAll("[data-said] [data-mention]") ?? [])].map((named) => ({
      words: named.textContent ?? "",
      href: named.getAttribute("href"),
      icon:
        [...(named.querySelector("span[aria-hidden]")?.classList ?? [])].find((name) =>
          name.startsWith("lucidicon-")
        ) ?? null,
    }))
  })
}

/**
 * What the last answer of the thread says went along with its message, besides the journal: the
 * page in view and the card, in the placeholder's own words (`sentAlong`, copy.ts).
 */
function sentWith(said: Said[]): string[] {
  const { text } = said[said.length - 1]!
  const at = text.indexOf("Sent along: ")
  if (at < 0) throw new Error(`no "Sent along" in: ${text}`)
  return text
    .slice(at + "Sent along: ".length, -1)
    .split("; ")
    .slice(2)
}

/** Waits until the thread holds this many answers of the sheep's and nothing is on its way. */
async function waitForAnswers(page: Page, answers: number) {
  await page.waitForFunction(
    (thread, sheeps, answers) =>
      !!document.querySelector(thread) && document.querySelectorAll(sheeps).length === answers,
    { timeout: 30_000 },
    THREAD,
    SHEEPS,
    answers
  )
  await sleep(300)
}

/** The typed messages the page sends from now on, as the server gets them. */
function typedMessages(page: Page): { bodies: any[]; stop: () => void } {
  const bodies: any[] = []
  const listener = (request: HTTPRequest) => {
    if (request.method() === "POST" && request.url().endsWith("/api/rpc/sayToElectricSheep"))
      bodies.push(JSON.parse(request.postData() ?? "{}").json)
  }
  page.on("request", listener)
  return { bodies, stop: () => page.off("request", listener) }
}

/** The conversations the tab's storage holds, by their keys. */
function chatKeys(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Object.keys(window.sessionStorage).filter((key) => key.startsWith("ds.chat."))
  )
}

function click(page: Page, selector: string) {
  return page.$eval(selector, (element) => (element as HTMLElement).click())
}

// the desktop account dropdown (the pages open at 1280px wide), then its Sign out entry. Signing
// out ends in a full load of the home page: that one is waited for, or the next `goto` would be
// cut short by it
async function signOut(page: Page) {
  await page.click('button[aria-label="Account of current user"]')
  await page.waitForSelector('[role="menu"]', { timeout: 10_000 })
  const landed = page
    .waitForNavigation({ waitUntil: "networkidle2", timeout: 60_000 })
    .catch(() => undefined)
  const clicked = await page.evaluate(() => {
    const item = [...document.querySelectorAll('[role="menuitem"]')].find(
      (candidate) => candidate.textContent?.trim() === "Sign out"
    )
    ;(item as HTMLElement | undefined)?.click()
    return !!item
  })
  if (!clicked) throw new Error("No Sign out entry in the account menu")
  await landed
  await page.waitForSelector('input[name="email"]', { timeout: 30_000 })
}

describe("a conversation in the sheep's bubble (placeholder mode)", () => {
  const stamp = Date.now()
  const run = `e2e-sheep-chat-${stamp}`
  // one word that both fixture dreams hold and nothing else in the journal does: the placeholder
  // answers every message with a search for its first word
  const token = `chatword${stamp}`
  const ONE = `${run} one`
  const TWO = `${run} two`
  const ASKED = `${token} where did it go?`
  let browser: Browser
  let page: Page
  let sheepBefore: boolean | undefined
  let day: { noon: Date; param: string } | undefined
  let me = 0
  const dreams: Record<string, number> = {}
  // the card the sheep is brought to, in the tests that follow one another
  let about = { title: "", id: 0 }

  const dayPath = () => `/dreams?date=${day!.param}`
  // A day nobody dreamt on, asked for: the first one of the fixtures' own year (they are in May)
  // that no test has opened yet. A day the tab has shown is in the device's snapshot, and comes
  // back at once on the next visit: no list of another day would be left on screen to wait with
  const emptyDaysSeen = new Set<string>()
  async function dayWithoutDreams(): Promise<string> {
    const year = Number(day!.param.slice(0, 4))
    const two = (n: number) => String(n).padStart(2, "0")
    for (let offset = 0; offset < 60; offset++) {
      const from = new Date(year, 0, 1 + offset)
      const to = new Date(year, 0, 2 + offset)
      const name = `${from.getFullYear()}-${two(from.getMonth() + 1)}-${two(from.getDate())}`
      if (emptyDaysSeen.has(name)) continue
      const found = await rpc(page, "getDreams", {
        where: { dreamAt: { gte: from.toISOString(), lt: to.toISOString() } },
        skip: 0,
        take: 1,
      })
      if (found.status !== 200) throw new Error(`getDreams: ${found.status}`)
      if (found.result.count === 0) {
        emptyDaysSeen.add(name)
        return name
      }
    }
    throw new Error("no day without dreams found")
  }
  // The list's own request is held back: whatever it showed last stays on screen meanwhile
  // (keepPreviousData), while the address already names the next day or the next search
  async function whileTheListWaits(url: string, then: () => Promise<void>) {
    const hold = (request: HTTPRequest) => {
      if (request.isInterceptResolutionHandled()) return
      if (request.method() === "POST" && request.url().endsWith("/api/rpc/getDreams")) return
      void request.continue()
    }
    await page.setRequestInterception(true)
    page.on("request", hold)
    try {
      await page.evaluate((url) => (window as any).next.router.push(url), url)
      await page.waitForFunction(
        (url) => window.location.pathname + window.location.search === url,
        { timeout: 30_000 },
        url
      )
      await sleep(500)
      await then()
    } finally {
      page.off("request", hold)
      await page.setRequestInterception(false)
    }
  }
  async function open(path: string, waitFor = CHAT) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(waitFor, { timeout: 30_000 })
    await sleep(500)
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    sheepBefore = await setCheckboxSetting(page, "electric-sheep", true)
    me = (await rpc(page, "getCurrentUser", null)).result.id
    // a day of its own, far from anyone's dreams
    for (let offset = 0; offset < 120 && !day; offset++) {
      const from = new Date(2015, 4, 10 + offset)
      const to = new Date(2015, 4, 11 + offset)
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
    for (const title of [ONE, TWO]) {
      const dream = await rpc(page, "createDream", {
        dreamAt: day.noon.toISOString(),
        title,
        description: `a field of clocks, each one a minute ahead of the last. ${token} was written on every dial.`,
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
        symbols: [],
      })
      if (dream.status !== 200) throw new Error(`createDream: ${dream.status}`)
      dreams[title] = dream.result.id
    }
  })
  afterAll(async () => {
    // tolerant on purpose: runs after a test failed midway, and rpc() never throws
    if (page) {
      await page.setOfflineMode(false).catch(() => undefined)
      const who = await rpc(page, "getCurrentUser", null)
      // a test that failed while someone else was logged in: back to the fixtures' owner
      if (who.result?.id !== me) {
        const client = await page.target().createCDPSession()
        await client.send("Network.clearBrowserCookies")
        await login(page)
      }
      const left = await rpc(page, "getDreams", { where: { title: { startsWith: run } } })
      const leftIds: number[] = (left.result?.dreams ?? []).map((d: { id: number }) => d.id)
      for (const id of new Set([...Object.values(dreams), ...leftIds]))
        await rpc(page, "deleteDream", { id })
      if (sheepBefore !== undefined) await setCheckboxSetting(page, "electric-sheep", sheepBefore)
    }
    await browser?.close()
  })

  it("opted in, the bubble has a chat box; opted out, it does not", async () => {
    // under a tip of the tour: a hand-written page, a list, an empty day
    for (const path of ["/faq", dayPath(), "/dreams?date=2001-01-01"]) {
      await open(path)
      expect(await visibleCount(page, CHAT), path).toBe(1)
      expect(await visibleCount(page, "[data-sheep-bubble]"), path).toBe(1)
      expect(await page.$eval(FIELD, (field) => (field as HTMLInputElement).maxLength)).toBe(
        MAX_MESSAGE_CHARS
      )
      // nothing said yet: nothing to forget, and no word about an AI
      expect(await page.$(FORGET), path).toBeNull()
      expect(await thread(page), path).toEqual([])
      expect(await page.evaluate(() => document.body.innerText)).not.toContain(BUBBLE_CAPTION)
    }
    // a visitor (a window of their own): the page's hardcoded sheep, and no box
    const context = await browser.createIncognitoBrowserContext()
    try {
      const visitor = await context.newPage()
      await visitor.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
      await visitor.waitForSelector(SAYS, { timeout: 30_000 })
      await sleep(1000)
      expect(await visitor.$(CHAT)).toBeNull()
    } finally {
      await context.close()
    }
    // opted out: the same sheep with its tips, and no box
    await setCheckboxSetting(page, "electric-sheep", false)
    try {
      for (const path of ["/faq", dayPath()]) {
        await open(path, "[data-sheep-bubble]")
        await sleep(500)
        expect(await page.$(CHAT), path).toBeNull()
        expect(await visibleCount(page, "[data-sheep-bubble]"), path).toBe(1)
      }
    } finally {
      await setCheckboxSetting(page, "electric-sheep", true)
    }
  })

  // the caption under an answer is italic, and the chat box is a field like every other: the
  // grey outline at rest, the cyan one on focus (maintainer, 2026-12-13)
  it("the caption that an AI said it is italic; the chat field gets the cyan border on focus", async () => {
    await open("/faq")
    if (!(await page.evaluate(() => document.body.innerText)).includes(BUBBLE_CAPTION)) {
      await say(page, ASKED)
      await waitForText(page, BUBBLE_CAPTION)
    }
    const caption = await page.evaluate((words) => {
      const element = [...document.querySelectorAll("[data-sheep-bubble] *")].find(
        (candidate) => candidate.textContent === words && candidate.children.length === 0
      )
      return element ? window.getComputedStyle(element).fontStyle : null
    }, BUBBLE_CAPTION)
    expect(caption).toBe("italic")
    const outline = () =>
      page.$eval(FIELD, (field) => {
        const frame = field.closest(".MuiOutlinedInput-root")
        const line = frame?.querySelector(".MuiOutlinedInput-notchedOutline")
        return line ? window.getComputedStyle(line).borderTopColor : null
      })
    // at rest: sending leaves the focus in the field
    await page.$eval(FIELD, (field) => (field as HTMLElement).blur())
    await sleep(300)
    expect(await outline()).toBe("rgba(0, 0, 0, 0.23)")
    await page.focus(FIELD)
    await sleep(300)
    expect(await outline()).toBe("rgb(0, 188, 212)") // cyan[500], the theme's focused field
    // the theme hides every outline's notch (src/styles/Theme.ts), which leaves the line 5px above
    // the field: on the bubble's grey that strip shows, so this field's line is on its own edge
    const [fieldTop, lineTop] = await page.$eval(FIELD, (field) => {
      const frame = field.closest(".MuiOutlinedInput-root")
      const line = frame?.querySelector(".MuiOutlinedInput-notchedOutline")
      return [frame?.getBoundingClientRect().top, line?.getBoundingClientRect().top]
    })
    expect(lineTop).toBeCloseTo(fieldTop as number, 1)
    // the next test starts from an empty thread on this page
    await click(page, FORGET)
    await page.waitForFunction(
      (caption) => !document.body.innerText.includes(caption),
      {},
      BUBBLE_CAPTION
    )
  })

  it("a typed question is answered in the bubble, with a link that says how many dreams it finds", async () => {
    await open("/faq")
    const sent = typedMessages(page)
    try {
      await say(page, ASKED)
      await waitForAnswers(page, 1)
      expect(await thread(page)).toEqual([
        { by: "you", text: ASKED, links: [] },
        {
          by: "sheep",
          text: expect.stringContaining(`${PLACEHOLDER_ANSWER} Sent along: `),
          links: [`Search: "${token}" · 2 dreams`],
        },
      ])
      // what went out: the words, the page's name, the browser's day and its time zone; no
      // card, nothing before, and of this page nothing in view (it shows nothing of the journal)
      expect(sent.bodies).toHaveLength(1)
      expect(sent.bodies[0]).toMatchObject({
        text: ASKED,
        history: [],
        page: "faq",
        about: null,
        view: {},
      })
      expect(sent.bodies[0].today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(sent.bodies[0].zone).toBe(
        await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)
      )
      expect(Object.keys(sent.bodies[0]).sort()).toEqual([
        "about",
        "history",
        "page",
        "text",
        "today",
        "view",
        "zone",
      ])
      // the journal went along, as on every page: the answer says so, and nothing of a page
      expect(sentWith(await thread(page))).toEqual([])
    } finally {
      sent.stop()
    }
    // the thread took the page's own line's place, in the one bubble, with the caption that an
    // AI said it and the box still under it, empty again, the ✕ beside it
    expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
    const text = await page.evaluate(() => document.body.innerText)
    expect(text).toContain(BUBBLE_CAPTION)
    expect(text).not.toContain(FAQ_SHEEP.before)
    expect(await visibleCount(page, CHAT)).toBe(1)
    expect(await page.$eval(FIELD, (field) => (field as HTMLInputElement).value)).toBe("")
    expect(await visibleCount(page, FORGET)).toBe(1)
  })

  // maintainer, 2026-12-11: "for every page jump show the last tip which lead there". The answer
  // whose link was followed is the first line of the chat on the page it leads to; the question
  // and whatever else was said stay behind, and the link itself is gone there: it leads here.
  it("following the link lands on Search with the filters set, and the answer comes along, without its link", async () => {
    const [, answer] = await thread(page)
    expect(answer!.links).toEqual([`Search: "${token}" · 2 dreams`])
    expect(await chatKeys(page)).toEqual([`ds.chat.${me}`])
    const sent = typedMessages(page)
    try {
      await click(page, `${SHEEPS} a`)
      await page.waitForFunction(
        (q) =>
          window.location.pathname === "/search" &&
          new URLSearchParams(window.location.search).get("q") === q,
        { timeout: 30_000 },
        token
      )
      await waitForText(page, ONE)
      await waitForText(page, TWO)
      await page.waitForSelector(THREAD, { timeout: 30_000 })
      await sleep(500)
      // the list's one sheep, at rest, with that answer in its bubble: no question above it, no
      // link under it, the box under it and the ✕ beside the box
      expect(await thread(page)).toEqual([{ by: "sheep", text: answer!.text, links: [] }])
      expect(await page.evaluate(() => document.body.innerText)).not.toContain(ASKED)
      expect(await page.$eval('input[name="q"]', (q) => (q as HTMLInputElement).value)).toBe(token)
      const spot = await sheepSpot(page)
      expect(spot.sheep).toBe(1)
      expect(spot.cards).toBe(2)
      expect(spot.bubbles.map((bubble) => bubble.kind)).toEqual(["thread"])
      expect(await visibleCount(page, CHAT)).toBe(1)
      expect(await visibleCount(page, FORGET)).toBe(1)
      // it is this page's chat now, in the tab's storage too: a reload keeps it
      const stored = await page.evaluate(
        (key) => JSON.parse(window.sessionStorage.getItem(key) ?? "null"),
        `ds.chat.${me}`
      )
      expect(stored.page).toBe("/search")
      expect(stored.messages).toHaveLength(1)
      await page.reload({ waitUntil: "networkidle2" })
      await page.waitForSelector(THREAD, { timeout: 30_000 })
      await sleep(500)
      expect(await thread(page)).toEqual([{ by: "sheep", text: answer!.text, links: [] }])
      // a link is a link: nothing was asked again
      expect(sent.bodies).toEqual([])
      // what is typed here goes out with that answer as what was said before
      await say(page, `${token} and here?`)
      await waitForAnswers(page, 2)
      expect(sent.bodies).toHaveLength(1)
      expect(sent.bodies[0].page).toBe("search")
      // with the label of the link it came by (round 2 of the persona run, 2026-12-12), which
      // was a click, not a move of its own: no `moved`
      expect(sent.bodies[0].history).toEqual([
        {
          from: "sheep",
          text: answer!.text,
          links: [`Search: "${token}" · 2 dreams`],
        },
      ])
      // Back is another way to another page: the chat it left there is gone, and so is this one
      await page.goBack()
      await page.waitForFunction(() => window.location.pathname === "/faq", { timeout: 30_000 })
      await page.waitForSelector(CHAT, { timeout: 30_000 })
      await sleep(500)
      expect(await thread(page)).toEqual([])
      expect(await page.evaluate(() => document.body.innerText)).not.toContain(ASKED)
      expect(await chatKeys(page)).toEqual([])
      await page.goForward()
      await waitForText(page, ONE)
      await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
      await sleep(500)
      expect(await thread(page)).toEqual([])
    } finally {
      sent.stop()
    }
  })

  // Settings is the one page where nothing comes along: its sheep says what the cards are for
  it("a link to Settings is followed without the answer: there the sheep says what the card is for", async () => {
    const body = JSON.stringify({
      json: {
        result: {
          ok: true,
          text: "Change password is a card on the Settings page.",
          links: [
            {
              href: { pathname: "/settings", query: { id: "change-password" } },
              label: "Settings: Change password",
            },
          ],
        },
      },
    })
    try {
      await open("/faq")
      const stop = await fakeRpc(page, "sayToElectricSheep", body)
      try {
        await say(page, "how do i change my password?")
        await waitForAnswers(page, 1)
      } finally {
        await stop()
      }
      expect((await thread(page))[1]!.links).toEqual(["Settings: Change password"])
      await click(page, `${SHEEPS} a`)
      await page.waitForFunction(() => window.location.pathname === "/settings", {
        timeout: 30_000,
      })
      await page.waitForSelector(TIP, { timeout: 30_000 })
      await sleep(1000)
      expect(await thread(page)).toEqual([])
      expect(await said(page)).toBe(tipText(SETTINGS_HELP["change-password"]))
      expect(await chatKeys(page)).toEqual([])
    } finally {
      await open(`/search?q=${token}`, LIST_TIP)
    }
  })

  // The page read its address when it arrived, and a link to Stats clicked on Stats mounts
  // nothing: the range it names was not applied (maintainer, 2026-12-11: "it seems a bug")
  it("a link to Stats under an answer on Stats sets the range it names, and is gone once the page shows it", async () => {
    const RANGE = "[data-range-toggle]"
    const pressed = () =>
      page.$$eval(`${RANGE} button[aria-pressed="true"]`, (buttons) =>
        buttons.map((button) => button.getAttribute("value"))
      )
    const body = JSON.stringify({
      json: {
        result: {
          ok: true,
          text: "Last week is on the charts.",
          links: [
            { href: { pathname: "/stats", query: { range: "week" } }, label: "Stats: last week" },
          ],
        },
      },
    })
    try {
      await open("/stats?range=all")
      expect(await pressed()).toEqual(["all"])
      const stop = await fakeRpc(page, "sayToElectricSheep", body)
      try {
        await say(page, "how was last week?")
        await waitForAnswers(page, 1)
      } finally {
        await stop()
      }
      expect((await thread(page))[1]!.links).toEqual(["Stats: last week"])
      await click(page, `${SHEEPS} a`)
      await page.waitForFunction(() => window.location.search.includes("range=week"), {
        timeout: 30_000,
      })
      await page.waitForFunction(
        (range) =>
          document.querySelector(`${range} button[aria-pressed="true"]`)?.getAttribute("value") ===
          "week",
        { timeout: 30_000 },
        RANGE
      )
      await sleep(500)
      // the same page: the chat is still its own, whole, and the link that leads here is gone
      const after = await thread(page)
      expect(after.map((said) => said.by)).toEqual(["you", "sheep"])
      expect(after[1]!.links).toEqual([])
    } finally {
      await open(`/search?q=${token}`, LIST_TIP)
    }
  })

  it("any way to another page ends the chat: a link of the menu, an address typed, with an answer still on its way too", async () => {
    // a link of the app's own menu
    await open("/faq")
    await say(page, "something for this page only")
    await waitForAnswers(page, 1)
    await click(page, 'a[href="/symbols"]')
    await page.waitForFunction(() => window.location.pathname === "/symbols", { timeout: 30_000 })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(500)
    expect(await thread(page)).toEqual([])
    expect(await page.$(FORGET)).toBeNull()
    expect(await chatKeys(page)).toEqual([])
    // an address typed (a full load): the tab's storage still held it, and it is not this page's
    await open("/faq")
    await say(page, "once more, for this page only")
    await waitForAnswers(page, 1)
    expect(await chatKeys(page)).toEqual([`ds.chat.${me}`])
    await open("/privacy-policy")
    expect(await thread(page)).toEqual([])
    expect(await chatKeys(page)).toEqual([])
    // a page without the tour forgets it all the same (an address that is no page: its sheep
    // only shows the way back, a hardcoded line with no chat box)
    await open("/faq")
    await say(page, "and once more, for this page only")
    await waitForAnswers(page, 1)
    expect(await chatKeys(page)).toEqual([`ds.chat.${me}`])
    await page.goto(`${BASE}/no-such-page-${stamp}`, { waitUntil: "networkidle2" })
    await sleep(1000)
    expect(await visibleCount(page, "[data-electric-sheep]")).toBe(1)
    expect(await page.$("[data-chat-box]")).toBeNull()
    expect(await page.$("[data-sheep-tip]")).toBeNull()
    expect(await thread(page)).toEqual([])
    expect(await chatKeys(page)).toEqual([])
    await open("/faq")
    expect(await thread(page)).toEqual([])
    await open("/privacy-policy")
    // an answer still on its way when the page is left is nobody's: it shows on no page
    const hold = (request: HTTPRequest) => {
      if (request.isInterceptResolutionHandled()) return
      if (request.method() === "POST" && request.url().endsWith("/api/rpc/sayToElectricSheep"))
        setTimeout(() => void request.continue().catch(() => undefined), 2500)
      else void request.continue()
    }
    await page.setRequestInterception(true)
    page.on("request", hold)
    try {
      await say(page, "an answer nobody waits for")
      await page.waitForSelector('[data-sheep-bubble="waiting"]', { timeout: 30_000 })
      await click(page, 'a[href="/symbols"]')
      await page.waitForFunction(() => window.location.pathname === "/symbols", {
        timeout: 30_000,
      })
      await sleep(4000)
    } finally {
      page.off("request", hold)
      await page.setRequestInterception(false)
    }
    expect(await thread(page)).toEqual([])
    expect(await visibleCount(page, '[data-sheep-bubble="waiting"]')).toBe(0)
    expect(await chatKeys(page)).toEqual([])
    await page.goBack()
    await page.waitForFunction(() => window.location.pathname === "/privacy-policy", {
      timeout: 30_000,
    })
    await page.waitForSelector(CHAT, { timeout: 30_000 })
    await sleep(500)
    expect(await thread(page)).toEqual([])
    // back where the next test starts: the search results of the test before
    await open(`/search?q=${token}`, LIST_TIP)
  })

  it("an answer that names one card of its own page takes the sheep there, with the chat; any other link waits for a click", async () => {
    const answer = (...links: { pathname: string; query?: Record<string, string> }[]) =>
      JSON.stringify({
        json: {
          result: {
            ok: true,
            text: "it is on that card.",
            links: links.map((href) => ({ href, label: `to ${href.query?.id ?? href.pathname}` })),
          },
        },
      })
    const card = (page: string, id: string) => ({ pathname: `/${page}`, query: { id } })
    const expanded = () =>
      page.$$eval("[data-card-expanded]", (cards) =>
        cards.map((card) => card.getAttribute("data-card-id"))
      )
    const address = () => page.evaluate(() => window.location.pathname + window.location.search)
    const ask = async (body: string, text: string, answers: number) => {
      const stop = await fakeRpc(page, "sayToElectricSheep", body)
      try {
        await say(page, text)
        await waitForAnswers(page, answers)
        await sleep(800)
      } finally {
        await stop()
      }
    }
    try {
      await open("/privacy-policy")
      const steps = await page.evaluate(() => window.history.length)
      // at rest the sheep's own card is the expanded one
      expect(await expanded()).toEqual(["contact"])

      // one card of this page: the sheep is under it, the card is the expanded one, and the
      // conversation came along. In place: no step in the browser's history
      await ask(answer(card("privacy-policy", "international-transfers")), "transfers?", 1)
      expect(await address()).toBe("/privacy-policy?id=international-transfers")
      expect(await expanded()).toEqual(["international-transfers"])
      expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
      expect(await above(page)).toBe("international-transfers")
      expect((await thread(page)).map((said) => said.by)).toEqual(["you", "sheep"])
      expect(await page.evaluate(() => window.history.length)).toBe(steps)
      // the sheep is on that card already: a link to it would lead here, and is left out
      expect((await thread(page))[1]!.links).toEqual([])

      // the next answer names another card of the page: on it goes
      await ask(answer(card("privacy-policy", "cookies")), "and cookies?", 2)
      expect(await address()).toBe("/privacy-policy?id=cookies")
      expect(await above(page)).toBe("cookies")
      expect(await thread(page)).toHaveLength(4)
      // the card it left is a place to go again, the one it is on is not
      expect((await thread(page)).map((said) => said.links)).toEqual([
        [],
        ["to international-transfers"],
        [],
        [],
      ])

      // a card of another page is a link to click: the sheep stays, and so does the chat
      await ask(answer(card("terms-of-service", "acceptable-use")), "and the terms?", 3)
      expect(await address()).toBe("/privacy-policy?id=cookies")
      expect((await thread(page))[5]!.links).toEqual(["to acceptable-use"])
      // two cards of this page: no one place is the answer
      await ask(
        answer(card("privacy-policy", "security"), card("privacy-policy", "contact")),
        "both?",
        4
      )
      expect(await address()).toBe("/privacy-policy?id=cookies")
      // a place that is no card (the page itself, a search)
      await ask(answer({ pathname: "/privacy-policy" }), "the page?", 5)
      expect(await address()).toBe("/privacy-policy?id=cookies")
      expect(await thread(page)).toHaveLength(10)
      // this very page is nowhere to go
      expect((await thread(page))[9]!.links).toEqual([])
    } finally {
      // back where the next test starts: the search results, and no chat
      await open(`/search?q=${token}`, LIST_TIP)
    }
  })

  it("a card's speech bubble button only brings the sheep; the link in its bubble asks, by the card's id", async () => {
    // the search results from above, a tip under the resting sheep
    const resting = await sheepSpot(page)
    const title = resting.on!.includes(ONE) ? TWO : ONE
    about = { title, id: dreams[title]! }
    const asked: unknown[] = []
    const listener = (request: HTTPRequest) => {
      if (request.method() === "POST" && request.url().endsWith("/api/rpc/interpretDream"))
        asked.push(JSON.parse(request.postData() ?? "{}").json)
    }
    const typed = typedMessages(page)
    page.on("request", listener)
    try {
      await bringSheep(page, about.title)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      await sleep(800)
      // the sheep is there, offering, and not a word went to the server for it
      expect((await sheepSpot(page)).bubbles.map((bubble) => bubble.kind)).toEqual(["hint"])
      expect(asked).toEqual([])
      expect(typed.bodies).toEqual([])
      expect(await thread(page)).toEqual([])
      expect(await chatKeys(page)).toEqual([])
      await click(page, INTERPRET)
      await waitForAnswers(page, 1)
    } finally {
      page.off("request", listener)
      typed.stop()
    }
    // nothing was typed: the interpretation is the first thing said
    expect(await thread(page)).toEqual([{ by: "sheep", text: PLACEHOLDER_READING, links: [] }])
    // the card is named by its id and nothing else
    expect(asked).toEqual([{ id: about.id }])
    const spot = await sheepSpot(page)
    expect(spot.sheep).toBe(1)
    expect(spot.on).toContain(about.title)
    expect(spot.bubbles.map((bubble) => bubble.kind)).toEqual(["thread"])
    expect(await visibleCount(page, CHAT)).toBe(1)
  })

  it("what is typed after it goes out with that card, and with what the page shows", async () => {
    const sent = typedMessages(page)
    // the results in view, newest first, as Search lists them
    const onScreen = [dreams[TWO]!, dreams[ONE]!]
    try {
      await say(page, "and the door?")
      await waitForAnswers(page, 2)
      expect(sent.bodies).toHaveLength(1)
      expect(sent.bodies[0]).toMatchObject({
        text: "and the door?",
        page: "search",
        about: { kind: "dream", id: about.id },
        history: [{ from: "sheep", text: PLACEHOLDER_READING }],
        // by name only: the card the sheep stands on, the cards in view, the filters in use
        view: {
          card: { kind: "dream", id: about.id },
          dreams: onScreen,
          search: { q: token, range: "all", bounds: null },
        },
      })
      // not a word of a dream leaves the browser: the server reads the rows
      expect(JSON.stringify(sent.bodies[0].view)).not.toMatch(/clocks|dial|e2e-sheep-chat/)
      expect(sentWith(await thread(page))).toEqual([
        "the Search page: 2 dreams found, 2 on screen",
        "the dream you brought me to",
      ])
      // the sheep stays on the card it was brought to
      expect((await sheepSpot(page)).on).toContain(about.title)
      // ✕ leaves it there too: what is typed next is still about that card, with nothing of
      // the forgotten chat
      await click(page, FORGET)
      await page.waitForSelector(HINT, { timeout: 30_000 })
      expect((await sheepSpot(page)).on).toContain(about.title)
      await say(page, "still here?")
      await waitForAnswers(page, 1)
      expect(sent.bodies).toHaveLength(2)
      expect(sent.bodies[1]).toMatchObject({
        text: "still here?",
        about: { kind: "dream", id: about.id },
        history: [],
      })
      // At rest (the page opened with no card in its address) what is typed is about no card,
      // and the card the sheep rests on goes along as what it is, the card in front of whoever
      // types
      await click(page, FORGET)
      await open(`/search?q=${token}`, LIST_TIP)
      const resting = await sheepSpot(page)
      expect(resting.sheep).toBe(1)
      const restsOn = resting.on!.includes(ONE) ? dreams[ONE]! : dreams[TWO]!
      await say(page, "hello there")
      await waitForAnswers(page, 1)
      expect(sent.bodies).toHaveLength(3)
      expect(sent.bodies[2]).toMatchObject({
        text: "hello there",
        page: "search",
        about: null,
        history: [],
        view: { card: { kind: "dream", id: restsOn }, dreams: onScreen },
      })
      expect(sentWith(await thread(page))).toEqual([
        "the Search page: 2 dreams found, 2 on screen",
        "the dream I stand on",
      ])
    } finally {
      sent.stop()
    }
  })

  it("✕ forgets the chat and brings a tip back; a reload keeps the chat; logout forgets it", async () => {
    // "hello there" and its answer, from above
    const before = await thread(page)
    expect(before.map((said) => said.by)).toEqual(["you", "sheep"])
    expect(await chatKeys(page)).toEqual([`ds.chat.${me}`])
    const sent = typedMessages(page)
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await waitForAnswers(page, 1)
      expect(await thread(page)).toEqual(before)
      expect(sent.bodies).toEqual([])
    } finally {
      sent.stop()
    }
    // ✕: the tip is back, and nothing is left in the tab
    await click(page, FORGET)
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    expect(await thread(page)).toEqual([])
    expect(await page.$(FORGET)).toBeNull()
    expect(await chatKeys(page)).toEqual([])
    expect(await page.evaluate(() => document.body.innerText)).not.toContain(BUBBLE_CAPTION)
    await page.reload({ waitUntil: "networkidle2" })
    await page.waitForSelector(LIST_TIP, { timeout: 30_000 })
    await sleep(500)
    expect(await thread(page)).toEqual([])
    // logout forgets what is there
    await say(page, "one more thing")
    await waitForAnswers(page, 1)
    expect(await chatKeys(page)).toEqual([`ds.chat.${me}`])
    await signOut(page)
    expect(await chatKeys(page)).toEqual([])
    await login(page)
    await open("/faq")
    expect(await thread(page)).toEqual([])
    expect(await page.evaluate(() => document.body.innerText)).not.toContain("one more thing")
  })

  // Every text about the chat says it lasts "until you go to another page", and that it
  // survives a reload. So a reload is the one way a stored conversation is taken up again: the
  // browser's Back from somewhere else is arriving. (The page's own address typed again is a
  // reload, in the browser's own words.)
  it("back from another site the chat starts over; a reload keeps it", async () => {
    await open("/faq")
    await say(page, "before i leave the site")
    await waitForAnswers(page, 1)
    expect(await chatKeys(page)).toEqual([`ds.chat.${me}`])
    // off the site in the same tab, and back by the browser's Back
    await page.goto("about:blank")
    await page.goBack({ waitUntil: "networkidle2" })
    await page.waitForSelector(CHAT, { timeout: 30_000 })
    await sleep(500)
    expect(new URL(page.url()).pathname).toBe("/faq")
    expect(await thread(page)).toEqual([])
    expect(await page.$(FORGET)).toBeNull()
    expect(await chatKeys(page)).toEqual([])
    // a reload is the one that keeps it
    await say(page, "before a reload")
    await waitForAnswers(page, 1)
    await page.reload({ waitUntil: "networkidle2" })
    await waitForAnswers(page, 1)
    expect((await thread(page))[0]).toMatchObject({ by: "you", text: "before a reload" })
    // A page the browser had kept whole (its back/forward cache) is not loaded at all on Back:
    // the chat is still in memory, and is forgotten when the page is shown again. A browser
    // under automation keeps no page that way, so its word for it ("persisted") is said by hand
    const shown = (persisted: boolean) =>
      page.evaluate(
        (persisted) =>
          void window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted })),
        persisted
      )
    await shown(false)
    await sleep(500)
    expect(await thread(page)).toHaveLength(2)
    await shown(true)
    await sleep(500)
    expect(await thread(page)).toEqual([])
    expect(await page.$(FORGET)).toBeNull()
    expect(await chatKeys(page)).toEqual([])
  })

  it("another user logging in on the same tab sees a tip, never the first one's messages", async () => {
    const secret = `${token} only the first one said this`
    await open("/faq")
    await say(page, secret)
    await waitForAnswers(page, 1)
    expect(await chatKeys(page)).toEqual([`ds.chat.${me}`])
    // the session ends without its logout (the cookies go), and someone else logs in on the tab
    const client = await page.target().createCDPSession()
    await client.send("Network.clearBrowserCookies")
    await login(page, DALECOOPER)
    let theirs: boolean | undefined
    try {
      theirs = await setCheckboxSetting(page, "electric-sheep", true)
      for (const path of ["/faq", "/dreams?date=2001-01-01"]) {
        await open(path)
        expect(await thread(page), path).toEqual([])
        expect(await page.$(FORGET), path).toBeNull()
        expect(await page.evaluate(() => document.body.innerText)).not.toContain(secret)
      }
      // nor is it waiting in the tab for the first one to come back
      expect(await chatKeys(page)).toEqual([])
    } finally {
      if (theirs !== undefined) await setCheckboxSetting(page, "electric-sheep", theirs)
      await signOut(page)
      await login(page)
    }
    await open("/faq")
    expect(await thread(page)).toEqual([])
  })

  it("nothing is sent for an empty message, and a long one is cut at MAX_MESSAGE_CHARS", async () => {
    await open("/faq")
    const sent = typedMessages(page)
    try {
      // nothing typed, then only spaces: Enter and the button send nothing
      await page.focus(FIELD)
      await page.keyboard.press("Enter")
      await say(page, "   ")
      await click(page, SEND)
      await sleep(800)
      expect(sent.bodies).toEqual([])
      expect(await thread(page)).toEqual([])
      // a text longer than the field takes (it got in some other way than typing) is cut where it
      // is sent, and half an emoji at the cut is dropped
      const kept = "a".repeat(MAX_MESSAGE_CHARS - 1)
      await page.$eval(
        FIELD,
        (field, value) => {
          const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
          set.call(field, value)
          field.dispatchEvent(new Event("input", { bubbles: true }))
        },
        `${kept}🐑${"b".repeat(200)}`
      )
      await page.focus(FIELD)
      await page.keyboard.press("Enter")
      await waitForAnswers(page, 1)
      expect(sent.bodies).toHaveLength(1)
      expect(sent.bodies[0].text).toBe(kept)
      expect((await thread(page))[0]).toEqual({ by: "you", text: kept, links: [] })
    } finally {
      sent.stop()
    }
    await click(page, FORGET)
  })

  it("of a long conversation the last ten exchanges go along, and the bubble scrolls inside itself", async () => {
    const messages: unknown[] = []
    for (let n = 1; n <= MAX_EXCHANGES + 2; n++) {
      messages.push({ from: "you", text: `question ${n}` })
      messages.push({ from: "sheep", text: `answer ${n}`, links: [], note: null })
    }
    await open("/faq")
    await page.evaluate(
      (key, value) => window.sessionStorage.setItem(key, value),
      `ds.chat.${me}`,
      JSON.stringify({ v: 3, page: "/faq", messages })
    )
    await page.reload({ waitUntil: "networkidle2" })
    await waitForAnswers(page, MAX_EXCHANGES + 2)
    const sent = typedMessages(page)
    try {
      await say(page, "question 13")
      await waitForAnswers(page, MAX_EXCHANGES + 3)
      expect(sent.bodies).toHaveLength(1)
      const { history } = sent.bodies[0]
      expect(history).toHaveLength(2 * MAX_EXCHANGES)
      expect(history[0]).toEqual({ from: "you", text: "question 3" })
      expect(history[history.length - 1]).toEqual({ from: "sheep", text: "answer 12" })
    } finally {
      sent.stop()
    }
    // the messages scroll in a box no taller than half the window, the newest one in view, and
    // the chat box stays under it
    const box = await page.$eval("[data-sheep-thread]", (element) => ({
      height: element.clientHeight,
      scrolls: element.scrollHeight > element.clientHeight,
      atEnd: element.scrollTop + element.clientHeight >= element.scrollHeight - 2,
    }))
    expect(box.height).toBeLessThanOrEqual(451) // half of the 900px window
    expect(box.scrolls).toBe(true)
    expect(box.atEnd).toBe(true)
    expect(await visibleCount(page, CHAT)).toBe(1)
    await click(page, FORGET)
  })

  // Below md the bubble grows with the conversation: a box that scrolls inside a page that
  // scrolls is two scrollbars under one thumb (maintainer, 2026-12-10)
  it("on a phone the whole conversation shows and the bubble grows: nothing scrolls inside it", async () => {
    const messages: unknown[] = []
    for (let n = 1; n <= MAX_EXCHANGES + 2; n++) {
      messages.push({ from: "you", text: `question ${n}` })
      messages.push({ from: "sheep", text: `answer ${n}`, links: [], note: null })
    }
    await open("/faq")
    await page.evaluate(
      (key, value) => window.sessionStorage.setItem(key, value),
      `ds.chat.${me}`,
      JSON.stringify({ v: 3, page: "/faq", messages })
    )
    await page.setViewport({ width: 375, height: 700 })
    try {
      await page.reload({ waitUntil: "networkidle2" })
      await waitForAnswers(page, MAX_EXCHANGES + 2)
      const box = await page.$eval("[data-sheep-thread]", (element) => ({
        height: element.clientHeight,
        scrolls: element.scrollHeight > element.clientHeight + 1,
        overflow: getComputedStyle(element).overflowY,
      }))
      expect(box.scrolls).toBe(false)
      expect(box.overflow).toBe("visible")
      expect(box.height).toBeGreaterThan(350) // taller than half of the 700px window
      // every message is in the page, and the chat box is under the last one
      expect(await thread(page)).toHaveLength(2 * (MAX_EXCHANGES + 2))
      expect(await visibleCount(page, CHAT)).toBe(1)
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
    await click(page, FORGET)
  })

  it("what the sheep said is shown as text, never as markup", async () => {
    const markup =
      '<b>bold</b> <img src="x" onerror="window.__sheepMarkup = 1"> [a](https://example.com)'
    await open("/faq")
    await page.evaluate(
      (key, value) => window.sessionStorage.setItem(key, value),
      `ds.chat.${me}`,
      JSON.stringify({
        v: 3,
        page: "/faq",
        messages: [
          { from: "you", text: markup },
          { from: "sheep", text: markup, links: [], note: markup },
        ],
      })
    )
    await page.reload({ waitUntil: "networkidle2" })
    await waitForAnswers(page, 1)
    expect((await thread(page)).map((said) => said.text)).toEqual([markup, markup])
    expect(
      await page.$eval(
        "[data-sheep-bubble]",
        (bubble) => bubble.querySelectorAll("b, img, a").length
      )
    ).toBe(0)
    expect(await page.evaluate(() => (window as any).__sheepMarkup)).toBeUndefined()
    await click(page, FORGET)
  })

  it("nothing the sheep said is in the page after a reload from another tab's session", async () => {
    // an interpretation of a dream, in this tab
    await open(dayPath())
    await interpret(page, ONE)
    await waitForAnswers(page, 1)
    expect(await thread(page)).toEqual([{ by: "sheep", text: PLACEHOLDER_READING, links: [] }])
    // another tab of the same browser: the same session, and a memory of its own
    const tab = await newPage(browser)
    try {
      await tab.goto(`${BASE}${dayPath()}`, { waitUntil: "networkidle2" })
      await tab.waitForSelector(LIST_TIP, { timeout: 30_000 })
      await sleep(500)
      expect(await thread(tab)).toEqual([])
      const text = await tab.evaluate(() => document.body.innerText)
      expect(text).not.toContain(PLACEHOLDER_READING)
      expect(text).not.toContain(BUBBLE_CAPTION)
      // and the server has nothing to give: the dream's row carries no interpretation
      const list = await rpc(tab, "getDreams", { where: { id: dreams[ONE] }, skip: 0, take: 1 })
      expect(list.result.dreams).toHaveLength(1)
      expect(list.result.dreams[0]).not.toHaveProperty("interpretation")
    } finally {
      await tab.close()
    }
    // this tab still has it
    expect(await thread(page)).toHaveLength(1)
    await click(page, FORGET)
  })

  it("a reload before an interpretation came leaves no conversation: the sheep is on its card, offering again", async () => {
    await open(dayPath())
    // the answer never comes: the request is held in the browser
    const hold = (request: HTTPRequest) => {
      if (request.isInterceptResolutionHandled()) return
      if (request.method() === "POST" && request.url().endsWith("/api/rpc/interpretDream")) return
      void request.continue()
    }
    await page.setRequestInterception(true)
    page.on("request", hold)
    try {
      await interpret(page, ONE)
      await page.waitForSelector('[data-sheep-bubble="waiting"]', { timeout: 30_000 })
      // nothing was said yet, so nothing is kept
      expect(await chatKeys(page)).toEqual([])
      await page.reload({ waitUntil: "networkidle2" })
    } finally {
      page.off("request", hold)
      await page.setRequestInterception(false)
    }
    // the address still names the card: the sheep is there, with its offer and no shrug
    await page.waitForSelector(HINT, { timeout: 30_000 })
    await sleep(500)
    expect((await sheepSpot(page)).on).toContain(ONE)
    expect(await thread(page)).toEqual([])
    expect(await page.$(FORGET)).toBeNull()
    const sent = typedMessages(page)
    try {
      await say(page, "hello after a reload")
      await waitForAnswers(page, 1)
      expect(sent.bodies).toHaveLength(1)
      // about the card it stands on, and with nothing of what was asked before the reload
      expect(sent.bodies[0]).toMatchObject({
        text: "hello after a reload",
        about: { kind: "dream", id: dreams[ONE] },
        history: [],
      })
    } finally {
      sent.stop()
    }
    await click(page, FORGET)
  })

  it("a reload before a typed question's answer came takes the question back: no shrug, nothing asked again", async () => {
    await open("/faq")
    await say(page, "first things first")
    await waitForAnswers(page, 1)
    const before = await thread(page)
    const hold = (request: HTTPRequest) => {
      if (request.isInterceptResolutionHandled()) return
      if (request.method() === "POST" && request.url().endsWith("/api/rpc/sayToElectricSheep"))
        return
      void request.continue()
    }
    const sent = typedMessages(page)
    await page.setRequestInterception(true)
    page.on("request", hold)
    try {
      await say(page, "and this one never gets its answer")
      await page.waitForSelector('[data-sheep-bubble="waiting"]', { timeout: 30_000 })
      expect(sent.bodies).toHaveLength(1)
      await page.reload({ waitUntil: "networkidle2" })
    } finally {
      page.off("request", hold)
      await page.setRequestInterception(false)
    }
    await waitForAnswers(page, 1)
    await sleep(500)
    // what was said and answered is there; the question the reload cut is not, and no shrug
    expect(await thread(page)).toEqual(before)
    expect(await page.evaluate(() => document.body.innerText)).not.toContain(
      "never gets its answer"
    )
    await sleep(1500)
    expect(sent.bodies).toHaveLength(1)
    sent.stop()
    await click(page, FORGET)
  })

  // ---- offline, and the edges ---------------------------------------------------------------

  it("offline there is no chat box and no thread anywhere; back online the conversation is there again", async () => {
    // a hand-written page: its own hardcoded line stays (it is page content), the chat goes
    await open("/faq")
    await say(page, "are you there?")
    await waitForAnswers(page, 1)
    const before = await thread(page)
    expect(before.map((said) => said.by)).toEqual(["you", "sheep"])
    const sent = typedMessages(page)
    try {
      await page.setOfflineMode(true)
      try {
        await page.waitForFunction(
          (chat) => !document.querySelector(chat),
          { timeout: 30_000 },
          CHAT
        )
        await page.waitForSelector(SAYS, { timeout: 30_000 })
        expect(await thread(page)).toEqual([])
        expect(await page.$("[data-sheep-thread]")).toBeNull()
        expect(await page.$(FORGET)).toBeNull()
        expect(await visibleCount(page, "[data-sheep-bubble]")).toBe(1)
        expect(await said(page, SAYS)).toBe(aroundIconText(FAQ_SHEEP))
        const text = await page.evaluate(() => document.body.innerText)
        expect(text).not.toContain("are you there?")
        expect(text).not.toContain(PLACEHOLDER_ANSWER)
        expect(text).not.toContain(BUBBLE_CAPTION)
      } finally {
        await page.setOfflineMode(false)
      }
      await waitForAnswers(page, 1)
      expect(await thread(page)).toEqual(before)
      expect(await visibleCount(page, CHAT)).toBe(1)

      // a list (another page, so a conversation of its own): no sheep at all offline, and the
      // conversation under it again with the connection
      await open(dayPath())
      await say(page, "and on a list?")
      await waitForAnswers(page, 1)
      const listed = await thread(page)
      expect(listed.map((said) => said.by)).toEqual(["you", "sheep"])
      expect((await sheepSpot(page)).bubbles.map((bubble) => bubble.kind)).toEqual(["thread"])
      await page.setOfflineMode(true)
      try {
        await page.waitForFunction(() => !document.querySelector("[data-electric-sheep]"), {
          timeout: 30_000,
        })
        expect(await page.$$eval("[data-sheep-bubble]", (list) => list.length)).toBe(0)
        expect(await page.$(CHAT)).toBeNull()
        expect(await thread(page)).toEqual([])
        // nor a button on a card to bring it with, nor a link to ask with
        expect(await page.$(CALL)).toBeNull()
        expect(await page.$(INTERPRET)).toBeNull()
      } finally {
        await page.setOfflineMode(false)
      }
      await waitForAnswers(page, 1)
      expect(await thread(page)).toEqual(listed)
      expect((await sheepSpot(page)).sheep).toBe(1)
      // coming and going asked nothing: the one question typed on the list is all that went out
      expect(sent.bodies.map((body) => body.text)).toEqual(["and on a list?"])
    } finally {
      sent.stop()
    }
    await click(page, FORGET)

    // a visitor's public page keeps its hardcoded sheep offline, as before
    const context = await browser.createIncognitoBrowserContext()
    try {
      const visitor = await context.newPage()
      await visitor.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
      await visitor.waitForSelector(SAYS, { timeout: 30_000 })
      await visitor.setOfflineMode(true)
      await sleep(1000)
      expect(await visibleCount(visitor, SAYS)).toBe(1)
      expect(await said(visitor, SAYS)).toBe(aroundIconText(FAQ_SHEEP))
      expect(await visitor.$(CHAT)).toBeNull()
    } finally {
      await context.close()
    }
  })

  it("a message sent in the instant the connection drops goes nowhere, then or on reconnect", async () => {
    await open("/faq")
    const sent = typedMessages(page)
    try {
      // The instant itself: the browser knows the connection is gone and the page has not drawn
      // itself without the box yet (it does within a few milliseconds, so the press and the drop
      // are made one step here: the browser says "offline" to whoever asks during the press).
      await page.focus(FIELD)
      await page.keyboard.type("into the void")
      const pressed = await page.evaluate((chat) => {
        const form = document.querySelector(chat) as HTMLFormElement
        const field = form.querySelector("input") as HTMLInputElement
        Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false })
        try {
          form.requestSubmit()
          return { online: navigator.onLine, field: field.value }
        } finally {
          delete (navigator as any).onLine
        }
      }, CHAT)
      // nothing went out, and what was typed is still in the field
      expect(pressed).toEqual({ online: false, field: "into the void" })
      expect(await page.evaluate(() => navigator.onLine)).toBe(true)
      await sleep(500)
      expect(await thread(page)).toEqual([])
      expect(await chatKeys(page)).toEqual([])
      // the connection really goes, and comes back: nothing was waiting to be sent
      await page.setOfflineMode(true)
      try {
        await page.waitForFunction(
          (chat) => !document.querySelector(chat),
          { timeout: 30_000 },
          CHAT
        )
      } finally {
        await page.setOfflineMode(false)
      }
      await page.waitForSelector(CHAT, { timeout: 30_000 })
      await sleep(2500)
      expect(sent.bodies).toEqual([])
      expect(await thread(page)).toEqual([])
      expect(await chatKeys(page)).toEqual([])
    } finally {
      sent.stop()
    }
  })

  it("a message whose request the dropped connection cut is the unplugged shrug, and is not sent again", async () => {
    await open("/faq")
    const cut = (request: HTTPRequest) => {
      if (request.isInterceptResolutionHandled()) return
      if (request.method() === "POST" && request.url().endsWith("/api/rpc/sayToElectricSheep"))
        void request.abort("internetdisconnected")
      else void request.continue()
    }
    const sent = typedMessages(page)
    try {
      await page.setRequestInterception(true)
      page.on("request", cut)
      try {
        await say(page, "are you still there?")
        await waitForAnswers(page, 1)
      } finally {
        page.off("request", cut)
        await page.setRequestInterception(false)
      }
      expect(await thread(page)).toEqual([
        { by: "you", text: "are you still there?", links: [] },
        { by: "sheep", text: SILENCE_COPY.unavailable, links: [] },
      ])
      await sleep(2000)
      expect(sent.bodies).toHaveLength(1) // the one that was cut, and nothing after it
      // the next message is a new one: the question that got no answer does not go along
      await say(page, "hello again")
      await waitForAnswers(page, 2)
      expect(sent.bodies).toHaveLength(2)
      expect(sent.bodies[1]).toMatchObject({ text: "hello again", history: [] })
    } finally {
      sent.stop()
    }
    await click(page, FORGET)
  })

  it("a double press on send makes one request, and so does a double click on the interpret link", async () => {
    await open(dayPath())
    const sent = typedMessages(page)
    const asked: unknown[] = []
    const listener = (request: HTTPRequest) => {
      if (request.method() === "POST" && request.url().endsWith("/api/rpc/interpretDream"))
        asked.push(JSON.parse(request.postData() ?? "{}").json)
    }
    page.on("request", listener)
    try {
      await page.focus(FIELD)
      await page.keyboard.type("twice?")
      await page.$eval(CHAT, (form) => {
        ;(form as HTMLFormElement).requestSubmit()
        ;(form as HTMLFormElement).requestSubmit()
      })
      await waitForAnswers(page, 1)
      await sleep(800)
      expect(sent.bodies).toHaveLength(1)
      expect((await thread(page)).map((said) => said.by)).toEqual(["you", "sheep"])

      // a double click on the button of the card the sheep stands on sends nothing at all: the
      // chat stays, and the card is offered under it
      const clicked = await page.evaluate(
        (title, call) => {
          const card = [...document.querySelectorAll(".MuiCard-root")].find((candidate) =>
            candidate.textContent?.includes(title)
          )
          const button = card?.querySelector(call) as HTMLElement | null
          button?.click()
          button?.click()
          return !!button
        },
        ONE,
        CALL
      )
      expect(clicked).toBe(true)
      await page.waitForSelector(INTERPRET, { timeout: 30_000 })
      await sleep(800)
      expect((await sheepSpot(page)).on).toContain(ONE)
      expect(asked).toEqual([])
      expect(sent.bodies).toHaveLength(1)
      // the link under the chat, clicked twice: one interpretation, added to what was said
      await page.$eval(INTERPRET, (link) => {
        ;(link as HTMLElement).click()
        ;(link as HTMLElement).click()
      })
      await waitForAnswers(page, 2)
      await sleep(800)
      expect(asked).toEqual([{ id: dreams[ONE] }])
      expect((await thread(page)).map((said) => said.by)).toEqual(["you", "sheep", "sheep"])
      expect((await thread(page))[2]).toEqual({ by: "sheep", text: PLACEHOLDER_READING, links: [] })
      expect(await page.$(INTERPRET)).toBeNull()
    } finally {
      page.off("request", listener)
      sent.stop()
    }
    await click(page, FORGET)
  })

  it("the day's limit of typed messages is a shrug of its own in the thread, and a dream can still be interpreted", async () => {
    await open(dayPath())
    const stop = await fakeRpc(
      page,
      "sayToElectricSheep",
      '{"json":{"result":{"ok":false,"reason":"limit"}}}'
    )
    try {
      await say(page, "one more?")
      await waitForAnswers(page, 1)
    } finally {
      await stop()
    }
    // the line is about talking: reading a dream is counted on its own, and may still be had
    const talkedOut = silenceText("typed", "limit")
    expect(talkedOut).not.toBe(SILENCE_COPY.limit)
    expect(await thread(page)).toEqual([
      { by: "you", text: "one more?", links: [] },
      { by: "sheep", text: talkedOut, links: [] },
    ])
    // the box is still there, and an interpretation is counted on its own: it is asked for and
    // answered, in the same chat (of the card the sheep stands on: another card's button would
    // start the chat over)
    expect(await visibleCount(page, CHAT)).toBe(1)
    expect((await sheepSpot(page)).on).toContain(ONE)
    await interpret(page, ONE)
    await waitForAnswers(page, 2)
    expect(await thread(page)).toEqual([
      { by: "you", text: "one more?", links: [] },
      { by: "sheep", text: talkedOut, links: [] },
      { by: "sheep", text: PLACEHOLDER_READING, links: [] },
    ])
    // after an interpretation too, a typed message's limit is the typed one
    const again = await fakeRpc(
      page,
      "sayToElectricSheep",
      '{"json":{"result":{"ok":false,"reason":"limit"}}}'
    )
    try {
      await say(page, "and now?")
      await waitForAnswers(page, 3)
    } finally {
      await again()
    }
    expect((await thread(page))[4]).toEqual({ by: "sheep", text: talkedOut, links: [] })
    await click(page, FORGET)
  })

  it("the chat box is a form of its own on every page, never inside another form", async () => {
    for (const path of [
      "/faq",
      "/faq?id=export",
      "/blog/the-brainstorming",
      "/privacy-policy",
      "/terms-of-service",
      dayPath(),
      "/symbols",
      "/search",
      "/stats",
      "/settings",
      "/settings?id=advanced-charting",
    ]) {
      await open(path)
      expect(await visibleCount(page, CHAT), path).toBe(1)
      // a form inside a form is not HTML: Enter in the field would submit the outer one
      expect(await page.$$eval("form form", (nested) => nested.length), path).toBe(0)
      expect(
        await page.$eval(SEND, (send) =>
          (send as HTMLButtonElement).form?.hasAttribute("data-chat-box")
        ),
        path
      ).toBe(true)
    }
  })

  // The sheep's "brain" (maintainer, 2026-12-10): "the sheep is always aware of what you see"
  it("typed on the Dreams page: the day, its cards and the card the sheep stands on go along", async () => {
    await open(dayPath())
    const sent = typedMessages(page)
    try {
      await say(page, "what is on this day?")
      await waitForAnswers(page, 1)
      // the day's dreams in the page's order; the sheep rests on the second-to-last
      expect(sent.bodies[0]).toMatchObject({
        page: "dreams",
        about: null,
        view: {
          day: day!.param,
          dreams: [dreams[ONE]!, dreams[TWO]!],
          card: { kind: "dream", id: dreams[ONE]! },
        },
      })
      expect(sentWith(await thread(page))).toEqual([
        `the Dreams page on ${day!.param} with 2 dreams`,
        "the dream I stand on",
      ])
    } finally {
      sent.stop()
    }
    // a day with no dream: the day goes along, with no card. (The chat is the Dreams page's,
    // whichever day it shows: ✕ first, for a thread of its own.)
    await click(page, FORGET)
    const empty = await dayWithoutDreams()
    await open(`/dreams?date=${empty}`)
    const again = typedMessages(page)
    try {
      await say(page, "and here?")
      await waitForAnswers(page, 1)
      const { view } = again.bodies[0]
      expect(view.day).toBe(empty)
      expect(view.dreams ?? []).toEqual([])
      expect(view.card ?? null).toBeNull()
      expect(sentWith(await thread(page))).toEqual([`the Dreams page on ${empty} with 0 dreams`])
    } finally {
      again.stop()
    }
    // a list found by words (?q= next to the date) is not a day's: no day goes along with it
    await click(page, FORGET)
    await open(`${dayPath()}&q=${encodeURIComponent("no dream says this anywhere")}`)
    const words = typedMessages(page)
    try {
      await say(page, "and this list?")
      await waitForAnswers(page, 1)
      expect(words.bodies[0].view?.day ?? null).toBeNull()
    } finally {
      words.stop()
    }
  })

  // The list keeps its last answer on screen while the next one is on its way. What a message
  // says about the page then has to be about those cards, not about the address
  it("while another day is on its way, the day that goes along is the one whose dreams still show", async () => {
    await open(dayPath())
    const other = await dayWithoutDreams()
    const sent = typedMessages(page)
    try {
      await whileTheListWaits(`/dreams?date=${other}`, async () => {
        await waitForText(page, ONE)
        await say(page, "which day is this?")
        await waitForAnswers(page, 1)
      })
      expect(sent.bodies[0].view).toMatchObject({
        day: day!.param,
        dreams: [dreams[ONE]!, dreams[TWO]!],
      })
      expect(sentWith(await thread(page))[0]).toBe(`the Dreams page on ${day!.param} with 2 dreams`)
    } finally {
      sent.stop()
    }
    await page.waitForSelector(FORGET, { timeout: 30_000 })
    await click(page, FORGET)
  })

  it("while another search is on its way, the filters that go along are the ones of the results still on screen", async () => {
    await open(`/search?q=${token}`)
    const sent = typedMessages(page)
    try {
      await whileTheListWaits(
        `/search?q=${encodeURIComponent(`${token} and nothing like it`)}`,
        async () => {
          await waitForText(page, ONE)
          await say(page, "what did this search find?")
          await waitForAnswers(page, 1)
        }
      )
      const { view } = sent.bodies[0]
      expect(view.search?.q).toBe(token)
      expect([...view.dreams].sort()).toEqual([dreams[ONE]!, dreams[TWO]!].sort())
      expect(sentWith(await thread(page))[0]).toBe("the Search page: 2 dreams found, 2 on screen")
    } finally {
      sent.stop()
    }
    await page.waitForSelector(FORGET, { timeout: 30_000 })
    await click(page, FORGET)
  })

  it("typed on the Symbols page: the cards in view and the symbol the sheep stands on, a built-in one too", async () => {
    await open("/symbols")
    const sent = typedMessages(page)
    try {
      await say(page, "what is this symbol?")
      await waitForAnswers(page, 1)
      const { view, about } = sent.bodies[0]
      expect(about).toBeNull()
      // the first page of the list, as the page itself asks for it
      const list = await rpc(page, "getSymbolsWithUsage", {
        skip: 0,
        take: ITEMS_PER_PAGE,
        customOnly: false,
      })
      const cards: number[] = list.result.symbols.map((symbol: { id: number }) => symbol.id)
      expect(cards.length).toBeGreaterThan(0)
      expect(view.symbols).toEqual(cards)
      expect(view.card.kind).toBe("symbol")
      expect(cards).toContain(view.card.id)
      const [where, card] = sentWith(await thread(page))
      expect(where).toBe(
        `the Symbols page with ${view.symbols.length} symbol${view.symbols.length === 1 ? "" : "s"}`
      )
      // the first page of the list is the most used symbols: built-in or their own, a card
      expect(card).toMatch(/^the (built-in )?symbol I stand on$/)
    } finally {
      sent.stop()
    }
  })

  it("typed on Stats: what the charts are drawn from goes along, and the server counts the same dreams", async () => {
    await open("/stats?range=all")
    await page.waitForSelector("svg", { timeout: 30_000 })
    await sleep(1000)
    const total = (await rpc(page, "getDreams", { take: 1 })).result.count as number
    const sent = typedMessages(page)
    try {
      await say(page, "what do these charts show?")
      await waitForAnswers(page, 1)
      const { view } = sent.bodies[0]
      expect(view.stats).toMatchObject({ range: "all", bounds: null })
      expect(typeof view.customOnly).toBe("boolean")
      // no card on this page, and no list of cards
      expect(view.card).toBeUndefined()
      expect(view.dreams).toBeUndefined()
      // with advanced charting the filters this tab remembers narrow it: never more than all
      const [where] = sentWith(await thread(page))
      const counted = Number(/^the Stats page: (\d+) dreams? in the charts$/.exec(where ?? "")?.[1])
      expect(counted).toBeGreaterThan(0)
      expect(counted).toBeLessThanOrEqual(total)
      const shown = await page.evaluate(
        () => /(\d+) matching dream/.exec(document.body.innerText)?.[1] ?? null
      )
      expect(counted).toBe(shown === null ? total : Number(shown))
    } finally {
      sent.stop()
    }
    // a narrower range: cut at this browser's own midnight, as the page asks for it
    await click(page, FORGET)
    await open("/stats?range=week")
    await sleep(1000)
    const week = typedMessages(page)
    try {
      await say(page, "and this week?")
      await waitForAnswers(page, 1)
      const { stats } = week.bodies[0].view
      expect(stats.range).toBe("week")
      const midnight = await page.evaluate(() => {
        const now = new Date()
        return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString()
      })
      expect(stats.bounds.lte).toBe(midnight)
      expect(Date.parse(stats.bounds.lte) - Date.parse(stats.bounds.gte)).toBeGreaterThan(
        6.9 * 86_400_000
      )
    } finally {
      week.stop()
    }
  })

  it("a chat on a dream that was deleted since goes on without it: an answer, no shrug", async () => {
    const title = `${run} gone`
    const made = await rpc(page, "createDream", {
      dreamAt: day!.noon.toISOString(),
      title,
      description: `a ferry that only sailed backwards, and ${token} painted on its hull in letters as tall as the funnel.`,
      type: "REGULAR",
      time: "NIGHT",
      recall: "N_A",
      mood: 3,
      favorite: false,
      symbols: [],
    })
    expect(made.status).toBe(200)
    dreams[title] = made.result.id
    await open(dayPath())
    await interpret(page, title)
    await waitForAnswers(page, 1)
    // deleted behind the conversation's back: its own trash can, or another tab
    expect((await rpc(page, "deleteDream", { id: made.result.id })).status).toBe(200)
    const sent = typedMessages(page)
    try {
      await say(page, "and now?")
      await waitForAnswers(page, 2)
      // the tab still names the card, and lists it among the day's: it does not know
      expect(sent.bodies[0]).toMatchObject({ about: { kind: "dream", id: made.result.id } })
      expect(sent.bodies[0].view.dreams).toContain(made.result.id)
    } finally {
      sent.stop()
    }
    const said = await thread(page)
    // what was typed is answered: a card that is gone is no reason to shrug, now or ever after
    expect(said[said.length - 1]).toMatchObject({
      by: "sheep",
      text: expect.stringContaining(PLACEHOLDER_ANSWER),
    })
    // and nothing of it went along: no card, and the day it was on with the dreams that are
    // still there, one fewer than the tab named
    const along = sentWith(said).join()
    expect(along).not.toMatch(/brought me to|I stand on/)
    const stillThere = sent.bodies[0].view.dreams.length - 1
    expect(stillThere).toBeGreaterThan(0)
    expect(along).toMatch(new RegExp(`the Dreams page on \\S+ with ${stillThere} dreams?(;|\\.|$)`))
  })

  // maintainer, 2026-12-11: "if an existing symbol is mentioned, custom or built-in, include
  // those as inline links in the middle of the sentence", with the symbol's icon. Our code finds
  // the names in the finished answer; the text itself stays the text it was.
  it("a symbol an answer names is a link inside the sentence, with its icon: typed or interpreted", async () => {
    // two symbols named after a word of each placeholder: what the sheep says names them
    expect(PLACEHOLDER_ANSWER).toContain(" journal ")
    expect(PLACEHOLDER_READING).toContain(" door ")
    const made: Record<string, number> = {}
    try {
      for (const name of ["journal", "door"]) {
        const symbol = await rpc(page, "createSymbol", { name, code: `${run}-${name}` })
        if (symbol.status !== 200) throw new Error(`createSymbol: ${symbol.status}`)
        made[name] = symbol.result.id
      }
      const journal = `/symbols?id=${made.journal}`

      // a typed message, on a page without cards
      await open("/faq")
      await say(page, `${token} which symbol?`)
      await waitForAnswers(page, 1)
      const [, answer] = await thread(page)
      // the words are the answer's own, whole, and the link under it is still under it
      expect(answer!.text).toContain(`${PLACEHOLDER_ANSWER} Sent along: `)
      expect(answer!.links).toEqual([`Search: "${token}" · 2 dreams`])
      expect(await mentionsShown(page)).toEqual([
        { words: "journal", href: journal, icon: "lucidicon-tag" },
      ])
      // the tab keeps where the name stands, and a reload shows the link again
      const stored = await page.evaluate(
        (key) => JSON.parse(window.sessionStorage.getItem(key) ?? "null"),
        `ds.chat.${me}`
      )
      const at = answer!.text.indexOf("journal")
      expect(stored.messages[1].mentions).toEqual([
        { start: at, end: at + "journal".length, symbol: made.journal, icon: "tag" },
      ])
      await page.reload({ waitUntil: "networkidle2" })
      await page.waitForSelector(THREAD, { timeout: 30_000 })
      await sleep(500)
      expect(await mentionsShown(page)).toEqual([
        { words: "journal", href: journal, icon: "lucidicon-tag" },
      ])

      // a link under the answer to a symbol that is linked inside it says nothing new, and is
      // left out; any other link stays (the tab's stored chat, with two links of ours added)
      await page.evaluate(
        (key, id) => {
          const chat = JSON.parse(window.sessionStorage.getItem(key)!)
          chat.messages[1].links = [
            { href: { pathname: "/symbols", query: { id } }, label: "Symbols: journal" },
            { href: { pathname: "/faq", query: { id: "export" } }, label: "FAQ: export" },
          ]
          window.sessionStorage.setItem(key, JSON.stringify(chat))
        },
        `ds.chat.${me}`,
        made.journal!
      )
      await page.reload({ waitUntil: "networkidle2" })
      await page.waitForSelector(THREAD, { timeout: 30_000 })
      await sleep(500)
      expect((await thread(page))[1]!.links).toEqual(["FAQ: export"])
      expect(await mentionsShown(page)).toHaveLength(1)

      // followed, it is the answer's own link: on the symbol's card the answer is the chat's
      // first line, and there the name is plain words again (it leads here), icon and all
      await click(page, `${SHEEPS} [data-said] a[data-mention]`)
      await page.waitForFunction(
        (search) => window.location.pathname === "/symbols" && window.location.search === search,
        { timeout: 30_000 },
        `?id=${made.journal}`
      )
      await page.waitForSelector(THREAD, { timeout: 30_000 })
      await sleep(800)
      const [carried] = await thread(page)
      expect(carried!.text).toBe(answer!.text)
      expect(await mentionsShown(page)).toEqual([
        { words: "journal", href: null, icon: "lucidicon-tag" },
      ])
      expect((await sheepSpot(page)).on).toContain("journal")
      await click(page, FORGET)

      // an interpretation names symbols too
      await open(dayPath())
      await interpret(page, ONE)
      await waitForAnswers(page, 1)
      expect((await thread(page))[0]!.text).toBe(PLACEHOLDER_READING)
      expect(await mentionsShown(page)).toEqual([
        { words: "door", href: `/symbols?id=${made.door}`, icon: "lucidicon-tag" },
      ])
      await click(page, FORGET)
    } finally {
      for (const id of Object.values(made)) await rpc(page, "deleteSymbol", { id })
    }
  })
})
