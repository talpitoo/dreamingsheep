import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Dream, DreamTime, DreamType, RecallTime, Symbol } from "db"
import { setChartsData } from "./chartsData"

const NOW = new Date(2026, 6, 2, 12, 0, 0) // Thu Jul 2 2026

function dream(
  daysAgo: number,
  overrides: Partial<Dream & { symbols: Partial<Symbol>[] }> = {}
): Dream & { symbols: Symbol[] } {
  const d = new Date(NOW)
  d.setDate(d.getDate() - daysAgo)
  return {
    dreamAt: d,
    mood: 3,
    time: DreamTime.NIGHT,
    type: DreamType.REGULAR,
    recall: RecallTime.N_A,
    symbols: [],
    ...overrides,
  } as unknown as Dream & { symbols: Symbol[] }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
})

describe("setChartsData", () => {
  it("handles zero dreams: zero-filled days, neutral mood 3, neutral recall 0", () => {
    const charts = setChartsData("week", [])
    expect(charts.dream.slice(1)).toHaveLength(7)
    expect(charts.mood.slice(1).every(([, mood]) => mood === 3)).toBe(true)
    expect(charts.recall.slice(1).every(([, recall]) => recall === 0)).toBe(true)
    expect(charts.symbol).toEqual([])
  })

  it("averages mood and recall per day when multiple dreams share a date", () => {
    const charts = setChartsData("week", [
      dream(1, { mood: 1, recall: RecallTime.BLURRY }),
      dream(1, { mood: 5, recall: RecallTime.CLEAR }),
    ])
    const dayLabel = (charts.dream[2] && charts.dream.slice(1).find(([, count]) => count === 2))![0]
    expect(charts.mood.slice(1).find(([label]) => label === dayLabel)![1]).toBe(3) // (1+5)/2
    expect(charts.recall.slice(1).find(([label]) => label === dayLabel)![1]).toBe(0) // (-1+1)/2
  })

  it("calendar: every day of the range once, in order, with its count and its averages", () => {
    const charts = setChartsData("week", [
      dream(1, { mood: 1, recall: RecallTime.BLURRY }),
      dream(1, { mood: 4, recall: RecallTime.CLEAR }),
      dream(0, { mood: 5, recall: RecallTime.CLEAR }),
    ])
    // the same days the dreams chart draws (while no dream is dated outside the range)
    expect(charts.calendar).toHaveLength(charts.dream.length - 1)
    expect(charts.calendar.map(({ date }) => date)).toEqual([
      "2026-06-26",
      "2026-06-27",
      "2026-06-28",
      "2026-06-29",
      "2026-06-30",
      "2026-07-01",
      "2026-07-02",
    ])
    expect(charts.calendar.slice(-2)).toEqual([
      // a blurry and a clear dream: the middle on average, and two dreams that say something
      { date: "2026-07-01", count: 2, mood: 2.5, recall: 0, recalled: 2 },
      { date: "2026-07-02", count: 1, mood: 5, recall: 1, recalled: 1 },
    ])
    // a day without a dream has no mood and no recall: the line charts fill it with the middle
    // value, the calendar leaves its square empty
    expect(charts.calendar[0]).toEqual({
      date: "2026-06-26",
      count: 0,
      mood: null,
      recall: null,
      recalled: 0,
    })
  })

  it("calendar: a dream dated after the range is on it, and no day in between is missing", () => {
    // the charts draw such a dream as one more point after today; a calendar has a square for
    // every day up to it, or its weekdays would not line up
    const { calendar } = setChartsData("week", [dream(0), dream(-3, { mood: 4 })])
    expect(calendar.map(({ date }) => date).slice(-4)).toEqual([
      "2026-07-02",
      "2026-07-03",
      "2026-07-04",
      "2026-07-05",
    ])
    expect(calendar).toHaveLength(10)
    expect(calendar.slice(-3)).toEqual([
      { date: "2026-07-03", count: 0, mood: null, recall: null, recalled: 0 },
      { date: "2026-07-04", count: 0, mood: null, recall: null, recalled: 0 },
      // the middle because its one dream says N/A
      { date: "2026-07-05", count: 1, mood: 4, recall: 0, recalled: 0 },
    ])
  })

  it("calendar: no dreams, a week of empty days", () => {
    const { calendar } = setChartsData("week", [])
    expect(calendar).toHaveLength(7)
    expect(
      calendar.every(({ count, mood, recall }) => !count && mood === null && recall === null)
    ).toBe(true)
  })

  it("counts every time and type bucket, including untouched enum values", () => {
    const charts = setChartsData("week", [
      dream(0, { time: DreamTime.MORNING, type: DreamType.LUCID }),
      dream(1, { time: DreamTime.MORNING, type: DreamType.MEDITATION }),
    ])
    const timeCounts = Object.fromEntries(charts.time.slice(1).map(([key, count]) => [key, count]))
    expect(timeCounts.MORNING).toBe(2)
    expect(timeCounts.NIGHT).toBe(0)
    const typeCounts = Object.fromEntries(charts.type.slice(1).map(([key, count]) => [key, count]))
    expect(typeCounts.LUCID).toBe(1)
    expect(typeCounts.MEDITATION).toBe(1)
    expect(typeCounts.OTHER).toBe(0)
  })

  it("counts symbol usage across dreams by id, not by name", () => {
    const dao = { id: 64, name: "dao" }
    const dao2 = { id: 99, name: "dao" } // same name, different user-created symbol
    const charts = setChartsData("week", [
      dream(0, { symbols: [dao] }),
      dream(1, { symbols: [dao, dao2] }),
    ])
    expect(charts.symbol).toContainEqual(expect.objectContaining({ symbol: "dao", count: 2 }))
    expect(charts.symbol).toContainEqual(expect.objectContaining({ symbol: "dao", count: 1 }))
  })

  it("carries each symbol's builtIn flag so the symbol chart can filter custom-only", () => {
    const water = { id: 1, name: "water", builtIn: true }
    const dao = { id: 2, name: "dao", builtIn: false }
    const charts = setChartsData("week", [dream(0, { symbols: [water, dao] })])
    expect(charts.symbol).toContainEqual({ symbol: "water", count: 1, builtIn: true })
    expect(charts.symbol).toContainEqual({ symbol: "dao", count: 1, builtIn: false })
  })
})
