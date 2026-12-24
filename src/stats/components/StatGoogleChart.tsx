import { Box, Card, CardContent, Checkbox, FormControlLabel, Typography } from "@mui/material"
import React, { useEffect, useState } from "react"
import { Chart, GoogleChartWrapperChartType } from "react-google-charts"
import { useWindowSize } from "usehooks-ts"
import { StatCalendar } from "src/stats/components/StatCalendar"
import { CalendarDay, isCalendarType } from "src/stats/helpers/calendar"
import { statCalendarStorageKey } from "src/stats/helpers/range"

export type StatType = "dream" | "mood" | "time" | "type" | "recall"

// what each card says in its top left corner: the count of dreams per day is "dreams"
// (maintainer, 2026-12-19); `type` stays the chart's key (its storage key, `data-stat-calendar`)
const title: Record<StatType, string> = {
  dream: "dreams",
  mood: "mood",
  time: "time",
  type: "type",
  recall: "recall",
}

const chartType = {
  dream: "ColumnChart",
  mood: "LineChart",
  time: "BarChart",
  type: "PieChart",
  recall: "LineChart",
}

const options = {
  dream: {
    legend: "none",
    backgroundColor: "transparent",
    hAxis: {
      baselineColor: "transparent",
      gridlineColor: "transparent",
      textPosition: "none",
    },
    vAxis: {
      baselineColor: "transparent",
      gridlineColor: "transparent",
      textPosition: "none",
    },
  },
  mood: {
    curveType: "function",
    colors: ["#c70039"],
    legend: "none",
    backgroundColor: "transparent",
    hAxis: {
      baselineColor: "#fff",
      gridlineColor: "#fff",
      textPosition: "none",
    },
    vAxis: {
      baselineColor: "#fff",
      gridlineColor: "#fff",
      textPosition: "none",
    },
  },
  time: {
    legend: "none",
    backgroundColor: "transparent",
    hAxis: {
      baselineColor: "#fff",
      gridlineColor: "#fff",
      textPosition: "none",
    },
    vAxis: {
      baselineColor: "#fff",
      gridlineColor: "#fff",
    },
  },
  type: {
    backgroundColor: "transparent",
    pieSliceText: "none",
    colors: ["#FF0000", "#FF7F00", "#FFFF00", "#00FF00", "#0000FF", "#4B0082", "#9400D3"],
    slices: {
      0: { offset: 0.2 },
    },
  },
  recall: {
    legend: "none",
    backgroundColor: "transparent",
    hAxis: {
      baselineColor: "#fff",
      gridlineColor: "#fff",
      textPosition: "none",
    },
    vAxis: {
      baselineColor: "#fff",
      gridlineColor: "#fff",
      textPosition: "none",
    },
  },
}

export interface StatGoogleChartProps {
  type: StatType
  data: any[][]
  isPdf?: boolean
  // The chart's days once more (`setChartsData`'s `calendar`). With them the dreams, mood and
  // recall cards get a "calendar" checkbox, which shows the same days as a calendar of squares
  // (`StatCalendar`) instead of the chart. Passed by the advanced view only: the static grid and
  // the PDF have no checkbox
  calendar?: CalendarDay[]
  // The PDF's only: called each time Google has drawn the chart (its `ready` event). The PDF is
  // the charts' markup, so whoever sends it waits for this. The first one given is the one
  // called: the chart library listens once
  onDrawn?: () => void
}

export function StatGoogleChart({
  type,
  data,
  isPdf = false,
  calendar,
  onDrawn,
}: StatGoogleChartProps) {
  const [key, setkey] = useState(0)
  const size = useWindowSize()
  const [asCalendar, setAsCalendar] = useState(false)
  const calendarType = !isPdf && calendar && isCalendarType(type) ? type : null

  useEffect(() => {
    setkey(size.width)
  }, [size.width])

  // restore the last checkbox state within this browser session (the symbols chart's pattern);
  // each of the three charts has its own
  useEffect(() => {
    if (!calendarType) return
    setAsCalendar(window.sessionStorage.getItem(statCalendarStorageKey(calendarType)) === "true")
  }, [calendarType])

  function changeAsCalendar(checked: boolean) {
    if (!calendarType) return
    setAsCalendar(checked)
    window.sessionStorage.setItem(statCalendarStorageKey(calendarType), String(checked))
  }

  if (isPdf) {
    return (
      <Chart
        chartType={chartType[type] as GoogleChartWrapperChartType}
        data={data}
        options={options[type]}
        chartEvents={onDrawn && [{ eventName: "ready", callback: onDrawn }]}
      />
    )
  }
  return (
    <Card className="bg-white translate-x-0 translate-y-0 transform-gpu">
      <CardContent>
        {calendarType ? (
          <Box className="flex justify-between items-center">
            <Typography variant="subtitle1">{title[type]}</Typography>
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={asCalendar}
                  onChange={(_, checked) => changeAsCalendar(checked)}
                  // three boxes on the page say "calendar": each says whose it is
                  inputProps={{ "aria-label": `${title[type]} chart as a calendar` }}
                />
              }
              label={<Typography variant="body2">calendar</Typography>}
            />
          </Box>
        ) : (
          <Typography variant="subtitle1">{title[type]}</Typography>
        )}
        {calendarType && calendar && asCalendar ? (
          <StatCalendar type={calendarType} days={calendar} />
        ) : (
          <Chart
            key={key}
            chartType={chartType[type] as GoogleChartWrapperChartType}
            data={data}
            options={options[type]}
          />
        )}
      </CardContent>
    </Card>
  )
}
