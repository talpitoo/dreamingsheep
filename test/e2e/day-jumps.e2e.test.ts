import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { Browser, HTTPRequest, Page } from "puppeteer"
import superjson from "superjson"
import { BASE, launchBrowser, login, newPage, rpc, sleep, waitForText } from "./helpers"

// The dreams calendar's two day jumps: from the day shown to the nearest day with a dream before
// or after it. Two fixture dreams fifteen days apart in a month of 2020 that holds nothing else
// (the seeded journal is later; other e2e files borrow single days of January and clean up),
// opened from the day between them.
const PREFIX = "e2e-day-jumps-"
const PREVIOUS = '[data-day-jump="previous"]'
const NEXT = '[data-day-jump="next"]'

const two = (n: number) => String(n).padStart(2, "0")
const param = (day: Date) => `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`

// real mouse clicks: in development Next's error overlay (the known hydration warning) lies open
// over the page and would take them
async function hideDevOverlay(page: Page) {
  await page.addStyleTag({ content: "nextjs-portal { display: none !important }" })
}

// a tab's own look, and how strongly its text shows: the alpha of the text's colour times every
// opacity from the text up to the tab (run in the page)
function tabLook(selector: string) {
  const button = document.querySelector<HTMLButtonElement>(selector)!
  const text = button.firstElementChild!
  let textAlpha = Number(getComputedStyle(text).color.match(/[\d.]+/g)![3] ?? 1)
  for (let el: Element | null = text; el && el !== button.parentElement; el = el.parentElement)
    textAlpha *= Number(getComputedStyle(el).opacity)
  const style = getComputedStyle(button)
  return {
    disabled: button.disabled,
    opacity: style.opacity,
    background: style.backgroundColor,
    textAlpha,
  }
}

describe("dreams page: the day jumps", () => {
  const run = `${PREFIX}${Date.now()}`
  const EARLIER = `${run} earlier`
  const LATER = `${run} later`
  let browser: Browser
  let page: Page
  let earlier: Date
  let between: Date
  let later: Date

  async function emptyMonth(): Promise<Date> {
    for (let month = 1; month < 12; month++) {
      const from = new Date(2020, month, 1)
      const to = new Date(2020, month + 1, 1)
      const { status, result } = await rpc(page, "getDreams", {
        where: { dreamAt: { gte: from.toISOString(), lt: to.toISOString() } },
        skip: 0,
        take: 1,
      })
      if (status !== 200) throw new Error(`getDreams: ${status}`)
      if (result.count === 0) return from
    }
    throw new Error("no month of 2020 without dreams for the fixtures")
  }

  async function openDay(day: Date) {
    await page.goto(`${BASE}/dreams?date=${param(day)}`, { waitUntil: "networkidle2" })
    await hideDevOverlay(page)
  }

  // a click on the tab, and the day it opens shows its dream
  async function jump(selector: string, to: Date, title: string) {
    await page.waitForSelector(`${selector}:not([disabled])`, { timeout: 30_000 })
    await page.click(selector)
    await page.waitForFunction(
      (date) => new URLSearchParams(location.search).get("date") === date,
      { timeout: 30_000 },
      param(to)
    )
    await waitForText(page, title)
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    const month = await emptyMonth()
    earlier = new Date(month.getFullYear(), month.getMonth(), 5)
    between = new Date(month.getFullYear(), month.getMonth(), 12)
    later = new Date(month.getFullYear(), month.getMonth(), 20)
    for (const [day, title] of [
      [earlier, EARLIER],
      [later, LATER],
    ] as const) {
      const { status } = await rpc(page, "createDream", {
        dreamAt: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12).toISOString(),
        title,
        description: "a fixture of the day jumps",
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
        symbols: [],
      })
      if (status !== 200) throw new Error(`createDream: ${status}`)
    }
  })
  afterAll(async () => {
    // tolerant on purpose: runs after a test failed midway, and rpc() never throws
    if (page) {
      await page.setOfflineMode(false).catch(() => undefined)
      const left = await rpc(page, "getDreams", { where: { title: { startsWith: PREFIX } } })
      for (const dream of left.result?.dreams ?? [])
        await rpc(page, "deleteDream", { id: dream.id })
    }
    await browser?.close()
  })

  it("from a day between two dreams, previous opens the earlier one and next the later one", async () => {
    await openDay(between)
    await jump(PREVIOUS, earlier, EARLIER)
    // over the empty days in between
    await jump(NEXT, later, LATER)
    await jump(PREVIOUS, earlier, EARLIER)
  })

  it("where no day is later, next is greyed and goes nowhere", async () => {
    const tomorrow = new Date()
    tomorrow.setHours(24, 0, 0, 0)
    const after = await rpc(page, "getDreams", {
      where: { dreamAt: { gte: tomorrow.toISOString() } },
      skip: 0,
      take: 1,
    })
    expect(after.result.count).toBe(0)
    await page.goto(`${BASE}/dreams`, { waitUntil: "networkidle2" })
    // greyed once its answer is in: its text fades (against the other tab's, hovered or not)...
    await vi.waitFor(
      async () => {
        const next = await page.evaluate(tabLook, NEXT)
        const previous = await page.evaluate(tabLook, PREVIOUS)
        expect(next.disabled).toBe(true)
        expect(next.textAlpha).toBeLessThan(previous.textAlpha / 2)
      },
      { timeout: 30_000, interval: 250 }
    )
    // ...and the tab itself does not: the white stays white
    expect(await page.evaluate(tabLook, NEXT)).toMatchObject({
      opacity: "1",
      background: "rgb(255, 255, 255)",
    })
    // the other way there are dreams (the seeded journal)
    await page.waitForSelector(`${PREVIOUS}:not([disabled])`, { timeout: 30_000 })
    expect((await page.evaluate(tabLook, PREVIOUS)).opacity).toBe("1")
  })

  it("glued to the calendar's outer edges, tucked 3px over them, turned, thin enough for a phone", async () => {
    for (const width of [1280, 375, 320]) {
      await page.setViewport({ width, height: 900 })
      try {
        await openDay(between)
        await page.waitForSelector(`${PREVIOUS}:not([disabled])`, { timeout: 30_000 })
        await page.waitForSelector(`${NEXT}:not([disabled])`, { timeout: 30_000 })
        const m = await page.evaluate(
          (previous, next) => {
            // the white box as it shows: the picker's box, cut by what clips it (at 320px the
            // picker is wider than its column)
            const content = document.querySelector(".MuiPickerStaticWrapper-content")!
            let clip: Element | null = content.parentElement
            while (clip && getComputedStyle(clip).overflowX !== "hidden") clip = clip.parentElement
            const box = content.getBoundingClientRect()
            const cut = clip!.getBoundingClientRect()
            const tab = (selector: string) => {
              const button = document.querySelector<HTMLElement>(selector)!
              const style = getComputedStyle(button)
              const rect = button.getBoundingClientRect()
              const arrow = button.querySelector<HTMLElement>("[aria-hidden]")!
              const arrowRect = arrow.getBoundingClientRect()
              // what is drawn on top across the tab's middle, edge to edge (where it lies over the
              // calendar's edge too): the tab itself, or something over it
              const across = [rect.left + 1.5, rect.left + rect.width / 2, rect.right - 1.5]
              const onTopAt = (x: number) => {
                const hit = document.elementFromPoint(x, rect.top + rect.height / 2)
                return !!hit && button.contains(hit)
              }
              return {
                left: rect.left,
                right: rect.right,
                top: rect.top,
                bottom: rect.bottom,
                width: rect.width,
                height: rect.height,
                // where the arrow sits along the tab: 0 at its top end, 1 at its bottom end
                arrowAt: (arrowRect.top + arrowRect.height / 2 - rect.top) / rect.height,
                onTop: across.every(onTopAt),
                fontSize: style.fontSize,
                background: style.backgroundColor,
                // top-left, top-right, bottom-right, bottom-left
                corners: [
                  style.borderTopLeftRadius,
                  style.borderTopRightRadius,
                  style.borderBottomRightRadius,
                  style.borderBottomLeftRadius,
                ],
                text: button.textContent,
                arrow: arrow.textContent,
              }
            }
            return {
              shown: {
                left: Math.max(box.left, cut.left),
                right: Math.min(box.right, cut.right),
                top: box.top,
                bottom: box.bottom,
              },
              previous: tab(previous),
              next: tab(next),
              viewport: innerWidth,
              scrollWidth: document.documentElement.scrollWidth,
            }
          },
          PREVIOUS,
          NEXT
        )
        const at = `at ${width}px`
        // previous outside the left edge 16px up from the bottom, next outside the right edge 16px
        // down from the top, each tucked 3px over that edge and square on that side, so tab and
        // box read as one
        expect(Math.abs(m.previous.right - (m.shown.left + 3)), at).toBeLessThan(0.5)
        expect(Math.abs(m.previous.bottom - (m.shown.bottom - 16)), at).toBeLessThan(0.5)
        expect(Math.abs(m.next.left - (m.shown.right - 3)), at).toBeLessThan(0.5)
        expect(Math.abs(m.next.top - (m.shown.top + 16)), at).toBeLessThan(0.5)
        expect(m.previous.corners).toEqual(["4px", "0px", "0px", "4px"])
        expect(m.next.corners).toEqual(["0px", "4px", "4px", "0px"])
        for (const tab of [m.previous, m.next]) {
          // standing on end and thin: on a phone 16px is all the room beside the calendar
          expect(tab.width, at).toBeLessThanOrEqual(16)
          expect(tab.height, at).toBeGreaterThan(tab.width * 4)
          expect(tab.left, at).toBeGreaterThanOrEqual(0)
          expect(tab.right, at).toBeLessThanOrEqual(m.viewport)
          // nothing of the page lies over it, the calendar's edge included (a click lands on the
          // tab, no letter is cut)
          expect(tab.onTop, at).toBe(true)
          expect(tab.fontSize).toBe("12px")
          expect(tab.background).toBe("rgb(255, 255, 255)")
        }
        // turned -90°: the text runs up the edge, so "«" (where it starts) is at the bottom end
        // and "»" (where it ends) at the top end
        expect(m.previous.text).toContain("go to previous day with a dream")
        expect(m.previous.arrow).toBe("«")
        expect(m.previous.arrowAt, at).toBeGreaterThan(0.9)
        expect(m.next.text).toContain("go to next day with a dream")
        expect(m.next.arrow).toBe("»")
        expect(m.next.arrowAt, at).toBeLessThan(0.1)
        expect(m.scrollWidth, at).toBe(m.viewport)
      } finally {
        await page.setViewport({ width: 1280, height: 900 })
      }
    }
  })

  it("offline, both are gone", async () => {
    await openDay(between)
    await page.waitForSelector(PREVIOUS, { timeout: 30_000 })
    await page.setOfflineMode(true)
    try {
      await page.waitForFunction(
        (previous, next) => !document.querySelector(previous) && !document.querySelector(next),
        { timeout: 30_000 },
        PREVIOUS,
        NEXT
      )
    } finally {
      await page.setOfflineMode(false)
    }
    await page.waitForSelector(PREVIOUS, { timeout: 30_000 })
  })

  it("a dream synced from the outbox moves the tab to its day", async () => {
    // written offline for a day between the earlier dream and the one shown, seeded into Local
    // Storage as the device keeps it. A fresh load syncs it at once, but its createDream is held
    // back: the tab's own lookup answers first, without it
    const synced = new Date(between.getFullYear(), between.getMonth(), 9)
    const SYNCED = `${run} synced`
    const me = await rpc(page, "getCurrentUser", null)
    const outboxKey = `ds.outbox.${me.result.id}`
    await page.evaluate(
      (key: string, raw: string) => localStorage.setItem(key, raw),
      outboxKey,
      superjson.stringify([
        {
          clientId: `${run}-synced`,
          userId: me.result.id,
          values: {
            dreamAt: new Date(synced.getFullYear(), synced.getMonth(), 9, 12).toISOString(),
            title: SYNCED,
            description: "a fixture of the day jumps, written offline",
            type: "REGULAR",
            time: "NIGHT",
            recall: "N_A",
            mood: 3,
            favorite: false,
            symbols: [],
          },
          queuedAt: new Date(),
        },
      ])
    )
    const held = (request: HTTPRequest) => {
      if (request.url().endsWith("/api/rpc/createDream"))
        setTimeout(() => void request.continue().catch(() => undefined), 3000)
      else void request.continue().catch(() => undefined)
    }
    await page.setRequestInterception(true)
    page.on("request", held)
    try {
      await openDay(between)
      await page.waitForSelector(`${PREVIOUS}:not([disabled])`, { timeout: 30_000 })
      // the dream is on the server once the outbox is empty; then give the tab's answer a moment
      await page.waitForFunction(
        (key) => {
          const raw = localStorage.getItem(key)
          return !raw || JSON.parse(raw).json.length === 0
        },
        { timeout: 30_000 },
        outboxKey
      )
      await sleep(2500)
      await jump(PREVIOUS, synced, SYNCED)
    } finally {
      page.off("request", held)
      await page.setRequestInterception(false)
      await page.evaluate((key: string) => localStorage.removeItem(key), outboxKey)
      // the fixtures as the tests above found them
      const left = await rpc(page, "getDreams", { where: { title: { startsWith: SYNCED } } })
      for (const dream of left.result?.dreams ?? [])
        await rpc(page, "deleteDream", { id: dream.id })
    }
  })
})
