import Link from "next/link"
import { Fragment, useEffect, useState } from "react"
import { Grid, Typography } from "@mui/material"
import { Routes } from "src/routes"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import type { Range } from "src/stats/helpers/range"
import { STATS_COPY } from "src/electricSheep/copy"
import {
  pickPlentyLine,
  plentyLines,
  statsSheepLines,
  type PlentyPick,
} from "src/electricSheep/statsLines"
import { SheepSays } from "src/electricSheep/components/SheepSays"

// The plenty line shown last while the app is loaded: the next pick (another visit to Stats, or
// plenty again after a thinner stretch) is never the same one. In memory only, so logout has
// nothing to forget; a full reload may repeat it.
let lastPlentyLine: PlentyPick | null = null

// Mounted only while there are plenty of dreams in view: it picks its line when plenty begins and
// keeps it for as long as plenty lasts, so a range or a filter that keeps plenty never swaps the
// line under the reader's eyes. Stats renders on the client only (AuthGuard), so this random pick
// never meets a server-rendered one.
function PlentyLine({ pool }: { pool: readonly PlentyPick[] }) {
  const [line] = useState(() => pickPlentyLine(pool, lastPlentyLine, Math.random()))
  useEffect(() => {
    lastPlentyLine = line
  }, [line])
  return (
    <Typography variant="body2">
      {typeof line === "string" ? (
        line
      ) : (
        <Fragment>
          {line.before}
          <Link href={line.href}>{line.link}</Link>
          {line.after}
        </Fragment>
      )}
    </Typography>
  )
}

// The stats page's sheep, a row of its own at the end of the charts grid (spacing 3: 24px gaps, on
// every width), under the symbols chart and the recall one beside it. From sm up the symbols chart
// is the left one, so the sheep is under it (standing from md up, hanging below); below sm the two
// stack and it hangs from the recall chart. Hardcoded lines picked from what is in view (with
// plenty of dreams, a random one: PlentyLine); a logged-in page, so a line may link to a blog post
// and the tip to Settings.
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
  const settings = {
    advancedCharting: !!user?.advancedCharting,
    trackSleepingTime: !!user?.trackSleepingTime,
  }
  const { line, tip } = statsSheepLines({ count, range, filtersActive, ...settings })
  const tipCopy =
    tip === "advancedCharting"
      ? STATS_COPY.tipAdvancedCharting
      : tip === "sleepTracking"
      ? STATS_COPY.tipSleepTracking
      : null
  return (
    <Grid item xs={12}>
      <SheepSays gap={24}>
        {line === null ? (
          <PlentyLine pool={plentyLines(settings)} />
        ) : (
          <Typography variant="body2">{line}</Typography>
        )}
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
