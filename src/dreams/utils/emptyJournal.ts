// What the dreams page knows about the day it shows, to tell an empty journal (a fresh sign-up,
// who gets the welcome) from an empty day of a journal with dreams.
export interface JournalAnswers {
  day: string // the day shown, yyyy-MM-dd
  // the day's own list and both day-jump lookups are in, and none of them is being asked again
  settled: boolean
  empty: boolean // what they say: no dream on this day, none before it, none after it
  waiting: number // dreams written on this device and not sent yet
}

// The day whose answers said "empty journal" last, or null: `last` is what this returned on the
// render before. Only settled answers have a say: one kept from an earlier visit of the day may be
// older than the journal's first dream (a new dream invalidates the day lists, a lookup under its
// own key only after a sync). While they are asked again (every return to the tab does that) the
// day keeps its last word, so the welcome does not blink.
export function emptyJournalDay(last: string | null, now: JournalAnswers): string | null {
  if (now.waiting > 0) return null
  if (now.settled) return now.empty ? now.day : null
  return last === now.day ? last : null
}
