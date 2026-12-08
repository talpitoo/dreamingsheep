import type { Range } from "src/stats/helpers/range"
import { STATS_COPY } from "./copy"

// Below FEW_DREAMS the charts barely draw; below SOME_DREAMS patterns only start to show
export const FEW_DREAMS = 5
export const SOME_DREAMS = 20

export type StatsTip = "advancedCharting" | "sleepTracking" | null

// What the stats page's sheep says, from what is in view only (hardcoded lines, nothing is sent
// anywhere), and which stats setting it advertises while one is off. With plenty of dreams the line
// is null: the sheep then says one of plentyLines, picked at random (pickPlentyLine, StatsSheep).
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
  if (count < SOME_DREAMS) return STATS_COPY.some
  return null
}

// What the sheep may say with plenty of dreams in view: the plenty lines and the did-you-know
// tips, plus the tip about a setting's own control while that setting is on
export function plentyLines({
  advancedCharting,
  trackSleepingTime,
}: {
  advancedCharting: boolean
  trackSleepingTime: boolean
}): string[] {
  return [
    ...STATS_COPY.plenty,
    ...STATS_COPY.didYouKnow,
    ...(advancedCharting ? [STATS_COPY.didYouKnowAdvancedCharting] : []),
    ...(trackSleepingTime ? [STATS_COPY.didYouKnowSleepTracking] : []),
  ]
}

// One line of the pool at random (random in [0, 1), Math.random's), never the one shown just
// before while there is another
export function pickPlentyLine(
  pool: readonly string[],
  previous: string | null,
  random: number
): string {
  const others = pool.length > 1 ? pool.filter((line) => line !== previous) : pool
  return others[Math.min(Math.floor(random * others.length), others.length - 1)]!
}
