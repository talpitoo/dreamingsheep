import { describe, expect, it } from "vitest"
import { dayIn } from "./journal"
import { MAX_JOURNAL_NIGHTS, clockIn, nightLines, type NightRow } from "./nights"

// Budapest is UTC+1 in December: a local midnight is 23:00 UTC the day before
const ZONE = "Europe/Budapest"
const dayOf = dayIn(ZONE)
const clockOf = clockIn(ZONE)
const at = (iso: string) => new Date(iso)
/** A day's row as the Dreams page stores it: the day at local midnight, the two times as instants. */
const row = (day: string, wake: string | null, bed: string | null): NightRow => {
  const midnight = at(`${day}T00:00:00+01:00`)
  return {
    sleepingAt: midnight,
    wakeUpTime: wake ? at(`${day}T${wake}:00+01:00`) : null,
    bedtime: bed ? at(`${day}T${bed}:00+01:00`) : null,
  }
}
const lines = (rows: NightRow[], max?: number) => nightLines(rows, dayOf, clockOf, max)
const dayLines = (rows: NightRow[], max?: number) =>
  lines(rows, max).filter((line) => line.startsWith("["))

describe("clockIn", () => {
  it("reads an instant on the dreamer's own clock, in minutes after midnight", () => {
    expect(clockIn(ZONE)(at("2026-12-12T22:40:00Z"))).toBe(23 * 60 + 40)
    expect(clockIn(ZONE)(at("2026-12-12T23:30:00Z"))).toBe(30)
  })

  it("is UTC without a zone, or with one that does not exist", () => {
    expect(clockIn(null)(at("2026-12-12T22:40:00Z"))).toBe(22 * 60 + 40)
    expect(clockIn("Mars/Olympus_Mons")(at("2026-12-12T22:40:00Z"))).toBe(22 * 60 + 40)
  })
})

describe("nightLines", () => {
  it("says so when nothing is written down", () => {
    expect(lines([])).toEqual(["No bedtime or wake-up time is written down yet."])
  })

  it("gives a day its wake-up time, the hours asleep since the bedtime the day before, and its own bedtime", () => {
    const rows = [row("2026-12-12", "07:05", "23:40"), row("2026-12-11", "06:50", "23:40")]
    expect(dayLines(rows)).toEqual([
      "[2026-12-12] woke up 07:05, after 7 h 25 min asleep | bedtime 23:40",
      "[2026-12-11] woke up 06:50 | bedtime 23:40",
    ])
  })

  it("counts a bedtime after midnight as the night it belongs to", () => {
    // the 11th's bedtime, pressed at half past midnight, is the night into the 12th
    const rows = [row("2026-12-12", "07:05", null), row("2026-12-11", null, "00:30")]
    expect(dayLines(rows)).toEqual([
      "[2026-12-12] woke up 07:05, after 6 h 35 min asleep | no bedtime",
      "[2026-12-11] no wake-up time | bedtime 00:30",
    ])
  })

  it("counts no hours asleep when the bedtime before is not before the wake-up time", () => {
    const rows = [row("2026-12-12", "07:05", null), row("2026-12-11", null, "09:00")]
    expect(dayLines(rows)[0]).toBe("[2026-12-12] woke up 07:05 | no bedtime")
  })

  it("pairs only with the day right before: a gap counts no hours asleep", () => {
    const rows = [row("2026-12-12", "07:05", null), row("2026-12-10", null, "23:40")]
    expect(dayLines(rows)[0]).toBe("[2026-12-12] woke up 07:05 | no bedtime")
  })

  it("tells the model where the sleep chart can show hours that are not listed here", () => {
    // a row written before night anchoring: the bedtime on the wake-up's own row, nothing before
    const header = lines([row("2026-12-12", "07:00", "23:00")])[0]!
    expect(dayLines([row("2026-12-12", "07:00", "23:00")])).toEqual([
      "[2026-12-12] woke up 07:00 | bedtime 23:00",
    ])
    expect(header).not.toContain("draws the same nights.")
    expect(header).toContain("its own row")
  })

  it("leaves out a day with neither time", () => {
    const rows = [row("2026-12-12", "07:05", null), row("2026-12-11", null, null)]
    expect(dayLines(rows)).toEqual(["[2026-12-12] woke up 07:05 | no bedtime"])
  })

  it("lists the most recent days up to its limit, the day past it only for the hours asleep", () => {
    const rows = [
      row("2026-12-12", "07:00", "23:00"),
      row("2026-12-11", "07:00", "23:00"),
      row("2026-12-10", "07:00", "23:00"),
    ]
    const said = lines(rows, 2)
    expect(said.filter((line) => line.startsWith("["))).toEqual([
      "[2026-12-12] woke up 07:00, after 8 h asleep | bedtime 23:00",
      "[2026-12-11] woke up 07:00, after 8 h asleep | bedtime 23:00",
    ])
    expect(said[0]).toContain("the 2 most recent days with one")
    expect(lines(rows.slice(0, 2), 2)[0]).toContain("all 2 days with one")
  })

  it("averages the times around midnight, counted by the site", () => {
    const rows = [
      row("2026-12-12", "07:10", "00:10"),
      row("2026-12-11", "06:50", "23:30"),
      row("2026-12-10", null, null),
    ]
    // bedtimes 23:30 and 00:10 average to 23:50, not to noon; one night has both ends
    expect(lines(rows).at(-1)).toBe(
      "On average over these days: woke up at 07:00 (2 days), bedtime 23:50 (2 days), 7 h 40 min asleep (1 night)."
    )
  })

  it("has a limit of its own, said in the Privacy Policy", () => {
    expect(MAX_JOURNAL_NIGHTS).toBe(89)
  })
})
