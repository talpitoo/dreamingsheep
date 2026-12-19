import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import { BASE, launchBrowser, login, newPage, rpc, setCheckboxSetting, sleep } from "./helpers"

// The "calendar" checkbox of the dreams, mood and recall charts (advanced charting): the same
// days as a calendar of squares. Whatever the local DB has switched on is put back afterwards.
describe("stats: a chart as a calendar", () => {
  let browser: Browser
  let page: Page
  let originalAdvanced: boolean | undefined

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    originalAdvanced = await setCheckboxSetting(page, "advanced-charting", true)
  })
  afterAll(async () => {
    if (originalAdvanced !== undefined) {
      await setCheckboxSetting(page, "advanced-charting", originalAdvanced)
    }
    await browser?.close()
  })

  // the Stats page on a range (or on a from–to window), every "calendar" box as the tab
  // remembers it
  async function openStats(
    range: "week" | "month" | "all" | { from: string; to: string },
    width = 1280
  ) {
    await page.setViewport({ width, height: 900 })
    await page.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
    await page.evaluate((range) => {
      const custom = typeof range !== "string"
      window.sessionStorage.setItem("dreamingsheep.stats.range", custom ? "custom" : range)
      if (custom)
        window.sessionStorage.setItem("dreamingsheep.stats.customRange", JSON.stringify(range))
    }, range)
    await page.reload({ waitUntil: "networkidle2" })
    await page.waitForFunction(() => document.body.innerText.includes("matching dream"), {
      timeout: 60_000,
    })
    await sleep(1500)
  }

  // the chart cards by their titles: what each one shows right now
  function cards() {
    return page.evaluate(() =>
      [...document.querySelectorAll(".MuiCard-root")]
        .map((card) => ({
          title: card.querySelector(".MuiTypography-subtitle1")?.textContent?.trim() ?? "",
          box: card.querySelector("label")?.textContent?.trim() ?? null,
          ticked: (card.querySelector('input[type="checkbox"]') as HTMLInputElement | null)
            ?.checked,
          calendar: card.querySelector("[data-stat-calendar]")?.getAttribute("data-stat-calendar"),
          squares: card.querySelectorAll("[data-day]").length,
          // Google's chart, not the tick of the checkbox
          chart: !!card.querySelector('svg[aria-label="A chart."]'),
        }))
        .filter(({ title }) => title)
    )
  }

  async function tick(chart: string) {
    await page.evaluate((chart) => {
      const card = [...document.querySelectorAll(".MuiCard-root")].find(
        (card) => card.querySelector(".MuiTypography-subtitle1")?.textContent?.trim() === chart
      )!
      ;(card.querySelector('input[type="checkbox"]') as HTMLElement).click()
    }, chart)
    await sleep(1200)
  }

  const card = async (title: string) => (await cards()).find((card) => card.title === title)!

  function squares(chart: string) {
    return page.evaluate((chart) => {
      const calendar = document.querySelector(`[data-stat-calendar="${chart}"]`)!
      return [...calendar.querySelectorAll("[data-day]")].map((square) => {
        const rect = square.getBoundingClientRect()
        return {
          day: square.getAttribute("data-day")!,
          strength: Number(square.getAttribute("data-strength")),
          title: square.getAttribute("title") ?? "",
          color: getComputedStyle(square).backgroundColor,
          left: Math.round(rect.left),
          top: Math.round(rect.top),
          width: rect.width,
          height: rect.height,
        }
      })
    }, chart)
  }

  it("the dreams, mood and recall cards have a calendar checkbox, unticked; the others none", async () => {
    await openStats("week")
    await page.evaluate(() => {
      for (const chart of ["dream", "mood", "recall"])
        window.sessionStorage.removeItem(`dreamingsheep.stats.calendar.${chart}`)
    })
    await openStats("week")
    const all = await cards()
    const boxes = Object.fromEntries(all.map(({ title, box }) => [title, box]))
    expect(boxes.dreams).toBe("calendar")
    expect(boxes.mood).toBe("calendar")
    expect(boxes.recall).toBe("calendar")
    expect(boxes.time).toBeNull()
    expect(boxes.type).toBeNull()
    expect(boxes.symbols).toBe("custom only")
    // three boxes with the same word next to them: each one's name says whose it is
    const names = await page.evaluate(() =>
      [...document.querySelectorAll('.MuiCard-root input[type="checkbox"][aria-label]')].map(
        (box) => box.getAttribute("aria-label")
      )
    )
    expect(names).toEqual([
      "dreams chart as a calendar",
      "mood chart as a calendar",
      "recall chart as a calendar",
    ])
    for (const title of ["dreams", "mood", "recall"]) {
      const one = all.find((card) => card.title === title)!
      expect(one.ticked, title).toBe(false)
      expect(one.calendar, title).toBeUndefined()
      expect(one.chart, title).toBe(true)
    }
  })

  it("ticked, a card shows its days as squares instead of the chart, and only that card", async () => {
    await tick("dreams")
    const dream = await card("dreams")
    expect(dream.calendar).toBe("dream")
    expect(dream.chart).toBe(false)
    // a week: seven days, the last one today
    expect(dream.squares).toBe(7)
    const today = await page.evaluate(() => {
      const now = new Date()
      const two = (n: number) => String(n).padStart(2, "0")
      return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
    })
    expect((await squares("dream")).map(({ day }) => day).pop()).toBe(today)
    expect((await card("mood")).calendar).toBeUndefined()
    expect((await card("recall")).calendar).toBeUndefined()
    expect((await card("mood")).chart).toBe(true)
  })

  it("each box is remembered on its own for the tab, and the range still drives the days", async () => {
    await openStats("all")
    const all = await cards()
    expect(all.find(({ title }) => title === "dreams")!.ticked).toBe(true)
    expect(all.find(({ title }) => title === "mood")!.ticked).toBe(false)
    expect(all.find(({ title }) => title === "recall")!.ticked).toBe(false)

    // the same dreams as the line above the charts counts, a square per day of the range
    const matching = await page.evaluate(() =>
      Number(/(\d+) matching dream/.exec(document.body.innerText)![1])
    )
    const days = await squares("dream")
    const inSquares = days.reduce(
      (sum, { title }) => sum + Number(/: (\d+) dream/.exec(title)?.[1] ?? 0),
      0
    )
    expect(matching).toBeGreaterThan(0)
    expect(inSquares).toBe(matching)
    const dates = days.map(({ day }) => day)
    expect(new Set(dates).size).toBe(dates.length)
    expect([...dates].sort()).toEqual(dates)
    // every day from the first to the last, none left out
    const span =
      Math.round((Date.parse(dates[dates.length - 1]!) - Date.parse(dates[0]!)) / 86_400_000) + 1
    expect(dates.length).toBe(span)
  })

  it("squares are square, a week is a column and Monday is the top row", async () => {
    const days = await squares("dream")
    for (const { width, height, day } of days) {
      expect(Math.abs(width - height), day).toBeLessThan(0.6)
      expect(width, day).toBeGreaterThanOrEqual(12)
      expect(width, day).toBeLessThanOrEqual(20)
    }
    // rows: every weekday on a line of its own, Monday to Sunday from the top
    const weekday = (day: string) => (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7
    const tops = new Map<number, number>()
    for (const { day, top } of days) {
      const row = weekday(day)
      if (!tops.has(row)) tops.set(row, top)
      expect(top, day).toBe(tops.get(row))
    }
    const rows = [0, 1, 2, 3, 4, 5, 6]
      .map((row) => tops.get(row))
      .filter((top): top is number => top !== undefined)
    expect([...rows].sort((a, b) => a - b)).toEqual(rows)
    expect(new Set(rows).size).toBe(rows.length)
    // columns: a later day is never further left, and a Monday starts a new column
    for (let index = 1; index < days.length; index++) {
      const [before, day] = [days[index - 1]!, days[index]!]
      expect(day.left, day.day).toBeGreaterThanOrEqual(before.left)
      if (weekday(day.day) === 0) expect(day.left, day.day).toBeGreaterThan(before.left)
    }
  })

  it("each calendar keeps its chart's colour; the strength says how much", async () => {
    await tick("mood")
    await tick("recall")
    const rgb = (color: string) => /rgba?\((\d+), (\d+), (\d+)/.exec(color)!.slice(1, 4).join(", ")
    const alpha = (color: string) => Number(/rgba\(.*, ([\d.]+)\)/.exec(color)?.[1] ?? 1)
    for (const [chart, color] of [
      ["dream", "51, 102, 204"],
      ["mood", "199, 0, 57"],
      ["recall", "51, 102, 204"],
    ] as const) {
      const days = await squares(chart)
      const withDream = days.filter(({ strength }) => strength > 0)
      const without = days.filter(({ strength }) => strength === 0)
      expect(withDream.length, chart).toBeGreaterThan(0)
      for (const { color: painted, strength, day } of withDream) {
        expect(rgb(painted), `${chart} ${day}`).toBe(color)
        expect(alpha(painted), `${chart} ${day}`).toBeCloseTo(strength, 2)
        expect(strength).toBeGreaterThanOrEqual(0.2)
        expect(strength).toBeLessThanOrEqual(1)
      }
      // a day without a dream is an empty square on every calendar, and says so
      for (const { color: painted, title, day } of without) {
        expect(rgb(painted), `${chart} ${day}`).toBe("0, 0, 0")
        expect(title, `${chart} ${day}`).toMatch(/: no dream$/)
      }
    }
    // the dreams calendar is relative to the busiest day, which is the strongest square
    const dream = await squares("dream")
    expect(Math.max(...dream.map(({ strength }) => strength))).toBe(1)
    // the mood and recall squares say the toggles' own words
    const moods = (await squares("mood")).filter(({ strength }) => strength > 0)
    for (const { title } of moods) expect(title).toMatch(/: (scared|sad|neutral|happy|laughing)$/)
    const recalls = (await squares("recall")).filter(({ strength }) => strength > 0)
    for (const { title } of recalls)
      expect(title).toMatch(/: (blurry|mostly blurry|N\/A|mixed|mostly clear|clear)$/)
  })

  it("a calendar is one picture with a sentence for a name", async () => {
    const names = await page.evaluate(() =>
      [...document.querySelectorAll('[data-stat-calendar] [role="img"]')].map(
        (calendar) => calendar.getAttribute("aria-label") ?? ""
      )
    )
    expect(names).toHaveLength(3)
    expect(names[0]).toMatch(
      /^Dreams per day as a calendar, .+ to .+: \d+ dreams on \d+ of \d+ days\. The more dreams, the stronger the square\.$/
    )
    expect(names.some((name) => name.startsWith("Mood per day as a calendar"))).toBe(true)
    expect(names.some((name) => name.startsWith("Recall per day as a calendar"))).toBe(true)
  })

  it("a long range is still one row of weeks: it scrolls inside its card, newest day in view", async () => {
    // Two years and a month, on a phone and on a desktop: wider than the card on both. Two days
    // of the calendar, not "today" and a day counted back from it: the range was built from the
    // day of the run at first, and was only this long in December (a November two years before
    // the run's year is 60 weeks away in January, and the 100 columns below were not there)
    const from = "2024-11-15"
    const to = "2026-12-19"
    for (const width of [375, 1280]) {
      await openStats({ from, to }, width)
      const days = await squares("dream")
      expect(days[0]!.day, `${width}`).toBe(from)
      expect(days[days.length - 1]!.day, `${width}`).toBe(to)
      // one row: seven lines of squares, however many weeks
      expect(new Set(days.map(({ top }) => top)).size, `${width}`).toBe(7)
      expect(new Set(days.map(({ left }) => left)).size, `${width}`).toBeGreaterThan(100)
      const state = await page.evaluate(() => {
        const calendar = document.querySelector('[data-stat-calendar="dream"]')!
        const scroller = calendar.querySelector('[role="img"]')!
        const box = scroller.getBoundingClientRect()
        const newest = scroller.querySelector("[data-newest]")!.getBoundingClientRect()
        const oldest = scroller.querySelector("[data-day]")!.getBoundingClientRect()
        const monday = [...scroller.querySelectorAll("span")]
          .find((label) => label.textContent === "Mon")!
          .getBoundingClientRect()
        const card = calendar.closest(".MuiCard-root")!.getBoundingClientRect()
        return {
          page: document.documentElement.scrollWidth - window.innerWidth,
          scrolls: scroller.scrollWidth - scroller.clientWidth,
          atTheEnd: scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 1,
          newestInView: newest.right <= box.right + 1 && newest.left >= box.left - 1,
          oldestOutOfView: oldest.right <= box.left + 1,
          // the weekdays stay at the card's left while the weeks scroll under them
          weekdaysStay: Math.abs(monday.left - box.left) <= 1,
          insideCard: box.left >= card.left && box.right <= card.right,
          // the less … more legend ends at the right edge, under the newest days
          legendAtTheRight:
            Math.abs(
              calendar.querySelector("[aria-hidden]")!.lastElementChild!.getBoundingClientRect()
                .right - box.right
            ) <= 1,
          // every year of the row is named where it begins
          years: [...scroller.querySelectorAll("span.font-bold")].map((year) => year.textContent),
        }
      })
      expect(state.page, `${width}`).toBeLessThanOrEqual(0)
      expect(state.scrolls, `${width}`).toBeGreaterThan(0)
      expect(state.atTheEnd, `${width}`).toBe(true)
      expect(state.newestInView, `${width}`).toBe(true)
      expect(state.oldestOutOfView, `${width}`).toBe(true)
      expect(state.weekdaysStay, `${width}`).toBe(true)
      expect(state.insideCard, `${width}`).toBe(true)
      expect(state.legendAtTheRight, `${width}`).toBe(true)
      expect(state.years, `${width}`).toEqual(["2025", "2026"])
    }
  })

  // A day's recall is an average with N/A as the middle, so a blurry dream and a clear one come
  // to the middle too. Until the review of 2026-12-19 such a day's square said "N/A", which is
  // what none of its dreams says. Three dreams of the test's own, in a week nobody dreamt in.
  it("a day of a blurry and a clear dream says mixed; N/A is a day whose dreams say nothing", async () => {
    const made: number[] = []
    const dream = async (day: number, recall: "BLURRY" | "N_A" | "CLEAR") => {
      // noon of that day on the browser's own clock, like a dream written for another day
      const dreamAt = await page.evaluate(
        (day) => new Date(2001, 1, day, 12, 0, 0).toISOString(),
        day
      )
      const answer = await rpc(page, "createDream", {
        dreamAt,
        title: `e2e-calendar-recall-${recall}`,
        description: "a dream for the recall calendar, gone after the test.",
        type: "REGULAR",
        time: "NIGHT",
        recall,
        mood: 3,
        favorite: false,
        symbols: [],
      })
      if (answer.status !== 200) throw new Error(`createDream: ${answer.status}`)
      made.push(answer.result.id)
    }
    try {
      await dream(3, "BLURRY")
      await dream(3, "CLEAR")
      await dream(5, "N_A")
      await openStats({ from: "2001-02-01", to: "2001-02-07" })
      if (!(await card("recall")).ticked) await tick("recall")
      const week = await squares("recall")
      expect(week.map(({ day }) => day)).toEqual([
        "2001-02-01",
        "2001-02-02",
        "2001-02-03",
        "2001-02-04",
        "2001-02-05",
        "2001-02-06",
        "2001-02-07",
      ])
      const of = (day: string) => week.find((square) => square.day === day)!
      expect(of("2001-02-03").title).toBe("Feb 3, 2001: mixed")
      expect(of("2001-02-05").title).toBe("Feb 5, 2001: N/A")
      // both are the middle square
      expect(of("2001-02-03").strength).toBe(0.6)
      expect(of("2001-02-05").strength).toBe(0.6)
      expect(of("2001-02-04").title).toBe("Feb 4, 2001: no dream")
    } finally {
      for (const id of made) await rpc(page, "deleteDream", { id })
    }
  })

  it("unticked, the chart is back", async () => {
    await openStats("month")
    for (const chart of ["dreams", "mood", "recall"]) await tick(chart)
    for (const chart of ["dreams", "mood", "recall"]) {
      const one = await card(chart)
      expect(one.ticked, chart).toBe(false)
      expect(one.calendar, chart).toBeUndefined()
      expect(one.chart, chart).toBe(true)
    }
  })

  it("without advanced charting the charts have no calendar checkbox", async () => {
    await setCheckboxSetting(page, "advanced-charting", false)
    await page.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
    await page.waitForSelector(".MuiCard-root svg", { timeout: 60_000 })
    await sleep(1500)
    const boxes = (await cards()).map(({ title, box }) => [title, box])
    expect(boxes).toContainEqual(["dreams", null])
    expect(boxes).toContainEqual(["mood", null])
    expect(boxes).toContainEqual(["recall", null])
    expect(boxes).toContainEqual(["symbols", "custom only"])
    expect(await page.$("[data-stat-calendar]")).toBeNull()
  })
})
