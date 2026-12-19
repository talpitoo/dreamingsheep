import { QueryClient, QueryObserver } from "@tanstack/react-query"
import superjson from "superjson"
import { afterEach, describe, expect, it, vi } from "vitest"
import { AUTOCOMPLETE_SYMBOLS_QUERY_KEY } from "src/core/offline/persistedQueries"
import { refreshAfterSettingsSave } from "./afterSave"

// the app's own key shape (queryKeyFor in rpc-client.ts)
const key = (name: string, params: unknown = null) => [name, superjson.stringify(params)]

const clients: QueryClient[] = []
function client() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
    // a failed fetch is part of one test: not on the console
    logger: { log: () => undefined, warn: () => undefined, error: () => undefined },
  })
  clients.push(queryClient)
  return queryClient
}
// a query some page on screen is reading: it has an observer
function onScreen(queryClient: QueryClient, queryKey: unknown[], queryFn: () => Promise<unknown>) {
  const observer = new QueryObserver(queryClient, { queryKey, queryFn })
  return observer.subscribe(() => undefined)
}

afterEach(() => {
  for (const queryClient of clients.splice(0)) queryClient.clear()
})

describe("refreshAfterSettingsSave: what the reload after a Settings save did to the cache", () => {
  it("drops the answers no page is showing, so the next page waits for the server", async () => {
    const queryClient = client()
    const firstPage = key("getSymbolsWithUsage", { skip: 0, take: 10 })
    const position = key("getSymbolsWithUsage", { skip: 0, take: 10, positionOfId: 7 })
    const stats = key("getDreams", { where: { dreamAt: { gte: 1 } } })
    queryClient.setQueryData(firstPage, { symbols: [], count: 64 })
    queryClient.setQueryData(position, { symbolPosition: 61, count: 64 })
    queryClient.setQueryData(stats, { dreams: [] })

    await refreshAfterSettingsSave(queryClient, async () => ({ symbols: [] }))

    // an old "this symbol is 61st" would send a link to page 7 of a list that now has one page
    expect(queryClient.getQueryData(position)).toBeUndefined()
    expect(queryClient.getQueryData(firstPage)).toBeUndefined()
    expect(queryClient.getQueryData(stats)).toBeUndefined()
  })

  it("leaves a query that has a reader, even one that is switched off", async () => {
    const queryClient = client()
    const list = key("getSymbolsWithUsage", { skip: 0, take: 10 })
    queryClient.setQueryData(list, { symbols: [], count: 64 })
    // `enabled: false` is what react-query calls inactive: still mounted, and still reading
    const observer = new QueryObserver(queryClient, {
      queryKey: list,
      queryFn: async () => ({ symbols: [], count: 3 }),
      enabled: false,
    })
    const leave = observer.subscribe(() => undefined)

    await refreshAfterSettingsSave(queryClient, async () => ({ symbols: [] }))

    expect(queryClient.getQueryData(list)).toEqual({ symbols: [], count: 64 })
    expect(queryClient.getQueryState(list)?.isInvalidated).toBe(true)
    leave()
  })

  it("keeps what offline mode keeps, marked old", async () => {
    const queryClient = client()
    const day = key("getDreams", { where: { userId: 2 }, skip: 0, take: 100 })
    const month = key("getDreamsByMonth", { month: "2026-12" })
    const bedtime = key("getSleepingTime", { date: "2026-12-19" })
    const names = key("getSymbols", { where: { id: { in: [1] } } })
    const jumpBox = [AUTOCOMPLETE_SYMBOLS_QUERY_KEY, false]
    for (const queryKey of [day, month, bedtime, names, jumpBox])
      queryClient.setQueryData(queryKey, { kept: true })

    await refreshAfterSettingsSave(queryClient, async () => ({ symbols: [] }))

    for (const queryKey of [day, month, bedtime, names, jumpBox]) {
      // still there for a visit without a connection
      expect(queryClient.getQueryData(queryKey)).toEqual({ kept: true })
      // and asked again by the next page that shows it
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true)
    }
  })

  it("asks again for what is on screen, and waits for the user's two answers", async () => {
    const queryClient = client()
    let switches = { trackSleepingTime: false }
    const currentUser = key("getCurrentUser")
    const fetchUser = vi.fn(async () => switches)
    const leave = onScreen(queryClient, currentUser, fetchUser)
    await vi.waitFor(() => expect(queryClient.getQueryData(currentUser)).toEqual(switches))
    // a query on screen that is not kept for offline is not dropped either: it is being read
    const row = key("getUser", { id: 2 })
    const fetchRow = vi.fn(async () => ({ id: 2 }))
    const leaveRow = onScreen(queryClient, row, fetchRow)
    await vi.waitFor(() => expect(queryClient.getQueryData(row)).toEqual({ id: 2 }))

    switches = { trackSleepingTime: true }
    await refreshAfterSettingsSave(queryClient, async () => ({ symbols: [] }))

    // by the time it returns the new answers are in: the card closes on what the server has
    expect(queryClient.getQueryData(currentUser)).toEqual({ trackSleepingTime: true })
    // each asked once more, not twice (the wait joins the request the invalidation started)
    expect(fetchUser).toHaveBeenCalledTimes(2)
    expect(fetchRow).toHaveBeenCalledTimes(2)
    leave()
    leaveRow()
  })

  it("does not wait for the rest of the page: the export card reads the whole journal", async () => {
    const queryClient = client()
    const journal = key("getDreams", { orderBy: { dreamAt: "asc" } })
    let answer: (dreams: unknown) => void = () => undefined
    const fetchJournal = vi
      .fn<[], Promise<unknown>>()
      .mockResolvedValueOnce({ dreams: ["before"] })
      .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    const leave = onScreen(queryClient, journal, fetchJournal)
    await vi.waitFor(() =>
      expect(queryClient.getQueryData(journal)).toEqual({ dreams: ["before"] })
    )

    // returns while the journal is still on its way...
    await refreshAfterSettingsSave(queryClient, async () => ({ symbols: [] }))
    expect(fetchJournal).toHaveBeenCalledTimes(2)
    expect(queryClient.getQueryState(journal)?.fetchStatus).toBe("fetching")
    // ...and the answer lands when it comes
    answer({ dreams: ["after"] })
    await vi.waitFor(() => expect(queryClient.getQueryData(journal)).toEqual({ dreams: ["after"] }))
    leave()
  })

  it("asks for the symbol picker's list right away, cached before or not", async () => {
    const queryClient = client()
    const picker = [AUTOCOMPLETE_SYMBOLS_QUERY_KEY]
    const fresh = { symbols: [{ id: 7, name: "flying" }] }

    // never opened on this device: the list is there after the save
    await refreshAfterSettingsSave(queryClient, async () => fresh)
    expect(queryClient.getQueryData(picker)).toEqual(fresh)

    // cached with a built-in symbol that was just switched off: replaced, not shown first
    queryClient.setQueryData(picker, { symbols: [{ id: 1, name: "OBE" }, ...fresh.symbols] })
    const pickerList = vi.fn(async () => fresh)
    await refreshAfterSettingsSave(queryClient, pickerList)
    expect(pickerList).toHaveBeenCalledTimes(1)
    expect(queryClient.getQueryData(picker)).toEqual(fresh)
  })

  it("a request for the picker's list that left before the save does not win", async () => {
    const queryClient = client()
    const picker = [AUTOCOMPLETE_SYMBOLS_QUERY_KEY]
    const old = { symbols: [{ id: 1, name: "OBE" }] }
    const fresh = { symbols: [] }
    let answerOld: (list: unknown) => void = () => undefined
    // the dreams page's prefetch, still on its way when Update is pressed
    void queryClient.prefetchQuery({
      queryKey: picker,
      queryFn: () => new Promise((resolve) => (answerOld = resolve)),
    })

    await refreshAfterSettingsSave(queryClient, async () => fresh)
    expect(queryClient.getQueryData(picker)).toEqual(fresh)
    // the old answer arrives late, and changes nothing
    answerOld(old)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(queryClient.getQueryData(picker)).toEqual(fresh)
  })

  it("never throws: the save is done, a refresh that fails changes nothing about that", async () => {
    const queryClient = client()
    const picker = [AUTOCOMPLETE_SYMBOLS_QUERY_KEY]
    const before = { symbols: [{ id: 1, name: "OBE" }] }
    queryClient.setQueryData(picker, before)
    const leave = onScreen(queryClient, key("getCurrentUser"), async () => {
      throw new TypeError("Failed to fetch")
    })

    await expect(
      refreshAfterSettingsSave(queryClient, async () => {
        throw new TypeError("Failed to fetch")
      })
    ).resolves.toBeUndefined()
    // the old list stays for offline, marked old: asked again once the connection is back
    expect(queryClient.getQueryData(picker)).toEqual(before)
    expect(queryClient.getQueryState(picker)?.isInvalidated).toBe(true)
    leave()
  })
})
