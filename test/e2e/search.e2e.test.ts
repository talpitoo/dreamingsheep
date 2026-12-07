import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import { BASE, bodyText, launchBrowser, login, newPage, sleep } from "./helpers"

// relies on the seeded demo data (npm run db:seed): zhuangzi's "The Butterfly Dream"
describe("search", () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
  })
  afterAll(async () => {
    await browser?.close()
  })

  async function resultCount(query: string): Promise<number> {
    await page.goto(`${BASE}/search${query}`, { waitUntil: "networkidle2" })
    await sleep(2500)
    const match = (await bodyText(page)).match(/(\d+) results/)
    if (!match) throw new Error(`No result count found for ${query}`)
    return Number(match[1])
  }

  it("finds the seeded butterfly dream by keyword", async () => {
    expect(await resultCount("?q=butterfly")).toBe(1)
    expect(await bodyText(page)).toContain("The Butterfly Dream")
  })

  it("keyword matching is case-insensitive", async () => {
    expect(await resultCount("?q=BUTTERFLY")).toBe(1)
  })

  it("returns zero results (not an error) for garbage queries", async () => {
    expect(await resultCount(`?q=${encodeURIComponent("%%%🦄'--;")}`)).toBe(0)
    expect(await bodyText(page)).toContain("No dreams matching your query.")
  })

  it("filters by dream type via URL params", async () => {
    const lucidCount = await resultCount("?type=LUCID")
    const allCount = await resultCount("")
    expect(lucidCount).toBeGreaterThan(0)
    expect(lucidCount).toBeLessThan(allCount)
  })

  it("combines keyword and type filters with AND semantics", async () => {
    expect(await resultCount("?q=butterfly&type=MEDITATION")).toBe(0)
  })

  it("the navbar's magnifier is a button: a click searches, like Enter", async () => {
    await page.goto(`${BASE}/dreams`, { waitUntil: "networkidle2" })
    // a real mouse click: in development Next's error overlay could lie over the page
    await page.addStyleTag({ content: "nextjs-portal { display: none !important }" })
    const field = await page.waitForSelector('header input[placeholder="Search..."]', {
      timeout: 30_000,
    })
    await field!.type("butterfly")
    await page.click('header button[aria-label="search dreams"]')
    await page.waitForFunction(
      () => location.pathname === "/search" && location.search.includes("q=butterfly"),
      { timeout: 15_000 }
    )
    await sleep(2500)
    expect(await bodyText(page)).toContain("The Butterfly Dream")
  })

  it("Enter searches once, typed in the field or pressed on the focused magnifier", async () => {
    const FIELD = 'header input[placeholder="Search..."]'
    const MAGNIFIER = 'header button[aria-label="search dreams"]'
    for (const focused of [FIELD, MAGNIFIER]) {
      await page.goto(`${BASE}/dreams`, { waitUntil: "networkidle2" })
      const field = await page.waitForSelector(FIELD, { timeout: 30_000 })
      await field!.type("butterfly")
      // every navigation the press starts (Next's dev client exposes its router on window.next)
      await page.evaluate(() => {
        const w = window as any
        w.__searches = 0
        w.next.router.events.on("routeChangeStart", () => w.__searches++)
      })
      await page.focus(focused)
      await page.keyboard.press("Enter")
      await page.waitForFunction(
        () => location.pathname === "/search" && location.search.includes("q=butterfly"),
        { timeout: 15_000 }
      )
      await sleep(1500)
      expect(await page.evaluate(() => (window as any).__searches), focused).toBe(1)
    }
  })
})
