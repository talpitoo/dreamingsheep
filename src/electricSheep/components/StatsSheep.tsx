import { Grid, Typography } from "@mui/material"
import type { Range } from "src/stats/helpers/range"
import type { ViewFilters } from "src/electricSheep/conversation"
import { usePageView } from "src/electricSheep/pageView"
import { statsSheepLines } from "src/electricSheep/statsLines"
import { TipSheep } from "src/electricSheep/components/TipSheep"

// The stats page's sheep, a row of its own at the end of the charts grid (spacing 3: 24px gaps, on
// every width), under the symbols chart and the recall one beside it. From sm up the symbols chart
// is the left one, so the sheep is under it (standing from md up, hanging below); below sm the two
// stack and it hangs from the recall chart. Its own line is about the charts in view; with plenty
// of dreams in view it has none and gives the tour's tips, as it does after a click.
export function StatsSheep({
  count,
  range,
  filtersActive,
  filters,
}: {
  count: number // the dreams the charts are drawn from
  range: Range
  filtersActive: boolean
  // what the charts are drawn from, as a typed message names it (pageView.ts): the range and,
  // on the advanced page, the filters. The server counts the same dreams from it. null: filters
  // that cannot be sent whole, so nothing is said about the charts.
  filters: ViewFilters | null
}) {
  usePageView("stats", filters && { stats: filters })
  const { line } = statsSheepLines({ count, range, filtersActive })
  return (
    <Grid item xs={12}>
      {/* the line about the charts in view shows first, and again whenever it changes; with
          plenty of dreams there is none, and the sheep starts with a tip. A click: the next tip */}
      <TipSheep
        gap={24}
        firstKey={line ?? ""}
        first={line === null ? undefined : <Typography variant="body2">{line}</Typography>}
      />
    </Grid>
  )
}

export default StatsSheep
