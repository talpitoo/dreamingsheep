import { describe, expect, it } from "vitest"
import {
  calendarSummary,
  calendarWeeks,
  squareOpacity,
  squareTitle,
  type CalendarDay,
} from "./calendar"

// `recalled`: how many of the day's dreams say blurry or clear; all of them unless said otherwise
const day = (
  date: string,
  count = 0,
  mood: number | null = null,
  recall: number | null = null,
  recalled = recall ? count : 0
): CalendarDay => ({ date, count, mood, recall, recalled })

// every day from one to another, both included, without a dream
function stretch(from: string, to: string): CalendarDay[] {
  const days: CalendarDay[] = []
  const cursor = new Date(`${from}T12:00:00Z`)
  const end = new Date(`${to}T12:00:00Z`)
  while (cursor <= end) {
    days.push(day(cursor.toISOString().slice(0, 10)))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return days
}

describe("calendarWeeks: where each day's square goes", () => {
  it("a week is one column, Monday on top, like the dreams calendar", () => {
    // 2026-12-14 is a Monday
    const weeks = calendarWeeks(stretch("2026-12-14", "2026-12-20"))
    expect(weeks.columns).toBe(1)
    expect(weeks.cells.map(({ column, row }) => [column, row])).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [0, 5],
      [0, 6],
    ])
  })

  it("a range that starts midweek leaves the days before it out, and goes on in the next column", () => {
    // Thursday 17 to Tuesday 22 December 2026
    const weeks = calendarWeeks(stretch("2026-12-17", "2026-12-22"))
    expect(weeks.columns).toBe(2)
    expect(weeks.cells.map(({ day, column, row }) => [day.date.slice(8), column, row])).toEqual([
      ["17", 0, 3],
      ["18", 0, 4],
      ["19", 0, 5],
      ["20", 0, 6],
      ["21", 1, 0],
      ["22", 1, 1],
    ])
  })

  it("one day is one square, on its weekday's row", () => {
    const weeks = calendarWeeks([day("2026-12-19", 2)]) // a Saturday
    expect(weeks.columns).toBe(1)
    expect(weeks.cells).toHaveLength(1)
    expect(weeks.cells[0]).toMatchObject({ column: 0, row: 5 })
  })

  it("days in any order, and with a gap, land by their dates", () => {
    const weeks = calendarWeeks([day("2026-12-28"), day("2026-12-14"), day("2026-12-16")])
    expect(weeks.cells.map(({ day, column, row }) => [day.date, column, row])).toEqual([
      ["2026-12-14", 0, 0],
      ["2026-12-16", 0, 2],
      ["2026-12-28", 2, 0],
    ])
    expect(weeks.columns).toBe(3)
  })

  it("however long the range, it is one row of weeks: years of them, never wrapped", () => {
    // Friday 15 November 2024 to Saturday 19 December 2026: 110 weeks, the first one from
    // Monday 11 November 2024
    const days = stretch("2024-11-15", "2026-12-19")
    const weeks = calendarWeeks(days)
    expect(weeks.columns).toBe(110)
    // no day is lost, none is twice, and they go from left to right
    expect(weeks.cells).toHaveLength(days.length)
    expect(weeks.cells[0]).toMatchObject({ column: 0, row: 4 })
    expect(weeks.cells[weeks.cells.length - 1]).toMatchObject({ column: 109, row: 5 })
    const columns = weeks.cells.map(({ column }) => column)
    expect([...columns].sort((a, b) => a - b)).toEqual(columns)
    // a new year is in the middle of a week like any other day
    const cell = (date: string) => weeks.cells.find(({ day }) => day.date === date)!
    expect(cell("2024-12-31")).toMatchObject({ column: 7, row: 1 }) // a Tuesday
    expect(cell("2025-01-01")).toMatchObject({ column: 7, row: 2 }) // the Wednesday after
  })

  it("names each month above the first column that starts in it", () => {
    const weeks = calendarWeeks(stretch("2026-10-05", "2026-12-20")) // a Monday to a Sunday
    expect(weeks.months).toEqual([
      { column: 0, label: "Oct" },
      { column: 4, label: "Nov" }, // Monday 2 November
      { column: 9, label: "Dec" }, // Monday 7 December
    ])
  })

  it("a January is named by its year: a row across years says where each one begins", () => {
    const weeks = calendarWeeks(stretch("2024-11-15", "2026-12-19"))
    expect(weeks.months.slice(0, 4)).toEqual([
      { column: 0, label: "Nov" },
      { column: 3, label: "Dec" }, // Monday 2 December 2024
      { column: 8, label: "2025", year: true }, // Monday 6 January 2025
      { column: 12, label: "Feb" },
    ])
    expect(weeks.months.filter(({ year }) => year)).toEqual([
      { column: 8, label: "2025", year: true },
      { column: 60, label: "2026", year: true }, // Monday 5 January 2026
    ])
    expect(weeks.months.map(({ label }) => label)).not.toContain("Jan")
    // a range that begins in January begins with its year
    expect(calendarWeeks(stretch("2026-01-01", "2026-03-01")).months[0]).toEqual({
      column: 0,
      label: "2026",
      year: true,
    })
  })

  it("a month with too little room before the next one goes without its name", () => {
    // Saturday 28 November: a weekend, the week of Monday 30 November, then December's weeks.
    // "Nov" would run into "Dec" two columns on
    const weeks = calendarWeeks(stretch("2026-11-28", "2026-12-20"))
    expect(weeks.months).toEqual([{ column: 2, label: "Dec" }])
    // the only month there is keeps its name, however short
    expect(calendarWeeks(stretch("2026-11-28", "2026-11-29")).months).toEqual([
      { column: 0, label: "Nov" },
    ])
  })

  it("no days, no calendar", () => {
    expect(calendarWeeks([])).toEqual({ columns: 0, cells: [], months: [] })
  })
})

describe("squareOpacity: how strong a day's square is", () => {
  it("a day without a dream is an empty square, on every calendar", () => {
    for (const type of ["dream", "mood", "recall"] as const)
      expect(squareOpacity(type, day("2026-12-19"), 3)).toBeNull()
  })

  it("dreams: the more dreams, the stronger, in four steps up to the busiest day", () => {
    const of = (count: number, most: number) =>
      squareOpacity("dream", day("2026-12-19", count), most)
    expect([1, 2, 3, 4].map((count) => of(count, 4))).toEqual([0.25, 0.5, 0.75, 1])
    // the busiest day is always the strongest, also where no day has more than one dream
    expect(of(1, 1)).toBe(1)
    expect(of(7, 7)).toBe(1)
    expect(of(1, 7)).toBe(0.25)
    expect(of(2, 3)).toBe(0.75)
    // never stronger for fewer dreams
    const steps = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((count) => of(count, 9)!)
    expect([...steps].sort((a, b) => a - b)).toEqual(steps)
  })

  it("mood: the better the mood, the stronger", () => {
    const of = (mood: number) => squareOpacity("mood", day("2026-12-19", 1, mood, 0), 1)
    expect([1, 2, 3, 4, 5].map(of)).toEqual([0.2, 0.4, 0.6, 0.8, 1])
    // an average of several dreams is somewhere in between
    expect(of(4.5)).toBe(0.9)
  })

  it("recall: the blurrier, the fainter", () => {
    const of = (recall: number) => squareOpacity("recall", day("2026-12-19", 1, 3, recall), 1)
    expect([-1, 0, 1].map(of)).toEqual([0.2, 0.6, 1])
    expect(of(-0.5)).toBe(0.4)
  })
})

describe("squareTitle: what a square says when pointed at", () => {
  it("the day, and its dreams, its mood or its recall in the toggles' own words", () => {
    expect(squareTitle("dream", day("2026-12-19"))).toBe("Dec 19, 2026: no dream")
    expect(squareTitle("dream", day("2026-12-19", 1, 3, 0))).toBe("Dec 19, 2026: 1 dream")
    expect(squareTitle("dream", day("2026-12-19", 3, 3, 0))).toBe("Dec 19, 2026: 3 dreams")
    expect(squareTitle("mood", day("2026-12-19", 1, 5, 0))).toBe("Dec 19, 2026: laughing")
    expect(squareTitle("mood", day("2026-12-19", 2, 1.5, 0))).toBe("Dec 19, 2026: sad")
    expect(squareTitle("mood", day("2026-12-19"))).toBe("Dec 19, 2026: no dream")
    expect(squareTitle("recall", day("2026-12-19", 1, 3, 1))).toBe("Dec 19, 2026: clear")
    expect(squareTitle("recall", day("2026-12-19", 2, 3, 0.5))).toBe("Dec 19, 2026: mostly clear")
    expect(squareTitle("recall", day("2026-12-19", 1, 3, 0))).toBe("Dec 19, 2026: N/A")
    expect(squareTitle("recall", day("2026-12-19", 2, 3, -0.5))).toBe("Dec 19, 2026: mostly blurry")
    expect(squareTitle("recall", day("2026-12-19", 1, 3, -1))).toBe("Dec 19, 2026: blurry")
  })

  // The day's recall is an average, N/A counting as the middle: a blurry dream and a clear one
  // come to the middle too, and such a day is not one that says nothing
  it("recall: a day of blurry and clear dreams in balance is mixed, N/A only when none says", () => {
    expect(squareTitle("recall", day("2026-12-19", 2, 3, 0, 2))).toBe("Dec 19, 2026: mixed")
    expect(squareTitle("recall", day("2026-12-19", 3, 3, 0, 2))).toBe("Dec 19, 2026: mixed")
    expect(squareTitle("recall", day("2026-12-19", 2, 3, 0, 0))).toBe("Dec 19, 2026: N/A")
    // its square is the middle one either way
    expect(squareOpacity("recall", day("2026-12-19", 2, 3, 0, 2), 2)).toBe(0.6)
  })
})

describe("calendarSummary: the calendar in a sentence, for a screen reader", () => {
  const days = [day("2026-12-17", 2, 4, 1), day("2026-12-18"), day("2026-12-19", 1, 2, -1)]
  it("says what the squares are, the days they cover and how many have a dream", () => {
    expect(calendarSummary("dream", days)).toBe(
      "Dreams per day as a calendar, Dec 17, 2026 to Dec 19, 2026: 3 dreams on 2 of 3 days. The more dreams, the stronger the square."
    )
    expect(calendarSummary("mood", days)).toBe(
      "Mood per day as a calendar, Dec 17, 2026 to Dec 19, 2026: 3 dreams on 2 of 3 days. The better the mood, the stronger the square."
    )
    expect(calendarSummary("recall", days)).toBe(
      "Recall per day as a calendar, Dec 17, 2026 to Dec 19, 2026: 3 dreams on 2 of 3 days. The clearer the recall, the stronger the square."
    )
    expect(calendarSummary("dream", [day("2026-12-19", 1, 3, 0)])).toBe(
      "Dreams per day as a calendar, Dec 19, 2026: 1 dream on 1 of 1 day. The more dreams, the stronger the square."
    )
  })
})
