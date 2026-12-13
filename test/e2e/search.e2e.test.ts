import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, HTTPResponse, Page } from "puppeteer"
import {
  BASE,
  bodyText,
  launchBrowser,
  login,
  newPage,
  rpc,
  setCheckboxSetting,
  sleep,
} from "./helpers"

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
    const match = (await bodyText(page)).match(/(\d+) results?\b/)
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

  // No page, id or count of this app is past Number.MAX_SAFE_INTEGER: a number that is, in an
  // address or in a request of its own, is refused where requests come in (rpc-server.ts).
  it("a number past the safe integers is refused before any endpoint reads it: a page in the address too", async () => {
    const answers: number[] = []
    const listen = (response: HTTPResponse) => {
      if (response.url().endsWith("/api/rpc/getDreams")) answers.push(response.status())
    }
    page.on("response", listen)
    await page.goto(`${BASE}/search?page=1e300`, { waitUntil: "networkidle2" })
    await sleep(2500)
    page.off("response", listen)
    expect(answers.length).toBeGreaterThan(0)
    expect(new Set(answers)).toEqual(new Set([400]))

    for (const [endpoint, input] of [
      ["getDream", { id: 1e21 }],
      ["getDreams", { skip: 1e21, take: 10 }],
      ["getDreams", { where: { id: { in: [7, -1e21] } } }],
      ["getSymbol", { id: 1e21 }],
      ["getSymbolsWithUsage", { positionOfId: 1e21 }],
    ] as const) {
      const answer = await rpc(page, endpoint, input)
      expect(answer.status, endpoint).toBe(400)
      expect(answer.error?.name, endpoint).toBe("NumberOutOfRangeError")
    }
    // the largest safe whole number is an id like any other: one that names no dream
    expect((await rpc(page, "getDream", { id: Number.MAX_SAFE_INTEGER })).status).toBe(404)
  })
})

// The time range inside Search's filters: the buttons Stats has, default "all", kept in the address
// like every other filter, and carried to Stats and back so both show the same dreams.
describe("the range on Search", () => {
  const TITLE = `e2e-range-${Date.now()}`
  const RANGE = "[data-range-toggle]"
  let browser: Browser
  let page: Page
  let dreamId: number | undefined
  let chartingBefore: boolean | undefined
  let all: number
  let today: number

  async function results(query: string): Promise<number> {
    await page.goto(`${BASE}/search${query}`, { waitUntil: "networkidle2" })
    await sleep(2500)
    const match = (await bodyText(page)).match(/(\d+) results?\b/)
    if (!match) throw new Error(`No result count found for ${query}`)
    return Number(match[1])
  }
  const pressed = () =>
    page.$$eval(`${RANGE} button[aria-pressed="true"]`, (buttons) =>
      buttons.map((button) => button.getAttribute("value"))
    )
  async function matching(): Promise<number> {
    await page.waitForFunction(() => /\d+ matching dreams?/.test(document.body.innerText), {
      timeout: 30_000,
    })
    await sleep(1500)
    return Number((await bodyText(page)).match(/(\d+) matching dreams?/)![1])
  }
  async function clickButton(label: string) {
    const clicked = await page.evaluate((label) => {
      const button = [...document.querySelectorAll<HTMLElement>("a, button")].find(
        (candidate) => candidate.textContent?.trim().toLowerCase() === label
      )
      button?.click()
      return !!button
    }, label)
    if (!clicked) throw new Error(`no "${label}" button`)
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    chartingBefore = await setCheckboxSetting(page, "advanced-charting", true)
    // one dream today, so the "day" range is never empty
    const dream = await rpc(page, "createDream", {
      dreamAt: new Date().toISOString(),
      title: TITLE,
      description: "a dream for the range on search, made today and gone after the test.",
      type: "REGULAR",
      time: "NIGHT",
      recall: "N_A",
      mood: 3,
      favorite: false,
      symbols: [],
    })
    if (dream.status !== 200) throw new Error(`createDream: ${dream.status}`)
    dreamId = dream.result.id
  })
  afterAll(async () => {
    if (page) {
      if (dreamId) await rpc(page, "deleteDream", { id: dreamId })
      if (chartingBefore !== undefined)
        await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    }
    await browser?.close()
  })

  it("without a range a search finds everything, and the toggle says all", async () => {
    all = await results("")
    expect(page.url()).not.toContain("range=")
    expect(await pressed()).toEqual(["all"])
    // a range that cannot be used is no range
    expect(await results("?range=fortnight")).toBe(all)
    expect(await results("?range=custom&from=2026-12-01")).toBe(all)
  })

  it("a range in the address narrows the results, and the toggle shows it", async () => {
    today = await results("?range=day")
    expect(today).toBeGreaterThanOrEqual(1)
    expect(today).toBeLessThan(all)
    expect(await pressed()).toEqual(["day"])
    expect(await bodyText(page)).toContain(TITLE)
    // the same day as a custom window
    const iso = new Date().toLocaleDateString("sv-SE")
    expect(await results(`?range=custom&from=${iso}&to=${iso}`)).toBe(today)
    expect(await pressed()).toEqual(["custom"])
  })

  it("picking a range in the filters and searching puts it into the address", async () => {
    await results("?q=" + TITLE)
    // in-page clicks, like the other helpers: in development Next's overlay can take real ones
    const click = (selector: string) =>
      page.$eval(selector, (element) => (element as HTMLElement).click())
    // the range is inside the filter panel, which starts folded
    await click('button[aria-label="filters"]')
    await sleep(600)
    expect(
      await page.$eval(`${RANGE} button[value="day"]`, (b) => b.getBoundingClientRect().height)
    ).toBeGreaterThan(0)
    await click(`${RANGE} button[value="day"]`)
    expect(await pressed()).toEqual(["day"])
    await click('button[type="submit"][form="search-dream"]')
    await page.waitForFunction(() => window.location.search.includes("range=day"), {
      timeout: 30_000,
    })
    expect(page.url()).toContain("q=" + TITLE)
    // and back to all: the range leaves the address
    await sleep(1500)
    await click(`${RANGE} button[value="all"]`)
    await click('button[type="submit"][form="search-dream"]')
    await page.waitForFunction(() => !window.location.search.includes("range="), {
      timeout: 30_000,
    })
    expect(page.url()).toContain("q=" + TITLE)
  })

  // maintainer, 2026-12-11: a filter applies as it is clicked, like on Stats, with the words that
  // are in the box; new words wait for the search button
  it("a filter clicked in the panel searches at once, with the words in the box, in place", async () => {
    await results("")
    const click = (selector: string) =>
      page.$eval(selector, (element) => (element as HTMLElement).click())
    const param = (name: string) => new URL(page.url()).searchParams.get(name)
    const count = async (wanted: number) => {
      await page.waitForFunction(
        (wanted) => new RegExp(`(^|\\D)${wanted} results?\\b`).test(document.body.innerText),
        { timeout: 30_000 },
        wanted
      )
    }
    const FIELD = '#search-dream input[name="q"]'
    const steps = await page.evaluate(() => window.history.length)
    // words typed, and not searched for yet
    await page.type(FIELD, TITLE)
    await sleep(800)
    expect(param("q")).toBeNull()
    await click('button[aria-label="filters"]')
    await sleep(600)
    // the range, and no search button: the address has it, with the words that were in the box
    await click(`${RANGE} button[value="day"]`)
    await page.waitForFunction(() => window.location.search.includes("range=day"), {
      timeout: 30_000,
    })
    expect(param("q")).toBe(TITLE)
    await count(1)
    // a toggle: the one dream is no favorite
    await click('#search-dream button[value="TRUE"]')
    await page.waitForFunction(() => window.location.search.includes("favorite=TRUE"), {
      timeout: 30_000,
    })
    await count(0)
    expect(param("range")).toBe("day")
    await click('#search-dream button[value="TRUE"]')
    await page.waitForFunction(() => !window.location.search.includes("favorite="), {
      timeout: 30_000,
    })
    await count(1)
    // in place: three filters are not three steps back
    expect(await page.evaluate(() => window.history.length)).toBe(steps)
    // the form kept what was clicked and typed, and the panel never closed over it
    expect(await pressed()).toEqual(["day"])
    expect(
      await page.$eval(`${RANGE} button[value="day"]`, (b) => b.getBoundingClientRect().height)
    ).toBeGreaterThan(0)
    expect(await page.$eval(FIELD, (field) => (field as HTMLInputElement).value)).toBe(TITLE)
    // a from–to window is no range until both of its days are picked: nothing is searched yet
    await click(`${RANGE} button[value="custom"]`)
    await sleep(1500)
    expect(await pressed()).toEqual(["custom"])
    expect(param("range")).toBe("day")
    // back to everything: the range leaves the address
    await click(`${RANGE} button[value="all"]`)
    await page.waitForFunction(() => !window.location.search.includes("range="), {
      timeout: 30_000,
    })
    expect(param("q")).toBe(TITLE)
    await count(1)
    expect(await pressed()).toEqual(["all"])
    // new words wait for the search button, which is a step in the history
    await page.type(FIELD, " again")
    await sleep(1000)
    expect(param("q")).toBe(TITLE)
    await click('button[type="submit"][form="search-dream"]')
    await page.waitForFunction(() => window.location.search.includes("again"), { timeout: 30_000 })
    expect(await page.evaluate(() => window.history.length)).toBe(steps + 1)
  })

  // A from–to window without both of its days is no range, in an address as on the search
  // button: that search finds everything, and the form says "all" instead of the window it
  // did not use. From a range in the address (the address changes) and from none (it does not)
  it("the search button with a from–to window not picked whole searches everything, and says all", async () => {
    const click = (selector: string) =>
      page.$eval(selector, (element) => (element as HTMLElement).click())
    const param = (name: string) => new URL(page.url()).searchParams.get(name)
    for (const start of [`?q=${TITLE}&range=day`, `?q=${TITLE}`]) {
      await results(start)
      await click('button[aria-label="filters"]')
      await sleep(600)
      await click(`${RANGE} button[value="custom"]`)
      await sleep(1500)
      expect(await pressed(), start).toEqual(["custom"])
      await click('button[type="submit"][form="search-dream"]')
      await page.waitForFunction(() => !window.location.search.includes("range="), {
        timeout: 30_000,
      })
      await sleep(2000)
      expect(param("q"), start).toBe(TITLE)
      expect(await pressed(), start).toEqual(["all"])
    }
  })

  // The address a filter asks for is the form's own: the form is not filled from it again, so
  // what is typed right after the click stays (it used to lose the next symbol's first letter)
  it("a symbol picked searches at once, and what is typed right after it stays in its box", async () => {
    await results("")
    const SYMBOLS = "input#tags-filled"
    await page.$eval('button[aria-label="filters"]', (button) => (button as HTMLElement).click())
    await sleep(800)
    await page.waitForSelector(SYMBOLS, { timeout: 30_000 })
    await page.focus(SYMBOLS)
    // any symbol the demo account has: the first one the picker offers for a letter
    await page.keyboard.type("a", { delay: 40 })
    await page.waitForSelector(".MuiAutocomplete-option", { timeout: 30_000 })
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Enter")
    // the next one's letters, at the pace of a quick hand, across the search this starts
    const next = "zebras"
    for (const letter of next) {
      await page.keyboard.type(letter)
      await sleep(90)
    }
    await page.waitForFunction(() => window.location.search.includes("symbols="), {
      timeout: 30_000,
    })
    await sleep(1500)
    expect(await page.$eval(SYMBOLS, (field) => (field as HTMLInputElement).value)).toBe(next)
    expect(await page.$$eval(".MuiAutocomplete-tag", (chips) => chips.length)).toBe(1)
    // and the words box: typed while a toggle's search is on its way
    const FIELD = '#search-dream input[name="q"]'
    await page.$eval(SYMBOLS, (field) => (field as HTMLInputElement).blur())
    await page.$eval('#search-dream button[value="TRUE"]', (b) => (b as HTMLElement).click())
    await page.type(FIELD, "meadow")
    await page.waitForFunction(() => window.location.search.includes("favorite=TRUE"), {
      timeout: 30_000,
    })
    await sleep(1500)
    expect(await page.$eval(FIELD, (field) => (field as HTMLInputElement).value)).toBe("meadow")
    // typed, not searched for: the address has the filters only
    expect(new URL(page.url()).searchParams.get("q")).toBeNull()
    // Back from another search still fills the form from the address it returns to
    await page.goto(`${BASE}/search?q=${TITLE}`, { waitUntil: "networkidle2" })
    await sleep(1500)
    expect(await page.$eval(FIELD, (field) => (field as HTMLInputElement).value)).toBe(TITLE)
  })

  it("View stats carries the range, and Stats counts the same dreams", async () => {
    await results("?range=day")
    await clickButton("view stats")
    await page.waitForFunction(() => window.location.pathname === "/stats", { timeout: 30_000 })
    expect(page.url()).toContain("range=day")
    expect(await matching()).toBe(today)
    expect(await pressed()).toEqual(["day"])
  })

  it("View as list carries the range back, all included", async () => {
    // Stats is showing "day" (from the test above): the list shows the same dreams
    await clickButton("view as list")
    await page.waitForFunction(() => window.location.pathname === "/search", { timeout: 30_000 })
    expect(page.url()).toContain("range=day")
    await sleep(2500)
    expect(Number((await bodyText(page)).match(/(\d+) results?\b/)![1])).toBe(today)
    // Search with no range at all still tells Stats "all", or Stats would use the one it remembers
    await results("")
    await clickButton("view stats")
    await page.waitForFunction(() => window.location.pathname === "/stats", { timeout: 30_000 })
    expect(page.url()).toContain("range=all")
    expect(await matching()).toBe(all)
    expect(await pressed()).toEqual(["all"])
    await clickButton("view as list")
    await page.waitForFunction(() => window.location.pathname === "/search", { timeout: 30_000 })
    expect(page.url()).toContain("range=all")
    await sleep(2500)
    expect(Number((await bodyText(page)).match(/(\d+) results?\b/)![1])).toBe(all)
  })
})
