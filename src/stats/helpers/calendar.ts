import moment from "moment"
import { MOOD_ICONS } from "src/core/helpers/icons"

// The dreams, mood and recall charts as a calendar of squares (advanced charting, the "calendar"
// checkbox on each card): one square per day, a week per column, the same days the chart draws.
// Pure: where each square goes, how strong it is and what it says. `StatCalendar` draws it.

export type CalendarType = "dream" | "mood" | "recall"

export function isCalendarType(type: string): type is CalendarType {
  return type === "dream" || type === "mood" || type === "recall"
}

// One day of the range, as `setChartsData` counts it. The averages are of that day's dreams and
// null without one: the line charts fill such a day with the middle value, a calendar leaves its
// square empty
export interface CalendarDay {
  date: string // YYYY-MM-DD, the dreamer's own day
  count: number
  mood: number | null // 1 (scared) to 5 (laughing)
  recall: number | null // -1 (blurry) to 1 (clear), N/A counting as the middle, 0
  // how many of the day's dreams say blurry or clear. An average of 0 is "N/A" only when none
  // does: a blurry dream and a clear one come to 0 too
  recalled: number
}

export interface CalendarCell {
  day: CalendarDay
  column: number // its week, from 0
  row: number // its weekday, Monday 0, like the dreams calendar
}

// The whole range as one row of weeks, however long it is (maintainer, 2026-12-19: no wrapping
// into a row per year; what does not fit the card scrolls sideways)
export interface CalendarWeeks {
  columns: number
  cells: CalendarCell[]
  // a month's name above the first column that starts in it; a January is its year instead
  months: { column: number; label: string; year?: true }[]
}

// A month's name needs this many columns before the next one, or the two run into each other
const MIN_LABEL_COLUMNS = 3

const DAY_MS = 86_400_000

// Days since 1970, counted in UTC: a date as a whole number, with no clock and no daylight
// saving time in it
function dayNumber(date: string): number {
  const [year, month, day] = date.split("-").map(Number)
  return Math.round(Date.UTC(year!, month! - 1, day!) / DAY_MS)
}

// Monday 0 … Sunday 6 (1 January 1970 was a Thursday)
function weekday(dayNo: number): number {
  return (((dayNo + 3) % 7) + 7) % 7
}

function monthLabels(cells: CalendarCell[]): CalendarWeeks["months"] {
  // a column belongs to the month of its first day
  const labels: CalendarWeeks["months"] = []
  let column = -1
  let month = ""
  for (const cell of cells) {
    if (cell.column === column) continue
    column = cell.column
    const cellMonth = cell.day.date.slice(0, 7)
    if (cellMonth === month) continue
    month = cellMonth
    labels.push(
      cellMonth.endsWith("-01")
        ? { column, label: cellMonth.slice(0, 4), year: true }
        : { column, label: moment(cell.day.date, "YYYY-MM-DD").format("MMM") }
    )
  }
  if (labels.length < 2) return labels
  return labels.filter((label, index) => {
    const next = labels[index + 1]
    return !next || next.column - label.column >= MIN_LABEL_COLUMNS
  })
}

export function calendarWeeks(days: CalendarDay[]): CalendarWeeks {
  if (days.length === 0) return { columns: 0, cells: [], months: [] }
  const sorted = [...days].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  // the Monday of the first day's week is where the columns are counted from
  const first = dayNumber(sorted[0]!.date)
  const firstMonday = first - weekday(first)
  const cells = sorted.map((day) => {
    const no = dayNumber(day.date)
    return { day, column: Math.floor((no - firstMonday) / 7), row: weekday(no) }
  })
  return {
    columns: cells[cells.length - 1]!.column + 1,
    cells,
    months: monthLabels(cells),
  }
}

const round2 = (value: number) => Math.round(value * 100) / 100
const clamp = (value: number) => Math.min(1, Math.max(0.2, value))

// How strong a day's square is, 0.2 to 1, or null for a day without a dream (an empty square).
// `most` is the busiest day's count in the range: the dreams calendar is relative to it
export function squareOpacity(type: CalendarType, day: CalendarDay, most: number): number | null {
  if (day.count < 1) return null
  if (type === "dream") {
    // four steps, like the calendar it is modelled on
    return Math.min(1, Math.ceil((day.count * 4) / Math.max(1, most)) / 4)
  }
  if (type === "mood") return day.mood === null ? null : round2(clamp(day.mood / 5))
  return day.recall === null ? null : round2(clamp((3 + 2 * day.recall) / 5))
}

const dayWords = (date: string) => moment(date, "YYYY-MM-DD").format("ll")
const dreamWords = (count: number) => `${count} dream${count === 1 ? "" : "s"}`

function moodWords(mood: number): string {
  const nearest = Math.min(5, Math.max(1, Math.round(mood)))
  return MOOD_ICONS.find(({ value }) => value === nearest)?.title ?? String(mood)
}

// the recall toggles' own words; a day of several dreams can be in between, and in balance
function recallWords(recall: number, recalled: number): string {
  if (recall >= 1) return "clear"
  if (recall > 0) return "mostly clear"
  if (recall === 0) return recalled > 0 ? "mixed" : "N/A"
  if (recall > -1) return "mostly blurry"
  return "blurry"
}

// What a square says when pointed at
export function squareTitle(type: CalendarType, day: CalendarDay): string {
  const when = dayWords(day.date)
  if (day.count < 1) return `${when}: no dream`
  if (type === "mood" && day.mood !== null) return `${when}: ${moodWords(day.mood)}`
  if (type === "recall" && day.recall !== null) {
    return `${when}: ${recallWords(day.recall, day.recalled)}`
  }
  return `${when}: ${dreamWords(day.count)}`
}

const SUMMARY_WORDS: Record<CalendarType, { what: string; scale: string }> = {
  dream: { what: "Dreams per day", scale: "The more dreams" },
  mood: { what: "Mood per day", scale: "The better the mood" },
  recall: { what: "Recall per day", scale: "The clearer the recall" },
}

// The calendar in a sentence: its accessible name (the squares themselves are a picture)
export function calendarSummary(type: CalendarType, days: CalendarDay[]): string {
  const { what, scale } = SUMMARY_WORDS[type]
  if (days.length === 0) return `${what} as a calendar: no days.`
  const dates = days.map(({ date }) => date).sort()
  const from = dayWords(dates[0]!)
  const to = dayWords(dates[dates.length - 1]!)
  const dreams = days.reduce((sum, { count }) => sum + count, 0)
  const withDream = days.filter(({ count }) => count > 0).length
  const span = from === to ? from : `${from} to ${to}`
  return `${what} as a calendar, ${span}: ${dreamWords(dreams)} on ${withDream} of ${
    days.length
  } day${days.length === 1 ? "" : "s"}. ${scale}, the stronger the square.`
}
