import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import { BASE, launchBrowser, login, newPage, sleep } from "./helpers"
import { MONTHLY_COSTS_USD, MONTHLY_PATRONS_USD, sustainabilityLine } from "src/core/sustainability"

// The footer's stripe says which page is being shown (maintainer, 2026-12-19): logged out it is
// all the navigation there is. The link of that page has the colour of the stripe's other words
// instead of a link's red, and that is all: the same weight, nothing painted behind it, the
// stripe as it always was but for its separators, which are slashes now. Which link that is:
// src/core/layouts/footerNav.ts (unit-tested); this is the page's side of it.
type Stripe = {
  // the link of the page being shown, and the one that says `aria-current="page"` (the page
  // itself, so not "Blog" on a post, nor "Home" on the journal)
  here: string | null
  current: string | null
  // its colour, next to the colour of the stripe's own words (the separators, the copyright
  // line) and the colours of every other link
  hereColor: string | null
  textColor: string
  otherColors: string[]
  // every link's weight, and the weight of the stripe's own words
  weights: string[]
  textWeight: string
  // whether anything is painted with a link that is not its words (a card behind it)
  painted: boolean
  text: string
}

const LINK_RED = "rgb(232, 65, 34)"

async function stripe(page: Page): Promise<Stripe> {
  return page.evaluate(() => {
    const stripe = document.querySelector(".footer-stripe") as HTMLElement
    // "top^" is a button that looks like the links next to it
    const links = [...stripe.querySelectorAll("a, button")] as HTMLElement[]
    const here = stripe.querySelector("a[data-here]") as HTMLElement | null
    const current = stripe.querySelector('[aria-current="page"]')
    const unique = (values: string[]) => [...new Set(values)]
    const pieces = [...links, ...links.map((link) => link.parentElement as HTMLElement)]
    return {
      here: here?.textContent ?? null,
      current: current?.textContent ?? null,
      hereColor: here ? getComputedStyle(here).color : null,
      textColor: getComputedStyle(stripe).color,
      otherColors: unique(
        links.filter((link) => link !== here).map((link) => getComputedStyle(link).color)
      ),
      weights: unique(links.map((link) => getComputedStyle(link).fontWeight)),
      textWeight: getComputedStyle(stripe).fontWeight,
      painted: pieces.some((piece) =>
        ["::before", "::after"].some((pseudo) => {
          const content = getComputedStyle(piece, pseudo).content
          return content !== "none" && content !== "normal"
        })
      ),
      text: stripe.textContent ?? "",
    }
  })
}

async function open(page: Page, path: string, width = 1280) {
  await page.setViewport({ width, height: 900 })
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
  await page.waitForSelector(".footer-stripe", { timeout: 30_000 })
  await sleep(500)
}

const WORDS = "Home / Blog / FAQ / Privacy policy / Terms of service / Contact ©"

// what every state of the stripe has in common: its words, slashes between them, links of one
// weight (the stripe's own), all of them red but for the page's, nothing drawn behind any
function expectPlain(footer: Stripe) {
  expect(footer.text.startsWith(WORDS)).toBe(true)
  expect(footer.text.endsWith(" dreamingsheep™ / top^")).toBe(true)
  expect(footer.text).not.toContain("|")
  expect(footer.weights).toEqual([footer.textWeight])
  expect(footer.otherColors).toEqual([LINK_RED])
  expect(footer.painted).toBe(false)
  expect(footer.textColor).not.toBe(LINK_RED)
}

describe("the footer says which page is being shown", () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
  })
  afterAll(async () => {
    await browser?.close()
  })

  it.each([
    ["/", "Home"],
    ["/blog", "Blog"],
    ["/faq", "FAQ"],
    ["/privacy-policy", "Privacy policy"],
    ["/terms-of-service", "Terms of service"],
  ])("logged out, on %s: %s in the colour of the text, not a link's", async (path, label) => {
    await open(page, path)
    const footer = await stripe(page)
    expect(footer.here).toBe(label)
    expect(footer.current).toBe(label)
    expect(footer.hereColor).toBe(footer.textColor)
    expectPlain(footer)
  })

  it("a blog post marks Blog, and names no link as the page itself", async () => {
    await open(page, "/blog")
    const post = await page.evaluate(() =>
      [...document.querySelectorAll('a[href^="/blog/"]')]
        .map((link) => link.getAttribute("href")!)
        .find((href) => href.split("/").length === 3)
    )
    expect(post).toBeTruthy()
    await open(page, post!)
    const footer = await stripe(page)
    expect(footer.here).toBe("Blog")
    expect(footer.current).toBeNull()
    expect(footer.hereColor).toBe(footer.textColor)
    expectPlain(footer)
  })

  it.each(["/signup", "/forgot-password", "/no-such-page"])(
    "a page the stripe has no link to marks none, and every link is red: %s",
    async (path) => {
      await open(page, path)
      const footer = await stripe(page)
      expect(footer.here).toBeNull()
      expect(footer.current).toBeNull()
      expectPlain(footer)
    }
  )

  it("on a phone, where the stripe wraps, it is the same stripe", async () => {
    await open(page, "/terms-of-service", 375)
    const footer = await stripe(page)
    expect(footer.here).toBe("Terms of service")
    expect(footer.hereColor).toBe(footer.textColor)
    expectPlain(footer)
  })

  // The stripe's last link (maintainer, 2026-12-31): the page glides to its top like every other
  // scroll here, and the address stays as it was, with no #top left in it and no step in the
  // history. A card named in the address (`?id=`) keeps its name, and does not call the page back.
  it.each([
    ["/terms-of-service", 1280],
    ["/", 375],
    ["/faq?id=offline", 1280],
  ])("top^ glides to the top and leaves the address alone: %s at %i", async (path, width) => {
    await open(page, path, width as number)
    await sleep(1500)
    const top = await page.waitForSelector(".footer-stripe button")
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" as any })
    )
    const at = () =>
      page.evaluate(() => ({ y: window.scrollY, url: location.href, steps: history.length }))
    const before = await at()
    expect(before.y).toBeGreaterThan(300)
    // every place the page passes on its way up
    await page.evaluate(() => {
      const passed: number[] = ((window as any).passed = [])
      window.addEventListener("scroll", () => passed.push(window.scrollY))
    })
    await top!.click()
    await page.waitForFunction(() => window.scrollY === 0, { timeout: 5_000 })
    await sleep(1000)
    expect(await at()).toEqual({ ...before, y: 0 })
    const between = await page.evaluate(
      (from) => (window as any).passed.filter((y: number) => y > 0 && y < from).length,
      before.y
    )
    expect(between).toBeGreaterThan(2)
  })

  // The quote above the stripe waits for who is logged in (a Suspense boundary that the server
  // rendered without anybody). A footer that re-renders meanwhile throws that boundary's
  // hydration away, and React reports it: the first version of the marked link measured where
  // its line starts and kept the answer in the footer's own state, which did exactly that for a
  // visitor on the home page (2026-12-19). The answer comes late here, as on a slow connection.
  it.each([
    ["/", 1280],
    ["/", 375],
    ["/terms-of-service", 375],
    ["/blog", 1280],
  ])(
    "the page hydrates without an error while who is logged in is still asked: %s at %i",
    async (path, width) => {
      const late = await newPage(browser)
      try {
        const errors: string[] = []
        late.on("pageerror", (error) => errors.push(error.message))
        await late.setRequestInterception(true)
        late.on("request", (request) => {
          if (request.url().includes("/api/rpc/getCurrentUser"))
            setTimeout(() => request.continue().catch(() => undefined), 1500)
          else request.continue().catch(() => undefined)
        })
        await late.setViewport({ width: width as number, height: 900 })
        await late.goto(`${BASE}${path}`, { waitUntil: "networkidle0" })
        await late.waitForSelector(".footer-stripe", { timeout: 30_000 })
        await sleep(1000)
        expect(errors.filter((message) => /Suspense boundary|hydrat/i.test(message))).toEqual([])
      } finally {
        await late.close()
      }
    }
  )

  it("logged in: Home on the journal, the page's own link elsewhere, none on Symbols or Stats", async () => {
    await page.setViewport({ width: 1280, height: 900 })
    await login(page)
    await open(page, "/dreams")
    let footer = await stripe(page)
    // "Home" leads to the journal for someone logged in: the link is not this address, the page is
    expect(footer.here).toBe("Home")
    expect(footer.current).toBeNull()
    expect(footer.hereColor).toBe(footer.textColor)
    expectPlain(footer)
    for (const path of ["/symbols", "/stats", "/search", "/settings"]) {
      await open(page, path)
      footer = await stripe(page)
      expect(footer.here, path).toBeNull()
      expectPlain(footer)
    }
    await open(page, "/faq")
    footer = await stripe(page)
    expect(footer.here).toBe("FAQ")
    expect(footer.current).toBe("FAQ")
    expect(footer.hereColor).toBe(footer.textColor)
  })
})

// Under the stripe, on every page, for a visitor and for someone logged in alike: how much of the
// month's costs the patrons cover, a plain <progress>, and the way to the Patreon post (maintainer,
// 2026-12-22). The numbers are src/core/sustainability.ts.
describe("the sustainability bar under the footer", () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
  })
  afterAll(async () => {
    await browser?.close()
  })

  async function bar() {
    await page.waitForSelector("[data-sustainability]", { timeout: 30_000 })
    return page.evaluate(() => {
      const box = document.querySelector("[data-sustainability]") as HTMLElement
      const progress = box.querySelector("progress") as HTMLProgressElement
      const link = box.querySelector("a") as HTMLAnchorElement
      const stripe = document.querySelector(".footer-stripe") as HTMLElement
      const stripeRects = [...stripe.getClientRects()]
      return {
        value: progress.value,
        max: progress.max,
        label: progress.getAttribute("aria-label"),
        text: box.textContent ?? "",
        href: link.getAttribute("href"),
        linkText: link.textContent,
        below: box.getBoundingClientRect().top >= Math.max(...stripeRects.map((r) => r.bottom)) - 1,
        shown: box.getBoundingClientRect().width > 0 && progress.getBoundingClientRect().height > 0,
      }
    })
  }

  function expectBar(found: Awaited<ReturnType<typeof bar>>) {
    const line = sustainabilityLine(MONTHLY_PATRONS_USD, MONTHLY_COSTS_USD)
    expect(found.value).toBe(Math.min(MONTHLY_PATRONS_USD, MONTHLY_COSTS_USD))
    expect(found.max).toBe(MONTHLY_COSTS_USD)
    expect(found.label).toBe(line)
    expect(found.text).toBe(`${line} Support us on Patreon`)
    expect(found.href).toBe("/blog/support-us-on-patreon")
    expect(found.linkText).toBe("Support us on Patreon")
    expect(found.below).toBe(true)
    expect(found.shown).toBe(true)
  }

  it.each([
    ["/", 1280],
    ["/faq", 1280],
    ["/blog", 375],
    ["/no-such-page", 1280],
  ])("logged out, on %s at %i", async (path, width) => {
    await open(page, path, width as number)
    expectBar(await bar())
  })

  it("logged in, on the journal and on Settings", async () => {
    await page.setViewport({ width: 1280, height: 900 })
    await login(page)
    for (const path of ["/dreams", "/settings"]) {
      await open(page, path)
      expectBar(await bar())
    }
  })
})
