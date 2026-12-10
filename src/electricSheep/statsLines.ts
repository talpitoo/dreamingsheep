import type { Range } from "src/stats/helpers/range"
import { STATS_COPY } from "./copy"

// Below FEW_DREAMS the charts barely draw; below SOME_DREAMS patterns only start to show
export const FEW_DREAMS = 5
export const SOME_DREAMS = 20

// What the stats page's sheep says first, from what is in view only (hardcoded lines, nothing is
// sent anywhere). With plenty of dreams the line is null: the sheep then starts with one of the
// tour's tips (TipSheep, tips.ts). So it is with some dreams (5 to 19) in a narrower range or
// behind a filter: the journal may be a full one there, and "patterns are starting to show" is
// said of a young journal only.
export function statsSheepLines({
  count,
  range,
  filtersActive,
}: {
  count: number // the dreams the charts are drawn from: the range, and the filters if any
  range: Range
  filtersActive: boolean
}): { line: string | null } {
  return { line: lineFor(count, range, filtersActive) }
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
