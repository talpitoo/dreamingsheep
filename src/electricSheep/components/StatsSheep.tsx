import Link from "next/link"
import { Grid, Typography } from "@mui/material"
import { Routes } from "src/routes"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import type { Range } from "src/stats/helpers/range"
import { STATS_COPY } from "src/electricSheep/copy"
import { statsSheepLines } from "src/electricSheep/statsLines"
import { SheepSays } from "src/electricSheep/components/SheepSays"

// The stats page's sheep, a row of its own in the charts grid (spacing 3: 24px gaps), desktop
// only. Hardcoded lines picked from what is in view; a logged-in page, so the tip may link to
// Settings.
export function StatsSheep({
  count,
  range,
  filtersActive,
}: {
  count: number // the dreams the charts are drawn from
  range: Range
  filtersActive: boolean
}) {
  const user = useCurrentUser()
  const { line, tip } = statsSheepLines({
    count,
    range,
    filtersActive,
    advancedCharting: !!user?.advancedCharting,
    trackSleepingTime: !!user?.trackSleepingTime,
  })
  const tipCopy =
    tip === "advancedCharting"
      ? STATS_COPY.tipAdvancedCharting
      : tip === "sleepTracking"
      ? STATS_COPY.tipSleepTracking
      : null
  return (
    <Grid item xs={12} className="hidden md:block">
      <SheepSays gap={24}>
        <Typography variant="body2">{line}</Typography>
        {tipCopy && (
          <Typography variant="body2" className="mt-2">
            {tipCopy.before}
            <Link href={Routes.SettingsPage()}>Settings</Link>
            {tipCopy.after}
          </Typography>
        )}
      </SheepSays>
    </Grid>
  )
}

export default StatsSheep
