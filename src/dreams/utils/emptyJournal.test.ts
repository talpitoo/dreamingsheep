import { describe, expect, it } from "vitest"
import { emptyJournalDay, type JournalAnswers } from "./emptyJournal"

const answers = (over: Partial<JournalAnswers> = {}): JournalAnswers => ({
  day: "2026-12-09",
  settled: true,
  empty: true,
  waiting: 0,
  ...over,
})

describe("emptyJournalDay", () => {
  it("is the day when its settled answers say the journal is empty", () => {
    expect(emptyJournalDay(null, answers())).toBe("2026-12-09")
  })

  it("is nothing when the settled answers find a dream, whatever was said before", () => {
    expect(emptyJournalDay("2026-12-09", answers({ empty: false }))).toBeNull()
  })

  it("keeps the day's last word while its answers are asked again", () => {
    // a window focus refetches all three: the welcome must not blink
    expect(emptyJournalDay("2026-12-09", answers({ settled: false }))).toBe("2026-12-09")
    expect(emptyJournalDay(null, answers({ settled: false }))).toBeNull()
  })

  it("does not believe answers that are not settled", () => {
    // kept from an earlier visit of the day, they may be older than the journal's first dream
    expect(emptyJournalDay(null, answers({ settled: false, empty: true }))).toBeNull()
    expect(emptyJournalDay("2026-12-05", answers({ settled: false, empty: true }))).toBeNull()
  })

  it("is nothing while a dream waits to be sent, and forgets the day", () => {
    expect(emptyJournalDay("2026-12-09", answers({ waiting: 1 }))).toBeNull()
    expect(emptyJournalDay("2026-12-09", answers({ settled: false, waiting: 1 }))).toBeNull()
  })

  it("an empty journal seen on two days, then a first dream on the second", () => {
    const [first, second] = ["2026-12-01", "2026-12-05"]
    let said = emptyJournalDay(null, answers({ day: first }))
    expect(said).toBe(first)
    said = emptyJournalDay(said, answers({ day: second, settled: false })) // the switch
    expect(said).toBeNull()
    said = emptyJournalDay(said, answers({ day: second }))
    expect(said).toBe(second)
    said = emptyJournalDay(said, answers({ day: second, empty: false })) // the dream is in
    expect(said).toBeNull()
    // back on the first day its kept answers still say "empty", and are being asked again
    said = emptyJournalDay(said, answers({ day: first, settled: false, empty: true }))
    expect(said).toBeNull()
    said = emptyJournalDay(said, answers({ day: first, empty: false }))
    expect(said).toBeNull()
  })
})
