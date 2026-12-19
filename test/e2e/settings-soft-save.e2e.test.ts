import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import {
  BASE,
  clickButtonWithText,
  launchBrowser,
  login,
  newPage,
  rpc,
  sleep,
  softNavigate,
  submitForm,
} from "./helpers"
import { ITEMS_PER_PAGE } from "src/core/constants/general"

// A Settings save no longer reloads the page (maintainer, 2026-12-19). Until then every Update
// ended in a full reload, since 2023, because without one the rest of the app kept showing what
// it had loaded before the save: a built-in symbol switched off still in the dream form's picker,
// the symbols page's pagination off by the symbols that came or went, a link to a symbol landing
// on the wrong page, a card saved later undoing the card saved before. Each test here is one of
// those, and none of them leaves the document it started in: every step after the first `goto`
// is a click or a client-side navigation, so a stale answer has nowhere to hide.
//
// zhuangzi's own switches and built-in symbols are put back as they were found.
describe("a Settings save without a page reload", () => {
  let browser: Browser
  let page: Page
  let me: {
    id: number
    email: string
    username: string
    trackSleepingTime: boolean
    advancedCharting: boolean
    electricSheep: boolean
  }
  let relatedBefore: { id: number }[]
  let builtIns: { id: number; name: string }[]
  // a symbol of the test's own, never on a dream: with every built-in switched off it is on the
  // first page of the symbols list, with all of them on it is the very last card
  let ownSymbol: { id: number; name: string } | undefined
  // a symbol of the test's own that shares its name with a built-in one
  let twin: { id: number; name: string } | undefined

  const flags = async () => (await rpc<typeof me>(page, "getCurrentUser", null)).result!
  const related = async () =>
    (await rpc<{ relatedSymbols: { id: number }[] }>(page, "getUser", { id: me.id }))
      .result!.relatedSymbols.map((symbol) => symbol.id)
      .sort((a, b) => a - b)
  // straight to the server: how a test arranges what it starts from (and puts things back)
  const store = (changes: Record<string, unknown>) =>
    rpc(page, "updateUser", { id: me.id, username: me.username, ...changes })

  async function openSettings() {
    await page.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
    await page.waitForSelector('#bedtime input[type="checkbox"]', { timeout: 30_000 })
    await sleep(500)
    // whatever replaces this document takes the mark with it
    await page.evaluate(() => {
      ;(window as unknown as { sameDocument?: boolean }).sameDocument = true
    })
  }
  const sameDocument = () =>
    page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument === true)
  const bodyHas = (text: string) =>
    page.evaluate((text) => document.body.innerText.includes(text), text)

  async function openCard(formId: string) {
    await page.evaluate((formId) => {
      ;(
        document.querySelector(`#${formId} button[aria-label^="edit"]`) as HTMLElement | null
      )?.click()
    }, formId)
    await page.waitForSelector(`button[type="submit"][form="${formId}"]`, { timeout: 15_000 })
    await sleep(300)
  }
  async function update(formId: string) {
    await submitForm(page, formId)
    // saved: the card is back at rest, with its pencil
    await page.waitForFunction(
      (formId) => !document.querySelector(`button[type="submit"][form="${formId}"]`),
      { timeout: 30_000 },
      formId
    )
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 30_000 }).catch(() => undefined)
  }
  const box = (formId: string) =>
    page.evaluate(
      (formId) =>
        (document.querySelector(`#${formId} input[type="checkbox"]`) as HTMLInputElement).checked,
      formId
    )
  async function flip(formId: string) {
    await openCard(formId)
    await page.evaluate((formId) => {
      ;(document.querySelector(`#${formId} input[type="checkbox"]`) as HTMLElement).click()
    }, formId)
    await sleep(200)
    await update(formId)
  }
  // the built-in symbols' toggles on the open (or resting) Predefined symbols card
  const pressed = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#symbols .MuiToggleButtonGroup-root button")]
        .filter((button) => button.getAttribute("aria-pressed") === "true")
        .map((button) => button.textContent?.trim() ?? "")
    )
  async function toggleSymbol(name: string) {
    const clicked = await page.evaluate((name) => {
      const button = [
        ...document.querySelectorAll("#symbols .MuiToggleButtonGroup-root button"),
      ].find((candidate) => candidate.textContent?.trim() === name) as HTMLElement | undefined
      button?.click()
      return !!button
    }, name)
    if (!clicked) throw new Error(`no toggle for the built-in symbol "${name}"`)
    await sleep(200)
  }
  async function selectAll(on: boolean) {
    await page.evaluate((on) => {
      const all = document.querySelector('#symbols input[type="checkbox"]') as HTMLInputElement
      if (all.checked !== on) all.click()
    }, on)
    await sleep(200)
  }
  // what the symbol picker (the search page's Filters panel: the dream form's own) offers for a name
  async function pickerOffers(name: string) {
    await softNavigate(page, "/search")
    await clickButtonWithText(page, "Filters")
    const field = 'input[placeholder="type to search symbols..."]'
    await page.waitForSelector(field, { timeout: 15_000 })
    await page.type(field, name)
    await sleep(1500)
    return page.evaluate(() =>
      [...document.querySelectorAll('li[role="option"]')].map((option) =>
        option.textContent?.trim()
      )
    )
  }

  // The dream form's own picker, typed into: `scope` is the form it sits in. What it offers.
  const PICKER = 'input[placeholder="type to search symbols..."]'
  async function offered(scope: string, name: string) {
    await page.waitForSelector(`${scope} ${PICKER}`, { timeout: 15_000 })
    await page.type(`${scope} ${PICKER}`, name)
    await sleep(1000)
    return page.evaluate(() =>
      [...document.querySelectorAll('li[role="option"]')].map(
        (option) => option.textContent?.trim() ?? ""
      )
    )
  }
  // ...of a new dream, on the dreams page
  async function newDreamOffers(name: string) {
    await softNavigate(page, "/dreams")
    await clickButtonWithText(page, "New dream")
    await page.waitForSelector('#create-dream input[name="title"]', { timeout: 15_000 })
    await clickButtonWithText(page, "More")
    return offered("#create-dream", name)
  }
  // ...of a dream that is edited, on the search page (every dream is listed there)
  async function editedDreamOffers(name: string) {
    await softNavigate(page, "/search")
    await page.waitForSelector('button[aria-label="edit dream"]', { timeout: 15_000 })
    await page.evaluate(() =>
      (document.querySelector('button[aria-label="edit dream"]') as HTMLElement).click()
    )
    await page.waitForSelector('form[id^="update-dream_"]', { timeout: 15_000 })
    await clickButtonWithText(page, "More")
    return offered('form[id^="update-dream_"]', name)
  }
  // The picker's own request, held back: what the picker then shows is what the app already had
  // when the page opened. (A cached list is shown first and asked for again behind it, so on a
  // slow connection an old list is what a dream would be tagged from.)
  const holdPickerRequests = () =>
    page.evaluate(() => {
      const held = window as unknown as { realFetch?: typeof fetch }
      if (held.realFetch) return
      held.realFetch = window.fetch
      window.fetch = (input, init) =>
        String(input instanceof Request ? input.url : input).includes("getAutocompleteSymbols")
          ? new Promise<Response>(() => undefined)
          : held.realFetch!(input, init)
    })
  const releasePickerRequests = () =>
    page.evaluate(() => {
      const held = window as unknown as { realFetch?: typeof fetch }
      if (held.realFetch) window.fetch = held.realFetch
      delete held.realFetch
    })
  async function saveSymbols(change: () => Promise<void>) {
    await softNavigate(page, "/settings")
    await openCard("symbols")
    await change()
    await update("symbols")
  }
  // the symbols list as the server has it: one page of it, and where a symbol stands in it
  const listPage = async (number: number) =>
    (
      await rpc<{ symbols: { id: number; name: string }[]; count: number }>(
        page,
        "getSymbolsWithUsage",
        { skip: (number - 1) * ITEMS_PER_PAGE, take: ITEMS_PER_PAGE }
      )
    ).result!
  const pageOf = async (id: number) =>
    Math.ceil(
      (
        await rpc<{ symbolPosition: number }>(page, "getSymbolsWithUsage", {
          skip: 0,
          take: ITEMS_PER_PAGE,
          positionOfId: id,
        })
      ).result!.symbolPosition / ITEMS_PER_PAGE
    )
  // the symbols page as it shows: the page of the list in the address, the pagination's length
  const symbolsPage = () =>
    page.evaluate(() => {
      const pages = [...document.querySelectorAll(".MuiPagination-ul .MuiPaginationItem-page")]
      return {
        page: Number(new URL(window.location.href).searchParams.get("page") ?? 1),
        lastPage: Number(pages[pages.length - 1]?.textContent ?? 1),
        text: document.body.innerText,
      }
    })
  // dreams of the journal with their symbols, most recent first
  const dreamsWithSymbols = async () =>
    (
      await rpc<{
        dreams: { id: number; title: string; dreamAt: string; symbols: { id: number }[] }[]
      }>(page, "getDreams", { orderBy: { dreamAt: "desc" }, take: 100 })
    ).result!.dreams

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    me = await flags()
    relatedBefore = (
      await rpc<{ relatedSymbols: { id: number }[] }>(page, "getUser", { id: me.id })
    ).result!.relatedSymbols
    builtIns = (
      await rpc<{ id: number; name: string }[]>(page, "getSymbolsWithoutDreams", {
        where: { builtIn: true },
        orderBy: { id: "asc" },
      })
    ).result!
    // more than one page of them, or switching them on and off would move nothing
    expect(builtIns.length).toBeGreaterThan(ITEMS_PER_PAGE)
  })
  afterAll(async () => {
    try {
      await releasePickerRequests()
      if (ownSymbol) await rpc(page, "deleteSymbol", { id: ownSymbol.id })
      if (twin) await rpc(page, "deleteSymbol", { id: twin.id })
      if (me)
        await store({
          trackSleepingTime: me.trackSleepingTime,
          advancedCharting: me.advancedCharting,
          relatedSymbols: relatedBefore,
        })
    } finally {
      await browser?.close()
    }
  })

  it("saves a card in place: the same document, the box as it was saved", async () => {
    await openSettings()
    await flip("bedtime")
    expect(await sameDocument()).toBe(true)
    expect((await flags()).trackSleepingTime).toBe(!me.trackSleepingTime)
    expect(await box("bedtime")).toBe(!me.trackSleepingTime)
    // and back, from the card as the save left it
    await flip("bedtime")
    expect(await sameDocument()).toBe(true)
    expect((await flags()).trackSleepingTime).toBe(me.trackSleepingTime)
    expect(await box("bedtime")).toBe(me.trackSleepingTime)
  })

  it("a card saved later does not undo a card saved before it", async () => {
    await openSettings()
    await flip("bedtime")
    await flip("advanced-charting")
    expect(await flags()).toMatchObject({
      trackSleepingTime: !me.trackSleepingTime,
      advancedCharting: !me.advancedCharting,
    })
    await flip("advanced-charting")
    await flip("bedtime")
    expect(await flags()).toMatchObject({
      trackSleepingTime: me.trackSleepingTime,
      advancedCharting: me.advancedCharting,
    })
    expect(await sameDocument()).toBe(true)
  })

  it("a built-in symbol switched off stays off when another card is saved after it", async () => {
    await store({ relatedSymbols: builtIns.map(({ id }) => ({ id })) })
    const gone = builtIns[0]!
    await openSettings()
    await openCard("symbols")
    await toggleSymbol(gone.name)
    await update("symbols")
    expect(await related()).not.toContain(gone.id)
    // the card that used to send its own old copy of the symbols along
    await flip("bedtime")
    expect(await related()).not.toContain(gone.id)
    expect(await related()).toHaveLength(builtIns.length - 1)
    await flip("bedtime")
    expect(await related()).not.toContain(gone.id)
    expect(await sameDocument()).toBe(true)
  })

  it("Cancel puts the symbols' toggles back, and a later Update saves only what is shown", async () => {
    await store({ relatedSymbols: builtIns.map(({ id }) => ({ id })) })
    const [first, second] = [builtIns[0]!, builtIns[1]!]
    await openSettings()
    await openCard("symbols")
    expect(await pressed()).toContain(first.name)
    await toggleSymbol(first.name)
    expect(await pressed()).not.toContain(first.name)
    await clickButtonWithText(page, "Cancel")
    await sleep(500)
    // at rest again, as it is stored
    expect(await pressed()).toContain(first.name)
    // the next edit starts from there: the cancelled click does not come back with it
    await openCard("symbols")
    expect(await pressed()).toContain(first.name)
    await toggleSymbol(second.name)
    await update("symbols")
    const stored = await related()
    expect(stored).toContain(first.id)
    expect(stored).not.toContain(second.id)
    expect(await pressed()).toContain(first.name)
    expect(await pressed()).not.toContain(second.name)
  })

  it("the symbol picker follows the built-in symbols, on a page reached without a reload", async () => {
    await store({ relatedSymbols: builtIns.map(({ id }) => ({ id })) })
    const symbol = builtIns[0]!
    await openSettings()
    // the picker's list as it was before the change, so that there is an old answer to go stale
    expect(await pickerOffers(symbol.name)).toContain(symbol.name)

    await softNavigate(page, "/settings")
    await openCard("symbols")
    await toggleSymbol(symbol.name)
    await update("symbols")
    expect(await pickerOffers(symbol.name)).not.toContain(symbol.name)

    await softNavigate(page, "/settings")
    await openCard("symbols")
    await toggleSymbol(symbol.name)
    await update("symbols")
    expect(await pickerOffers(symbol.name)).toContain(symbol.name)
    expect(await sameDocument()).toBe(true)
  })

  it("the symbols page counts and links right after the built-in symbols changed", async () => {
    const name = `e2e-soft-save-${Date.now()}`
    ownSymbol = (
      await rpc<{ id: number; name: string }>(page, "createSymbol", {
        name,
        code: "",
        description: "",
        picture: "",
        icon: "lucidicon-tag",
        builtIn: false,
      })
    ).result!
    const link = `/symbols?id=${ownSymbol.id}`
    const position = async () =>
      (
        await rpc<{ symbolPosition: number; count: number }>(page, "getSymbolsWithUsage", {
          skip: 0,
          take: ITEMS_PER_PAGE,
          positionOfId: ownSymbol!.id,
        })
      ).result!
    // the page of the list the link ended on, whether the linked card is on it (expanded, as a
    // linked card is) and how long the pagination says the list is
    const shown = () =>
      page.evaluate((name) => {
        const pages = [...document.querySelectorAll(".MuiPagination-ul .MuiPaginationItem-page")]
        return {
          page: new URL(window.location.href).searchParams.get("page") ?? "1",
          card: [...document.querySelectorAll("[data-card-expanded]")].some((card) =>
            card.textContent?.includes(name)
          ),
          lastPage: Number(pages[pages.length - 1]?.textContent ?? 1),
        }
      }, ownSymbol!.name)

    // every built-in symbol off: the list is the user's own symbols, this one near the top
    await store({ relatedSymbols: [] })
    await openSettings()
    await softNavigate(page, link)
    const few = await position()
    expect(await shown()).toEqual({
      page: String(Math.ceil(few.symbolPosition / ITEMS_PER_PAGE)),
      card: true,
      lastPage: Math.ceil(few.count / ITEMS_PER_PAGE),
    })

    // all of them on, in Settings: this symbol is now the last card of a much longer list
    await softNavigate(page, "/settings")
    await openCard("symbols")
    await selectAll(true)
    await update("symbols")
    expect(await related()).toHaveLength(builtIns.length)
    const many = await position()
    expect(many.count).toBe(few.count + builtIns.length)
    expect(Math.ceil(many.symbolPosition / ITEMS_PER_PAGE)).toBeGreaterThan(
      Math.ceil(few.symbolPosition / ITEMS_PER_PAGE)
    )

    // the same link again: the page it is on now, and a pagination as long as the list
    await softNavigate(page, link)
    expect(await shown()).toEqual({
      page: String(Math.ceil(many.symbolPosition / ITEMS_PER_PAGE)),
      card: true,
      lastPage: Math.ceil(many.count / ITEMS_PER_PAGE),
    })

    // and the other way round
    await softNavigate(page, "/settings")
    await openCard("symbols")
    await selectAll(false)
    await update("symbols")
    await softNavigate(page, link)
    expect(await shown()).toEqual({
      page: String(Math.ceil(few.symbolPosition / ITEMS_PER_PAGE)),
      card: true,
      lastPage: Math.ceil(few.count / ITEMS_PER_PAGE),
    })
    expect(await sameDocument()).toBe(true)
  })

  it("the other pages follow the switches without a reload: the bedtime form, the advanced charts", async () => {
    await store({ trackSleepingTime: false, advancedCharting: false })
    await openSettings()
    // both pages seen once with the switches off, so that they have something old to show
    await softNavigate(page, "/dreams")
    expect(await page.$("#sleepingTime")).toBeNull()
    await softNavigate(page, "/stats")
    expect(await page.$("#advanced-stats")).toBeNull()

    await softNavigate(page, "/settings")
    await flip("bedtime")
    await flip("advanced-charting")
    await softNavigate(page, "/dreams")
    await page.waitForSelector("#sleepingTime", { timeout: 15_000 })
    await softNavigate(page, "/stats")
    await page.waitForSelector("#advanced-stats", { timeout: 15_000 })

    await softNavigate(page, "/settings")
    await flip("bedtime")
    await flip("advanced-charting")
    await softNavigate(page, "/dreams")
    expect(await page.$("#sleepingTime")).toBeNull()
    await softNavigate(page, "/stats")
    expect(await page.$("#advanced-stats")).toBeNull()
    expect(await sameDocument()).toBe(true)
  })

  it("the dream form's dropdown follows at once, for a new dream and for an edited one", async () => {
    await store({ relatedSymbols: builtIns.map(({ id }) => ({ id })) })
    // a built-in symbol on none of the dreams: an edited dream's own symbols are not offered again
    const used = new Set(
      (await dreamsWithSymbols()).flatMap((dream) => dream.symbols.map(({ id }) => id))
    )
    const symbol = builtIns.find(({ id }) => !used.has(id))!
    expect(symbol).toBeDefined()
    await openSettings()
    // both forms seen once with the symbol on: the list they share is in the app's memory
    expect(await newDreamOffers(symbol.name)).toContain(symbol.name)
    expect(await editedDreamOffers(symbol.name)).toContain(symbol.name)

    await saveSymbols(() => toggleSymbol(symbol.name))
    await holdPickerRequests()
    try {
      const offers = await newDreamOffers(symbol.name)
      expect(offers).not.toContain(symbol.name)
      // the name is free again: it can be made a symbol of one's own
      expect(offers).toContain(`Add "${symbol.name}"`)
      expect(await editedDreamOffers(symbol.name)).not.toContain(symbol.name)
    } finally {
      await releasePickerRequests()
    }

    await saveSymbols(() => toggleSymbol(symbol.name))
    await holdPickerRequests()
    try {
      const offers = await newDreamOffers(symbol.name)
      expect(offers).toContain(symbol.name)
      expect(offers).not.toContain(`Add "${symbol.name}"`)
      expect(await editedDreamOffers(symbol.name)).toContain(symbol.name)
    } finally {
      await releasePickerRequests()
    }
    expect(await sameDocument()).toBe(true)
  })

  it("a typed name that is also a built-in symbol's: on, off, and with a symbol of one's own by that name", async () => {
    await store({ relatedSymbols: builtIns.map(({ id }) => ({ id })) })
    const builtIn = builtIns[builtIns.length - 1]!
    const named = (offers: string[]) => offers.filter((offer) => offer === builtIn.name).length
    const add = `Add "${builtIn.name}"`
    await openSettings()

    // switched on: the name is the built-in symbol, and there is nothing to add
    let offers = await newDreamOffers(builtIn.name)
    expect(named(offers)).toBe(1)
    expect(offers).not.toContain(add)

    // switched off: the name is nobody's, and typing it offers to make it one's own
    await saveSymbols(() => toggleSymbol(builtIn.name))
    offers = await newDreamOffers(builtIn.name)
    expect(named(offers)).toBe(0)
    expect(offers).toContain(add)

    // a symbol of one's own by that name, and the built-in one switched on again: both are
    // there, two symbols that share a name (they are told apart by id, never by name)
    twin = (
      await rpc<{ id: number; name: string }>(page, "createSymbol", {
        name: builtIn.name,
        code: "",
        description: "",
        picture: "",
        icon: "lucidicon-tag",
        builtIn: false,
      })
    ).result!
    expect(twin.id).not.toBe(builtIn.id)
    await saveSymbols(() => toggleSymbol(builtIn.name))
    await holdPickerRequests()
    try {
      offers = await newDreamOffers(builtIn.name)
      expect(named(offers)).toBe(2)
      expect(offers).not.toContain(add)
    } finally {
      await releasePickerRequests()
    }

    // the built-in one off again: the name is still taken, by one's own symbol alone
    await saveSymbols(() => toggleSymbol(builtIn.name))
    await holdPickerRequests()
    try {
      offers = await newDreamOffers(builtIn.name)
      expect(named(offers)).toBe(1)
      expect(offers).not.toContain(add)
    } finally {
      await releasePickerRequests()
    }
    // and the symbols page lists it once, under its own name
    await softNavigate(page, `/symbols?id=${twin.id}`)
    expect((await symbolsPage()).page).toBe(await pageOf(twin.id))
    expect(await sameDocument()).toBe(true)
  })

  it("the symbols page's own pagination, clicked through after the list grew and shrank", async () => {
    await store({ relatedSymbols: [] })
    await openSettings()
    await softNavigate(page, "/symbols")
    const few = await listPage(1)
    const fewPages = Math.max(1, Math.ceil(few.count / ITEMS_PER_PAGE))
    let shown = await symbolsPage()
    expect(shown.lastPage).toBe(fewPages)
    for (const symbol of few.symbols) expect(shown.text).toContain(symbol.name)

    // every built-in symbol on: the list is pages longer, and its last page is a new one
    await saveSymbols(() => selectAll(true))
    await softNavigate(page, "/symbols")
    const many = await listPage(1)
    const manyPages = Math.ceil(many.count / ITEMS_PER_PAGE)
    expect(many.count).toBe(few.count + builtIns.length)
    expect(manyPages).toBeGreaterThan(fewPages)
    shown = await symbolsPage()
    expect(shown.lastPage).toBe(manyPages)
    for (const symbol of many.symbols) expect(shown.text).toContain(symbol.name)
    // to the last page by the pagination itself, and to the second one
    for (const number of [manyPages, 2]) {
      await page.evaluate((number) => {
        const item = [
          ...document.querySelectorAll(".MuiPagination-ul .MuiPaginationItem-page"),
        ].find((candidate) => candidate.textContent === String(number)) as HTMLElement
        item.click()
      }, number)
      await page.waitForNetworkIdle({ idleTime: 500, timeout: 30_000 }).catch(() => undefined)
      await sleep(1000)
      shown = await symbolsPage()
      expect(shown.page).toBe(number)
      expect(shown.lastPage).toBe(manyPages)
      const expected = await listPage(number)
      expect(expected.symbols.length).toBeGreaterThan(0)
      for (const symbol of expected.symbols) expect(shown.text).toContain(symbol.name)
    }

    // all of them off again, and an address that still names the long list's last page: there
    // is no such page any more, and the list shows its own last one instead of nothing
    await saveSymbols(() => selectAll(false))
    await softNavigate(page, `/symbols?page=${manyPages}`)
    await sleep(1000)
    shown = await symbolsPage()
    expect(shown.page).toBe(fewPages)
    expect(shown.lastPage).toBe(fewPages)
    const last = await listPage(fewPages)
    expect(last.symbols.length).toBeGreaterThan(0)
    for (const symbol of last.symbols) expect(shown.text).toContain(symbol.name)
    expect(await sameDocument()).toBe(true)
  })

  it("a dream's link to its symbol lands on that symbol's page, from the dreams page and from Search", async () => {
    await store({ relatedSymbols: builtIns.map(({ id }) => ({ id })) })
    // the symbol of a dream that is furthest down the list while every built-in symbol is on
    const dreams = (await dreamsWithSymbols()).filter((dream) => dream.symbols.length > 0)
    expect(dreams.length).toBeGreaterThan(0)
    let pick: { dream: typeof dreams[number]; symbolId: number; page: number } | undefined
    for (const dream of dreams.slice(0, 12))
      for (const symbol of dream.symbols) {
        const number = await pageOf(symbol.id)
        if (!pick || number > pick.page) pick = { dream, symbolId: symbol.id, page: number }
      }
    const { dream, symbolId } = pick!
    const withAll = pick!.page
    const isBuiltIn = builtIns.some(({ id }) => id === symbolId)
    const href = `/symbols?id=${symbolId}`

    await openSettings()
    // every address the app goes through from now on: a link must not visit a wrong page first
    await page.evaluate(() => {
      const seen = window as unknown as {
        visited: string[]
        next: { router: { events: { on: (name: string, fn: (url: string) => void) => void } } }
      }
      seen.visited = []
      seen.next.router.events.on("routeChangeComplete", (url) => seen.visited.push(url))
    })
    const day = await page.evaluate((iso) => {
      const at = new Date(iso)
      const two = (value: number) => String(value).padStart(2, "0")
      return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`
    }, dream.dreamAt)
    async function follow(from: string) {
      await softNavigate(page, from)
      await page.waitForSelector(`a[href="${href}"]`, { timeout: 15_000 })
      await page.evaluate(() => {
        ;(window as unknown as { visited: string[] }).visited = []
      })
      await page.evaluate(
        (href) => (document.querySelector(`a[href="${href}"]`) as HTMLElement).click(),
        href
      )
      await page.waitForFunction(() => window.location.pathname === "/symbols", {
        timeout: 15_000,
      })
      await page.waitForNetworkIdle({ idleTime: 500, timeout: 30_000 }).catch(() => undefined)
      await sleep(1500)
      return page.evaluate((id) => {
        const visited = (window as unknown as { visited: string[] }).visited
        return {
          pages: [
            ...new Set(
              visited
                .map((url) => new URL(url, window.location.origin).searchParams.get("page"))
                .filter((number): number is string => number !== null)
                .map(Number)
            ),
          ],
          page: Number(new URL(window.location.href).searchParams.get("page") ?? 1),
          named: new URL(window.location.href).searchParams.get("id") === String(id),
          expanded: document.querySelectorAll("[data-card-expanded]").length,
        }
      }, symbolId)
    }
    const from = [`/dreams?date=${day}`, `/search?q=${encodeURIComponent(dream.title)}`]

    for (const start of from)
      expect(await follow(start), start).toEqual({
        pages: [withAll],
        page: withAll,
        named: true,
        expanded: 1,
      })

    // every other built-in symbol off: the same symbol is far up a short list now
    await saveSymbols(async () => {
      await selectAll(false)
      if (isBuiltIn) await toggleSymbol(builtIns.find(({ id }) => id === symbolId)!.name)
    })
    const withFew = await pageOf(symbolId)
    expect(withFew).toBeLessThan(withAll)
    for (const start of from)
      expect(await follow(start), start).toEqual({
        pages: [withFew],
        page: withFew,
        named: true,
        expanded: 1,
      })

    // and all of them on again
    await saveSymbols(() => selectAll(true))
    expect(await pageOf(symbolId)).toBe(withAll)
    for (const start of from)
      expect(await follow(start), start).toEqual({
        pages: [withAll],
        page: withAll,
        named: true,
        expanded: 1,
      })
    expect(await sameDocument()).toBe(true)
  })

  // The address is the account: confirmed by mail at signup, and the Account card shows it in a
  // disabled field. The server holds the same line, for a request made by hand too: `updateUser`
  // has no email to write, so whatever address a request names, the stored one stays.
  it("no save changes the email address, whatever a request says", async () => {
    const before = (await flags()).email
    const other = `not-${before}`
    try {
      const saved = await rpc(page, "updateUser", {
        id: me.id,
        username: me.username,
        email: other,
      })
      expect(saved.status).toBe(200)
      expect((await flags()).email).toBe(before)
      // and what the Account card itself sends carries no address at all
      await openSettings()
      await openCard("user")
      const sent: string[] = []
      const listen = (request: { url(): string; postData(): string | undefined }) => {
        if (request.url().endsWith("/api/rpc/updateUser")) sent.push(request.postData() ?? "")
      }
      page.on("request", listen)
      await update("user")
      page.off("request", listen)
      expect(sent).toHaveLength(1)
      expect(Object.keys(JSON.parse(sent[0]!).json).sort()).toEqual(["id", "username"])
      expect((await flags()).email).toBe(before)
    } finally {
      // on a server that still took it: put the address back, or nobody logs in as this user again
      if ((await flags()).email !== before)
        await rpc(page, "updateUser", { id: me.id, username: me.username, email: before })
    }
  })

  // The username is the Account card's own field, like a switch is its card's. Until the review
  // of 2026-12-19 every card sent the name its tab knew (the server asked for one with every
  // save), so a tab that had not heard of a new name put the old one back with a bedtime save.
  it("another card's save leaves the username alone: a name changed elsewhere stays", async () => {
    const before = await flags()
    const elsewhere = `${before.username}-elsewhere`
    await openSettings()
    try {
      // as another tab would: the name changes on the server, and this page has not asked again
      expect((await rpc(page, "updateUser", { id: me.id, username: elsewhere })).status).toBe(200)
      const sent: string[] = []
      const listen = (request: { url(): string; postData(): string | undefined }) => {
        if (request.url().endsWith("/api/rpc/updateUser")) sent.push(request.postData() ?? "")
      }
      page.on("request", listen)
      await flip("bedtime")
      page.off("request", listen)
      expect(sent).toHaveLength(1)
      expect(Object.keys(JSON.parse(sent[0]!).json).sort()).toEqual(["id", "trackSleepingTime"])
      const after = await flags()
      expect(after.trackSleepingTime).toBe(!before.trackSleepingTime)
      expect(after.username).toBe(elsewhere)
      expect(await sameDocument()).toBe(true)
    } finally {
      await rpc(page, "updateUser", {
        id: me.id,
        username: before.username,
        trackSleepingTime: before.trackSleepingTime,
      })
    }
  })

  // The password card closes when the page has caught up with the change, like every other card,
  // and until then its buttons wait. They were enabled again as soon as the change itself was
  // answered, with the old current password still in its field: a second Update was refused as
  // "Wrong password" for a change that had gone through. Here the change is answered by the test
  // (the demo user's password stays what it is) and the page's refresh after it is held back.
  it("the password card's buttons wait until the page has caught up with the change", async () => {
    await openSettings()
    // this card's pencil has a name of its own
    await page.evaluate(() =>
      (
        document.querySelector(
          '#change-password button[aria-label="change password"]'
        ) as HTMLElement
      ).click()
    )
    await page.waitForSelector('#change-password input[name="currentPassword"]', {
      timeout: 15_000,
    })
    await sleep(300)
    await page.type('#change-password input[name="currentPassword"]', "the current one")
    await page.type('#change-password input[name="password"]', "a new one of sixteen")
    await page.type('#change-password input[name="passwordConfirmation"]', "a new one of sixteen")
    await page.evaluate(() => {
      const staged = window as unknown as {
        realFetch?: typeof fetch
        changes: number
        asked: boolean
        release?: () => void
      }
      staged.realFetch = window.fetch
      staged.changes = 0
      staged.asked = false
      window.fetch = (input, init) => {
        const url = String(input instanceof Request ? input.url : input)
        if (url.endsWith("/api/rpc/changePassword")) {
          staged.changes += 1
          return Promise.resolve(
            new Response(JSON.stringify({ json: { result: true } }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            })
          )
        }
        if (url.endsWith("/api/rpc/getUser") && !staged.asked) {
          staged.asked = true
          return new Promise<Response>((resolve) => {
            staged.release = () => resolve(staged.realFetch!(input, init))
          })
        }
        return staged.realFetch!(input, init)
      }
    })
    const staged = () =>
      page.evaluate(() => {
        const { changes, asked } = window as unknown as { changes: number; asked: boolean }
        const button = (type: string) =>
          document.querySelector(
            `button[type="${type}"][form="change-password"]`
          ) as HTMLButtonElement | null
        return {
          changes,
          asked,
          update: button("submit")?.disabled ?? null,
          cancel: button("reset")?.disabled ?? null,
        }
      })
    try {
      await submitForm(page, "change-password")
      // the change is answered, and the page asks for the row again: that answer is held back
      await page.waitForFunction(() => (window as unknown as { asked: boolean }).asked, {
        timeout: 15_000,
      })
      await sleep(500)
      expect(await staged()).toEqual({ changes: 1, asked: true, update: true, cancel: true })
      // a second press goes nowhere
      await submitForm(page, "change-password")
      await sleep(500)
      expect((await staged()).changes).toBe(1)
      expect(await bodyHas("Wrong password")).toBe(false)
    } finally {
      await page.evaluate(() => {
        const staged = window as unknown as { release?: () => void }
        staged.release?.()
      })
    }
    // caught up: the card closes
    await page.waitForFunction(
      () => !document.querySelector('button[type="submit"][form="change-password"]'),
      { timeout: 30_000 }
    )
    await page.evaluate(() => {
      const staged = window as unknown as { realFetch?: typeof fetch }
      if (staged.realFetch) window.fetch = staged.realFetch
      delete staged.realFetch
    })
    expect((await staged()).changes).toBe(1)
    expect(await sameDocument()).toBe(true)
  })

  it("the electric sheep is switched on and off where it stands, under its own card", async () => {
    const before = (await flags()).electricSheep
    await openSettings()
    const chatBox = () => page.$("[data-sheep-says] [data-chat-box]").then((box) => box !== null)
    try {
      if (before) await flip("electric-sheep")
      expect(await chatBox()).toBe(false)
      await flip("electric-sheep")
      expect((await flags()).electricSheep).toBe(true)
      await page.waitForSelector("[data-sheep-says] [data-chat-box]", { timeout: 15_000 })
      await flip("electric-sheep")
      expect((await flags()).electricSheep).toBe(false)
      await page.waitForFunction(
        () => !document.querySelector("[data-sheep-says] [data-chat-box]"),
        { timeout: 15_000 }
      )
      expect(await sameDocument()).toBe(true)
    } finally {
      if ((await flags()).electricSheep !== before) {
        await openSettings()
        await flip("electric-sheep")
      }
    }
  })
})
