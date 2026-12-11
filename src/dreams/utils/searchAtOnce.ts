import { isCompleteCustomRange } from "src/stats/helpers/range"

// Which change of the Search page's form searches at once (maintainer, 2026-12-11: a filter
// applies as it is clicked, like on Stats, with the words that are in the box). Not the words
// themselves: those are searched for when the search button, or Enter, says so. Not a form that
// was only filled from the address (`field` undefined: nobody changed anything). And nothing
// while a from–to window has one of its two days: without the other it is no range, the address
// could not say it, and the form filled from that address would lose the day already picked.
export function searchesAtOnce(
  field: string | undefined,
  values: { range?: string; from?: string; to?: string }
): boolean {
  if (!field || field === "q") return false
  if (values.range !== "custom") return true
  return isCompleteCustomRange({ from: values.from ?? "", to: values.to ?? "" })
}

// The Search page fills its form from the address: Back, a link, the navbar's search. An address
// the form asked for itself (a filter clicked, the search button) says nothing the form does not
// hold already, and filling the form from it again takes away what is typed meanwhile: the
// first letters of the next symbol, right after one was picked. So the page keeps track of whose
// address it is on.

// An address's query as one comparable string: its parts in a fixed order
export function addressKey(query: Record<string, string | string[] | number | undefined>): string {
  return JSON.stringify(
    Object.keys(query)
      .filter((key) => query[key] !== undefined)
      .sort()
      .map((key) => [key, String(query[key])])
  )
}

export interface OwnSearch {
  to: string // the address the form asked for last
  // where it was asked from, and what was asked for before and not reached yet: the address is
  // still one of these for a render or two, and none of them is news to the form either
  passing: string[]
}

// The form asks for an address, from the one the page is on
export function askedFor(own: OwnSearch | null, here: string, to: string): OwnSearch {
  return { to, passing: [...(own ? [...own.passing, own.to] : []), here] }
}

// The page renders on an address: whether the form is to be filled from it. Once the address
// asked for is there, the ones on the way are somebody else's again (Back after a search).
export function arrivedAt(
  own: OwnSearch | null,
  here: string
): { own: OwnSearch | null; fill: boolean } {
  if (own === null) return { own: null, fill: true }
  if (here === own.to) {
    return { own: own.passing.length === 0 ? own : { to: own.to, passing: [] }, fill: false }
  }
  if (own.passing.includes(here)) return { own, fill: false }
  return { own: null, fill: true }
}
