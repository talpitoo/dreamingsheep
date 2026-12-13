import type { DayOf } from "./prompts"

// Their bedtimes and wake-up times, as the electric sheep reads them with a typed message while
// bedtime tracking is switched on (maintainer, 2026-12-13). Pure, like journal.ts: no db, no
// date library. Every number in it is counted here, never by the model.
//
// A row is a day of the Dreams page: its wake-up time is that morning's, its bedtime starts the
// night that follows, after midnight too (night anchoring, src/sleepingTimes/helpers.ts). The
// hours asleep pair a day's wake-up time with the bedtime of the day right before, as the sleep
// chart does (src/stats/helpers/sleepChartData.ts); its fallback for rows written before night
// anchoring (a bedtime on the wake-up's own row) is left out here.

// the most days listed (a Fibonacci number, like the brain's other playful limits): about three
// months of one a day, a few thousand characters
export const MAX_JOURNAL_NIGHTS = 89

export type NightRow = { sleepingAt: Date; bedtime: Date | null; wakeUpTime: Date | null }
/** Minutes after midnight on the dreamer's own clock. */
export type ClockOf = (date: Date) => number

const utcClock: ClockOf = (date) => date.getUTCHours() * 60 + date.getUTCMinutes()

/** The dreamer's clock: their time zone's, or UTC without one (or with one that does not exist). */
export function clockIn(zone: string | null | undefined): ClockOf {
  if (!zone) return utcClock
  let format: Intl.DateTimeFormat
  try {
    format = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
  } catch {
    return utcClock
  }
  return (date) => {
    const parts = format.formatToParts(date)
    const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
    return part("hour") * 60 + part("minute")
  }
}

const MINUTES_A_DAY = 24 * 60
// as the sleep chart has it: a bedtime from 18:00 on is the evening before midnight
const EVENING = 18 * 60
const beforeMidnight = (minutes: number) => (minutes >= EVENING ? minutes - MINUTES_A_DAY : minutes)

const pad = (value: number) => String(value).padStart(2, "0")
const clock = (minutes: number) => {
  const m = ((Math.round(minutes) % MINUTES_A_DAY) + MINUTES_A_DAY) % MINUTES_A_DAY
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}
const hours = (minutes: number) => {
  const m = Math.round(minutes)
  const h = Math.floor(m / 60)
  if (h === 0) return `${m} min`
  return m % 60 === 0 ? `${h} h` : `${h} h ${m % 60} min`
}
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`

function dayBefore(day: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}

/**
 * The days with a bedtime or a wake-up time, newest first, as lines under a line that says how
 * to read them, and their averages. `rows` are the most recent ones, newest first: one past
 * `max` lends its bedtime to the oldest day listed, and says that there are more.
 */
export function nightLines(
  rows: NightRow[],
  dayOf: DayOf,
  clockOf: ClockOf,
  max: number = MAX_JOURNAL_NIGHTS
): string[] {
  const written = rows.filter((row) => row.bedtime !== null || row.wakeUpTime !== null)
  if (written.length === 0) return ["No bedtime or wake-up time is written down yet."]
  const bedtimeOn = new Map<string, number>()
  for (const row of written) {
    const day = dayOf(row.sleepingAt)
    if (row.bedtime && !bedtimeOn.has(day)) bedtimeOn.set(day, clockOf(row.bedtime))
  }
  const listed = written.slice(0, max)
  const wakes: number[] = []
  const beds: number[] = []
  const asleep: number[] = []
  const lines = listed.map((row) => {
    const day = dayOf(row.sleepingAt)
    let woke = "no wake-up time"
    if (row.wakeUpTime) {
      const wake = clockOf(row.wakeUpTime)
      wakes.push(wake)
      woke = `woke up ${clock(wake)}`
      const before = bedtimeOn.get(dayBefore(day))
      if (before !== undefined && wake > beforeMidnight(before)) {
        const slept = wake - beforeMidnight(before)
        asleep.push(slept)
        woke += `, after ${hours(slept)} asleep`
      }
    }
    let bed = "no bedtime"
    if (row.bedtime) {
      const minutes = clockOf(row.bedtime)
      beds.push(beforeMidnight(minutes))
      bed = `bedtime ${clock(minutes)}`
    }
    return `[${day}] ${woke} | ${bed}`
  })
  const which =
    written.length > listed.length
      ? `the ${listed.length} most recent days with one`
      : `all ${plural(listed.length, "day")} with one`.replace(/^all 1 day/, "the one day")
  const averages = [
    wakes.length > 0 ? `woke up at ${clock(average(wakes))} (${plural(wakes.length, "day")})` : "",
    beds.length > 0 ? `bedtime ${clock(average(beds))} (${plural(beds.length, "day")})` : "",
    asleep.length > 0 ? `${hours(average(asleep))} asleep (${plural(asleep.length, "night")})` : "",
  ].filter(Boolean)
  return [
    `Their bedtimes and wake-up times as they wrote them down on the Dreams page, ${which}, newest first, as "[date] woke up (that morning) | bedtime (the night that follows, after midnight too)", on their own clock. The hours asleep are counted by the site, from the bedtime of the day right before, as the sleep chart on Stats pairs them; where there is none the day before, that chart can also pair a day's two times on its own row (an older way of writing them down), hours not counted here.`,
    ...lines,
    `On average over these days: ${averages.join(", ")}.`,
  ]
}
