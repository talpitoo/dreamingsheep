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
  submitForm,
  waitForText,
} from "./helpers"

const DALECOOPER = { email: "dalecooper@dreamingsheep.net", password: "Password_123" }

// the FAQ promises: dreams and user-created symbols are visible to their owner
// alone; built-in symbols are shared. Two seeded users prove it end to end.
describe("cross-user isolation (dreams + symbols)", () => {
  let browser: Browser
  let zhuangzi: Page
  let dalecooper: Page
  const symbolName = `e2e-private-${Date.now()}`
  const createdDreamIds: number[] = []
  const zhuangziDreamIds: number[] = []
  const dalecooperSymbolIds: number[] = []
  let restoreZhuangzi: (() => Promise<void>) | undefined

  beforeAll(async () => {
    browser = await launchBrowser()
    zhuangzi = await newPage(browser)
    await login(zhuangzi)
    // separate cookie jar for the second user
    const context = await browser.createIncognitoBrowserContext()
    dalecooper = await context.newPage()
    await dalecooper.setViewport({ width: 1280, height: 900 })
    await login(dalecooper, DALECOOPER)
  })
  afterAll(async () => {
    for (const id of createdDreamIds) {
      await rpc(dalecooper, "deleteDream", { id }) // tolerant: already gone is fine
    }
    for (const id of zhuangziDreamIds) await rpc(zhuangzi, "deleteDream", { id })
    for (const id of dalecooperSymbolIds) await rpc(dalecooper, "deleteSymbol", { id })
    await restoreZhuangzi?.() // tolerant: a second restore is harmless
    try {
      await zhuangzi.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
      await sleep(2000)
      await gotoLastPaginationPage(zhuangzi)
      if ((await bodyText(zhuangzi)).includes(symbolName)) {
        await clickTrashInCard(zhuangzi, symbolName)
        await confirmDeletionDialog(zhuangzi)
        await sleep(2000)
      }
    } catch (error) {
      // best effort only
    }
    await browser?.close()
  })

  it("zhuangzi creates a private symbol", async () => {
    await zhuangzi.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
    await sleep(2000)
    await clickButtonWithText(zhuangzi, "New symbol")
    await zhuangzi.waitForSelector('#create-symbol input[name="name"]', { timeout: 15_000 })
    await zhuangzi.type('#create-symbol input[name="name"]', symbolName)
    await submitForm(zhuangzi, "create-symbol")
    await waitForText(zhuangzi, symbolName)
  })

  it("dalecooper cannot see zhuangzi's symbol on his symbols page", async () => {
    await dalecooper.goto(`${BASE}/symbols`, { waitUntil: "networkidle2" })
    await sleep(2500)
    await gotoLastPaginationPage(dalecooper)
    expect(await bodyText(dalecooper)).not.toContain(symbolName)
  })

  it("dalecooper's search autocomplete doesn't offer it either", async () => {
    await dalecooper.goto(`${BASE}/search`, { waitUntil: "networkidle2" })
    await sleep(2000)
    await clickButtonWithText(dalecooper, "Filters")
    await dalecooper.waitForSelector('input[placeholder="type to search symbols..."]', {
      timeout: 15_000,
    })
    await dalecooper.type('input[placeholder="type to search symbols..."]', symbolName)
    await sleep(1500)
    const options = await dalecooper.evaluate(() =>
      [...document.querySelectorAll('li[role="option"]')].map((option) =>
        option.textContent?.trim()
      )
    )
    expect(options).not.toContain(symbolName)
  })

  it("dalecooper cannot find zhuangzi's dreams via search", async () => {
    await dalecooper.goto(`${BASE}/search?q=butterfly`, { waitUntil: "networkidle2" })
    await sleep(2500)
    const text = await bodyText(dalecooper)
    expect(text).toContain("0 results")
    expect(text).not.toContain("The Butterfly Dream")
  })

  it("built-in symbols stay shared: both users see them in Settings", async () => {
    for (const page of [zhuangzi, dalecooper]) {
      await page.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
      await sleep(2500)
      const text = await bodyText(page)
      expect(text).toContain("Predefined symbols")
      expect(text).toContain("unicorn")
    }
  })

  it("a nested include cannot reach another user's dreams or any user row", async () => {
    const own = await rpc(zhuangzi, "getDreams", { take: 5 })
    expect(own.status).toBe(200)
    const shared = own.result.dreams
      .flatMap((dream: any) => dream.symbols)
      .find((symbol: any) => symbol.builtIn === true)
    if (!shared) throw new Error("zhuangzi has no dream with a built-in symbol to share")
    const thatSymbol = { id: shared.id, name: shared.name, code: shared.code }

    const title = `e2e-private-dream-${Date.now()}`
    const secret = `only dalecooper may read this ${Date.now()}`
    let id: number | undefined
    try {
      const created = await rpc(dalecooper, "createDream", {
        dreamAt: new Date().toISOString(),
        title,
        description: secret,
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
        symbols: [thatSymbol],
      })
      expect(created.status).toBe(200)
      id = created.result.id
      createdDreamIds.push(id as number)

      const response = await rpc(zhuangzi, "getDreams", {
        take: 50,
        include: {
          user: true,
          symbols: { include: { dreams: { include: { user: true } }, relatedTo: true } },
        },
      })
      expect(response.status).toBe(200)
      const text = JSON.stringify(response.result)
      // booleans with a message: a failure must never print the response (credentials, dreams)
      expect(text.includes(secret), "another user's dream text is in the response").toBe(false)
      expect(text.includes(title), "another user's dream title is in the response").toBe(false)
      expect(text.includes('"hashedPassword"'), "a user row is in the response").toBe(false)
      const dreams = response.result.dreams
      expect(dreams.length).toBeGreaterThan(0)
      for (const dream of dreams) {
        expect("user" in dream, "dream carries a user row").toBe(false)
        for (const symbol of dream.symbols) {
          expect("dreams" in symbol, "symbol carries its dreams").toBe(false)
          expect("relatedTo" in symbol, "symbol carries relatedTo").toBe(false)
        }
      }
      expect(
        dreams.some((dream: any) => dream.symbols.some((symbol: any) => symbol.id === shared.id))
      ).toBe(true)
    } finally {
      if (id !== undefined) await rpc(dalecooper, "deleteDream", { id })
    }
  })

  it("a dream cannot be tagged with another user's private symbol", async () => {
    const own = await rpc(zhuangzi, "getDreams", { take: 5 })
    expect(own.status).toBe(200)
    const shared = own.result.dreams
      .flatMap((dream: any) => dream.symbols)
      .find((symbol: any) => symbol.builtIn === true)
    if (!shared) throw new Error("zhuangzi has no dream with a built-in symbol to use")
    const builtIn = { id: shared.id, name: shared.name, code: shared.code }

    const symbolName = `e2e-private-${Date.now()}-symbol`
    const secret = `dalecooper's private note ${Date.now()}`
    let foreignId: number | undefined
    let dreamId: number | undefined
    try {
      const symbol = await rpc(dalecooper, "createSymbol", {
        name: symbolName,
        code: symbolName,
        description: secret,
      })
      expect(symbol.status).toBe(200)
      foreignId = symbol.result.id
      dalecooperSymbolIds.push(foreignId as number)
      const foreign = { id: foreignId, name: "x", code: "x" }

      // booleans with a message: a failure must never print another user's data
      const leaks = (value: unknown) => {
        const text = JSON.stringify(value)
        return text.includes(symbolName) || text.includes(secret)
      }
      const symbolIds = (symbols: any[]) => symbols.map((item) => item.id)

      const input = {
        title: `e2e-private-dream-${Date.now()}`,
        description: "a dream with a borrowed symbol",
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
      }
      const created = await rpc(zhuangzi, "createDream", {
        ...input,
        dreamAt: "2020-01-01T03:00:00.000Z",
        symbols: [builtIn, foreign],
      })
      expect(created.status, "createDream was refused").toBe(200)
      dreamId = created.result.id
      zhuangziDreamIds.push(dreamId as number)

      const listed = await rpc(zhuangzi, "getDreams", { where: { id: dreamId } })
      expect(listed.status).toBe(200)
      expect(listed.result.dreams.length).toBe(1)
      expect(
        symbolIds(listed.result.dreams[0].symbols),
        "the dream is not tagged with exactly the built-in symbol"
      ).toEqual([builtIn.id])
      expect(leaks(listed.result), "another user's symbol is in getDreams").toBe(false)

      const updated = await rpc(zhuangzi, "updateDream", {
        ...input,
        id: dreamId,
        symbols: [foreign],
      })
      expect(updated.status, "updateDream was refused").toBe(200)
      expect(leaks(updated.result), "another user's symbol is in the updateDream result").toBe(
        false
      )
      expect(updated.result.symbols.length, "updateDream kept a foreign symbol").toBe(0)

      const again = await rpc(zhuangzi, "getDreams", { where: { id: dreamId } })
      expect(again.result.dreams[0].symbols.length, "getDreams shows a foreign symbol").toBe(0)
      expect(leaks(again.result), "another user's symbol is in getDreams after update").toBe(false)

      const single = await rpc(zhuangzi, "getDream", { id: dreamId })
      expect(single.status).toBe(200)
      expect(single.result.symbols.length, "getDream shows a foreign symbol").toBe(0)
      expect(leaks(single.result), "another user's symbol is in getDream").toBe(false)
    } finally {
      if (dreamId !== undefined) await rpc(zhuangzi, "deleteDream", { id: dreamId })
      if (foreignId !== undefined) await rpc(dalecooper, "deleteSymbol", { id: foreignId })
    }
  })

  it("a user cannot relate another user's private symbol to themselves", async () => {
    const symbolName = `e2e-private-${Date.now()}-related`
    const secret = `dalecooper's related note ${Date.now()}`
    const fields = [
      "id",
      "email",
      "username",
      "trackSleepingTime",
      "advancedCharting",
      "electricSheep",
    ] as const
    const pick = (user: any) => Object.fromEntries(fields.map((field) => [field, user?.[field]]))
    // the ids of the symbols zhuangzi has switched on, paged (getSymbols caps `take` at 250)
    const relatedIds = async () => {
      const ids: number[] = []
      let count = 0
      do {
        const page = await rpc(zhuangzi, "getSymbols", {
          where: { relatedTo: { some: { id: me.id } } },
          orderBy: { id: "asc" },
          skip: ids.length,
          take: 250,
        })
        expect(page.status, "getSymbols was refused").toBe(200)
        count = page.result.count
        ids.push(...page.result.symbols.map((symbol: any) => symbol.id))
        if (page.result.symbols.length === 0) break
      } while (ids.length < count)
      expect(ids.length, "the related set was not read completely").toBe(count)
      return ids.sort((a, b) => a - b)
    }
    const restore = async () => {
      await rpc(zhuangzi, "updateUser", {
        ...me,
        relatedSymbols: relatedBefore.map((id) => ({ id })),
      })
    }

    const current = await rpc(zhuangzi, "getCurrentUser", null)
    expect(current.status, "getCurrentUser was refused").toBe(200)
    const me = pick(current.result) as any
    const relatedBefore = await relatedIds()
    restoreZhuangzi = restore
    let foreignId: number | undefined
    let dreamId: number | undefined
    try {
      const symbol = await rpc(dalecooper, "createSymbol", {
        name: symbolName,
        code: symbolName,
        description: secret,
      })
      expect(symbol.status).toBe(200)
      foreignId = symbol.result.id
      dalecooperSymbolIds.push(foreignId as number)

      const response = await rpc(zhuangzi, "updateUser", {
        ...me,
        relatedSymbols: [...relatedBefore.map((id) => ({ id })), { id: foreignId }],
      })
      // booleans with a message: a failure must never print another user's data or a hash
      expect(response.status, "updateUser was refused").toBe(200)
      const text = JSON.stringify(response.result)
      expect(text.includes(symbolName), "the symbol name is in the updateUser result").toBe(false)
      expect(text.includes(secret), "the symbol description is in the updateUser result").toBe(
        false
      )
      expect(text.includes("hashedPassword"), "the updateUser result carries the hash").toBe(false)

      const found = await rpc(zhuangzi, "getAutocompleteSymbols", { where: { id: foreignId } })
      expect(found.status, "getAutocompleteSymbols was refused").toBe(200)
      expect(
        JSON.stringify(found.result).includes(symbolName),
        "the foreign symbol is offered in autocomplete"
      ).toBe(false)
      expect(
        (await relatedIds()).join(",") === relatedBefore.join(","),
        "the related set changed"
      ).toBe(true)

      const created = await rpc(zhuangzi, "createDream", {
        title: `e2e-private-dream-${Date.now()}`,
        description: "a dream with a symbol related by the back door",
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
        dreamAt: "2020-01-01T03:00:00.000Z",
        symbols: [{ id: foreignId, name: "x", code: "x" }],
      })
      expect(created.status, "createDream was refused").toBe(200)
      dreamId = created.result.id
      zhuangziDreamIds.push(dreamId as number)
      const listed = await rpc(zhuangzi, "getDreams", { where: { id: dreamId } })
      expect(listed.result.dreams.length, "the dream was not found").toBe(1)
      expect(
        listed.result.dreams[0].symbols.length,
        "the dream is tagged with a foreign symbol"
      ).toBe(0)
    } finally {
      if (dreamId !== undefined) await rpc(zhuangzi, "deleteDream", { id: dreamId })
      await restore()
      if (foreignId !== undefined) await rpc(dalecooper, "deleteSymbol", { id: foreignId })
    }
    const after = await rpc(zhuangzi, "getCurrentUser", null)
    expect(
      JSON.stringify(pick(after.result)) === JSON.stringify(me),
      "zhuangzi's user fields were not restored"
    ).toBe(true)
    expect(
      (await relatedIds()).join(",") === relatedBefore.join(","),
      "zhuangzi's related set was not restored"
    ).toBe(true)
  })
})
