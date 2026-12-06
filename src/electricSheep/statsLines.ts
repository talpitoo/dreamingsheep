import type { Range } from "src/stats/helpers/range"
import { STATS_COPY } from "./copy"

// Below FEW_DREAMS the charts barely draw; below SOME_DREAMS patterns only start to show
export const FEW_DREAMS = 5
export const SOME_DREAMS = 20

export type StatsTip = "advancedCharting" | "sleepTracking" | null

// What the stats page's sheep says, from what is in view only (hardcoded lines, nothing is sent
// anywhere), and which stats setting it advertises while one is off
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
}): { line: string; tip: StatsTip } {
  const tip: StatsTip = !advancedCharting
    ? "advancedCharting"
    : !trackSleepingTime
    ? "sleepTracking"
    : null
  return { line: lineFor(count, range, filtersActive), tip }
}

function lineFor(count: number, range: Range, filtersActive: boolean): string {
  if (count === 0) {
    if (filtersActive) return STATS_COPY.noneFiltered
    return range === "all" ? STATS_COPY.noneAtAll : STATS_COPY.noneInRange
  }
  if (count < FEW_DREAMS) {
    if (filtersActive) return STATS_COPY.fewFiltered
    if (range === "day" || range === "week") return STATS_COPY.fewNarrow
    return STATS_COPY.few
  }
  if (count < SOME_DREAMS) return STATS_COPY.some
  // picked by the count, so a re-render never swaps the line under the reader's eyes
  return STATS_COPY.plenty[count % STATS_COPY.plenty.length]!
}
