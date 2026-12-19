import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import {
  BASE,
  bodyText,
  clickButtonWithText,
  clickTrashInCard,
  confirmDeletionDialog,
  gotoLastPaginationPage,
  launchBrowser,
  login,
  newPage,
  rpc,
  sleep,
  softNavigate,
  submitForm,
  waitForText,
} from "./helpers"
import { ITEMS_PER_PAGE } from "src/core/constants/general"

// custom symbol lifecycle: create -> visible -> delete -> gone
describe("symbols CRUD", () => {
  let browser: Browser
  let page: Page
  const name = `e2e-symbol-${Date.now()}`

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
  })
  afterAll(async () => {
    try {
      await page.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
      await sleep(2000)
      await gotoLastPaginationPage(page)
      if ((await bodyText(page)).includes(name)) {
        await clickTrashInCard(page, name)
        await confirmDeletionDialog(page)
        await sleep(2000)
      }
    } catch (error) {
      // best effort only
    }
    await browser?.close()
  })

  it("creates a custom symbol and shows it in the list", async () => {
    await page.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
    await sleep(2000)
    await clickButtonWithText(page, "New symbol")
    await page.waitForSelector('#create-symbol input[name="name"]', { timeout: 15_000 })
    await page.type('#create-symbol input[name="name"]', name)
    await submitForm(page, "create-symbol")
    await waitForText(page, name)
  })

  it("offers the new symbol in the dream form autocomplete (cross-page effect)", async () => {
    await page.goto(`${BASE}/search`, { waitUntil: "networkidle2" })
    await sleep(2000)
    await clickButtonWithText(page, "Filters")
    await page.waitForSelector('input[placeholder="type to search symbols..."]', {
      timeout: 15_000,
    })
    await page.type('input[placeholder="type to search symbols..."]', name)
    await sleep(1500)
    const options = await page.evaluate(() =>
      [...document.querySelectorAll('li[role="option"]')].map((option) =>
        option.textContent?.trim()
      )
    )
    expect(options).toContain(name)
  })

  it("deletes the symbol after confirmation and it disappears", async () => {
    await page.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
    await sleep(2000)
    // user-created symbols live on the LAST pagination page
    await gotoLastPaginationPage(page)
    await clickTrashInCard(page, name)
    await confirmDeletionDialog(page)
    await waitForText(page, name, { absent: true })
  })
})

// A link to a symbol (`/symbols?id=`) asks the server which page of the list the symbol is on.
// Followed a second time, the first answer is still in the app's memory and is shown while the
// server is asked again, and the list may have changed in between. Until 2026-12-19 the page went
// by that old answer at once: on a slow connection the link ended on the wrong page of the list,
// without the symbol it names, and stayed there. (On a fast one the new answer usually arrived in
// time, which is why nobody could reproduce it.) The connection is slowed down here.
describe("a link to a symbol, followed again after the list changed", () => {
  let browser: Browser
  let page: Page
  let me: { id: number; email: string; username: string }
  let relatedBefore: { id: number }[]
  let own: { id: number; name: string } | undefined

  const store = (relatedSymbols: { id: number }[]) =>
    rpc(page, "updateUser", { id: me.id, username: me.username, relatedSymbols })
  const pageOfOwn = async () =>
    Math.ceil(
      (
        await rpc<{ symbolPosition: number }>(page, "getSymbolsWithUsage", {
          skip: 0,
          take: ITEMS_PER_PAGE,
          positionOfId: own!.id,
        })
      ).result!.symbolPosition / ITEMS_PER_PAGE
    )

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    me = (await rpc<typeof me>(page, "getCurrentUser", null)).result!
    relatedBefore = (
      await rpc<{ relatedSymbols: { id: number }[] }>(page, "getUser", { id: me.id })
    ).result!.relatedSymbols.map(({ id }) => ({ id }))
  })
  afterAll(async () => {
    try {
      if (own) await rpc(page, "deleteSymbol", { id: own.id })
      if (me) await store(relatedBefore)
    } finally {
      await browser?.close()
    }
  })

  it("waits for the server's answer instead of going by the one it remembers", async () => {
    const builtIns = (
      await rpc<{ id: number }[]>(page, "getSymbolsWithoutDreams", {
        where: { builtIn: true },
        orderBy: { id: "asc" },
      })
    ).result!
    // on no dream, so it is the last card of the list, however long the list is
    own = (
      await rpc<{ id: number; name: string }>(page, "createSymbol", {
        name: `e2e-linked-${Date.now()}`,
        code: "",
        description: "",
        picture: "",
        icon: "lucidicon-tag",
        builtIn: false,
      })
    ).result!
    const link = `/symbols?id=${own.id}`

    // a short list: the link is followed once, and its answer stays in the app's memory
    await store([])
    const before = await pageOfOwn()
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await softNavigate(page, link)
    expect(await page.evaluate(() => new URL(window.location.href).searchParams.get("page"))).toBe(
      String(before)
    )

    // the list grows by every built-in symbol, behind the app's back (another tab, say)
    await softNavigate(page, "/faq")
    await store(builtIns.map(({ id }) => ({ id })))
    const after = await pageOfOwn()
    expect(after).toBeGreaterThan(before)

    // the same link again, on a connection that takes two seconds to say where the symbol is
    await page.evaluate((id) => {
      const realFetch = window.fetch
      window.fetch = (input, init) =>
        String(input).includes("getSymbolsWithUsage") &&
        String(init?.body).includes(`"positionOfId":${id}`)
          ? new Promise((resolve) => setTimeout(resolve, 2000)).then(() => realFetch(input, init))
          : realFetch(input, init)
      const seen = window as unknown as {
        visited: string[]
        next: { router: { events: { on: (name: string, fn: (url: string) => void) => void } } }
      }
      seen.visited = []
      seen.next.router.events.on("routeChangeComplete", (url) => seen.visited.push(url))
    }, own.id)
    await softNavigate(page, link)
    await page.waitForFunction(() => window.location.search.includes("page="), {
      timeout: 15_000,
    })
    await sleep(3000)
    const landed = await page.evaluate((name) => {
      const visited = (window as unknown as { visited: string[] }).visited
      return {
        // every page of the list the address went through on the way
        pages: [
          ...new Set(
            visited
              .map((url) => new URL(url, window.location.origin).searchParams.get("page"))
              .filter((number): number is string => number !== null)
              .map(Number)
          ),
        ],
        page: Number(new URL(window.location.href).searchParams.get("page")),
        card: [...document.querySelectorAll("[data-card-expanded]")].some((card) =>
          card.textContent?.includes(name)
        ),
      }
    }, own.name)
    expect(landed).toEqual({ pages: [after], page: after, card: true })
  })
})
