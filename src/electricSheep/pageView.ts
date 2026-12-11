import { useEffect } from "react"
import type { DreamSearchValues } from "src/dreams/utils/buildDreamSearchWhere"
import {
  DEFAULT_RANGE,
  isCompleteCustomRange,
  resolveRangeBounds,
  type CustomRange,
  type Range,
} from "src/stats/helpers/range"
import {
  MAX_VIEW_CARDS,
  MAX_VIEW_Q_CHARS,
  type PageView,
  type ViewFilters,
} from "src/electricSheep/conversation"

// What is on screen, for the electric sheep (maintainer, 2026-12-10: "so that the sheep is
// always aware of what you see"). Browser only. Every part of a page that shows something of the
// journal says so here while it is mounted: the list of cards (which cards, and the one the
// sheep stands on), the dreams page (its day), Search (its filters), Stats (what the charts are
// drawn from, the bubble chart's box). Names only: ids, a day, the filters of the address. A
// typed message takes the whole of it along (`useCopilot`), and the server reads the rows.

const parts = new Map<string, PageView>()

/** A part of the page says what it shows. Returns the way to take exactly that back. */
export function showInView(key: string, part: PageView): () => void {
  parts.set(key, part)
  return () => {
    // only its own word: the next page's part of the same name may have spoken already
    if (parts.get(key) === part) parts.delete(key)
  }
}

/** The page as it is now: every part together, as a copy. */
export function currentPageView(): PageView {
  return JSON.parse(JSON.stringify(Object.assign({}, ...parts.values())))
}

/** While mounted, and whenever it changes, this part of the page is in view. null: nothing. */
export function usePageView(key: string, part: PageView | null): void {
  const json = part === null ? null : JSON.stringify(part)
  useEffect(() => (json === null ? undefined : showInView(key, JSON.parse(json))), [key, json])
}

const listed = <T>(values: T[] | undefined, keep: (value: T) => boolean = () => true) =>
  (values ?? []).filter(keep)
// an id as the database holds one
const isId = (value: number) => Number.isInteger(value) && value > 0 && value <= 2_147_483_647

/**
 * The filters of the Search page, which the advanced Stats charts share, as they are sent: only
 * what is set, only what the server takes (an address typed by hand can hold anything), and the
 * stretch of time cut here, at this browser's own midnight, exactly as the page asks for it.
 * null when they cannot be sent whole (search words or a list longer than the server takes, an
 * id no symbol can have, a mood that is none): the server counts with what it is sent, and
 * filters cut short would be another search than the page shows. The page asks with whatever
 * its address holds (buildDreamSearchWhere), a hand-typed one too.
 */
export function filtersInView(values: DreamSearchValues): ViewFilters | null {
  // an unfinished from–to window is the default range meanwhile, as on the page
  const unfinished = values.range === "custom" && !isCompleteCustomRange(values.custom)
  const range: Range = unfinished ? DEFAULT_RANGE : values.range ?? "all"
  const custom: CustomRange | undefined = range === "custom" ? values.custom : undefined
  const time = listed(values.time)
  const mood = listed(values.mood)
  const recall = listed(values.recall)
  const type = listed(values.type)
  const symbolIds = values.symbolIds ?? []
  if (
    (values.q ?? "").length > MAX_VIEW_Q_CHARS ||
    !symbolIds.every(isId) ||
    !mood.every((value) => Number.isInteger(value) && value >= 1 && value <= 5) ||
    [time, mood, recall, type, symbolIds].some((list) => list.length > MAX_VIEW_CARDS)
  ) {
    return null
  }
  return {
    ...(values.q && { q: values.q }),
    // to the page any other word than TRUE is "not a favorite"
    ...(values.favorite && { favorite: values.favorite === "TRUE" ? "TRUE" : "FALSE" }),
    ...(time.length > 0 && { time }),
    ...(mood.length > 0 && { mood }),
    ...(recall.length > 0 && { recall }),
    ...(type.length > 0 && { type }),
    ...(symbolIds.length > 0 && { symbolIds }),
    range,
    ...(custom && { custom }),
    bounds: resolveRangeBounds(range, custom),
  }
}
