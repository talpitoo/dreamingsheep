import type { Range } from "src/stats/helpers/range"
import { Routes, type RouteUrlObject } from "src/routes"
import { STATS_COPY } from "./copy"

// Below FEW_DREAMS the charts barely draw; below SOME_DREAMS patterns only start to show
export const FEW_DREAMS = 5
export const SOME_DREAMS = 20

export type StatsTip = "advancedCharting" | "sleepTracking" | null

// What the stats page's sheep says, from what is in view only (hardcoded lines, nothing is sent
// anywhere), and which stats setting it advertises while one is off. With plenty of dreams the line
// is null: the sheep then says one of plentyLines, picked at random (pickPlentyLine, StatsSheep).
// So it is with some dreams (5 to 19) in a narrower range or behind a filter: the journal may be a
// full one there, and "patterns are starting to show" is said of a young journal only.
export function statsSheepLines({
  count,
  range,
  filtersActive,
  advancedCharting,
  trackSleepingTime,
}: {
  count: number // the dreams the charts are drawn from: the range, and the filters if any
  range: Range
  filtersActive: boolean
  advancedCharting: boolean
  trackSleepingTime: boolean
}): { line: string | null; tip: StatsTip } {
  const tip: StatsTip = !advancedCharting
    ? "advancedCharting"
    : !trackSleepingTime
    ? "sleepTracking"
    : null
  return { line: lineFor(count, range, filtersActive), tip }
}

function lineFor(count: number, range: Range, filtersActive: boolean): string | null {
  if (count === 0) {
    if (filtersActive) return STATS_COPY.noneFiltered
    return range === "all" ? STATS_COPY.noneAtAll : STATS_COPY.noneInRange
  }
  if (count < FEW_DREAMS) {
    if (filtersActive) return STATS_COPY.fewFiltered
    if (range === "day" || range === "week") return STATS_COPY.fewNarrow
    return STATS_COPY.few
  }
  if (count < SOME_DREAMS && range === "all" && !filtersActive) return STATS_COPY.some
  return null
}

// A line with a link in it, rendered as before + the link + after
export type LinkedLine = { before: string; link: string; after: string; href: RouteUrlObject }
export type PlentyPick = string | LinkedLine

// One object, built once: pickPlentyLine tells the line shown just before by identity
export const OFFLINE_TIP: LinkedLine = {
  ...STATS_COPY.didYouKnowOffline,
  href: Routes.ArticlePageUseCaseFourDreamingOffline(),
}

// What a line reads as, its link included
export function lineText(line: PlentyPick): string {
  return typeof line === "string" ? line : line.before + line.link + line.after
}

// What the sheep may say when it has no line about the dreams in view (plenty of them, or some in
// a narrower range): the did-you-know tips, plus the one about a setting's own control while that
// setting is on
export function plentyLines({
  advancedCharting,
  trackSleepingTime,
}: {
  advancedCharting: boolean
  trackSleepingTime: boolean
}): PlentyPick[] {
  return [
    ...STATS_COPY.didYouKnow,
    OFFLINE_TIP,
    ...(advancedCharting ? [STATS_COPY.didYouKnowAdvancedCharting] : []),
    ...(trackSleepingTime ? [STATS_COPY.didYouKnowSleepTracking] : []),
  ]
}

// One line of the pool at random (random in [0, 1), Math.random's), never the one shown just
// before while there is another
export function pickPlentyLine<Line>(
  pool: readonly Line[],
  previous: Line | null,
  random: number
): Line {
  const others = pool.length > 1 ? pool.filter((line) => line !== previous) : pool
  return others[Math.min(Math.floor(random * others.length), others.length - 1)]!
}
