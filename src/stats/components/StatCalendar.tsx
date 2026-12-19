import React, { ReactNode, useEffect, useMemo, useRef } from "react"
import {
  CalendarDay,
  CalendarType,
  calendarSummary,
  calendarWeeks,
  squareOpacity,
  squareTitle,
} from "src/stats/helpers/calendar"

// A chart as a calendar of squares (the "calendar" checkbox of the dreams, mood and recall cards,
// advanced charting): a square per day of the range, a week per column, Monday on top. The same
// days the chart draws, in the chart's own colour: the more dreams, the better the mood or the
// clearer the recall, the stronger the square. A day without a dream is an empty square.
// One row of weeks however long the range is (maintainer, 2026-12-19: never wrapped): what does
// not fit the card scrolls sideways, the scrollbar under the squares, the newest day in view.

export interface StatCalendarProps {
  type: CalendarType
  days: CalendarDay[]
}

// The charts' own colours, as "r, g, b": the mood chart's `colors` (StatGoogleChart), and Google's
// first series colour for the dreams and recall charts, whose options name none
const COLOR: Record<CalendarType, string> = {
  dream: "51, 102, 204",
  mood: "199, 0, 57",
  recall: "51, 102, 204",
}

const WEEKDAYS = ["Mon", "", "Wed", "", "Fri", "", ""]
const ROWS = [0, 1, 2, 3, 4, 5, 6]

// from faint to strong: the steps `squareOpacity` knows, between the two ends in the journal's
// own words or icons
const LEGEND: Record<CalendarType, { from: ReactNode; steps: number[]; to: ReactNode }> = {
  dream: { from: "less", steps: [0.25, 0.5, 0.75, 1], to: "more" },
  mood: {
    from: <span className="lucidicon-smiley-scarry text-[14px]" />,
    steps: [0.2, 0.4, 0.6, 0.8, 1],
    to: <span className="lucidicon-smiley-laugh text-[14px]" />,
  },
  recall: {
    from: <span className="lucidicon-batteryempty text-[14px]" />,
    steps: [0.2, 0.6, 1],
    to: <span className="lucidicon-batteryfull text-[14px]" />,
  },
}

const SMALL = "text-[10px] leading-none text-gray-600 whitespace-nowrap"
const SQUARE = "aspect-square rounded-[2px]"
// the weekdays' column stays where it is while the weeks scroll under it
const STAYS = "sticky left-0 z-[2]"
// a square is as large as fits, between these two; narrower than the first, the calendar scrolls
const SQUARE_PX = "minmax(12px, 20px)"
// The scrollbar under the squares: a slim one of our own where the browser lets a page draw it
// (Chrome, Edge, Safari), so it is there before anyone scrolls; elsewhere the browser's own
const SCROLLBAR =
  "[&::-webkit-scrollbar]:h-[6px] [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-black/5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-black/25"

export function StatCalendar({ type, days }: StatCalendarProps) {
  const weeks = useMemo(() => calendarWeeks(days), [days])
  const most = useMemo(() => days.reduce((max, { count }) => Math.max(max, count), 0), [days])
  const newest = weeks.cells[weeks.cells.length - 1]?.day.date
  const scroller = useRef<HTMLDivElement>(null)

  // a long range is wider than its card and scrolls sideways: start at its end, the newest days
  useEffect(() => {
    const box = scroller.current
    if (box) box.scrollLeft = box.scrollWidth
  }, [weeks])

  const legend = LEGEND[type]
  return (
    <div className="min-h-[200px] flex flex-col justify-center gap-3" data-stat-calendar={type}>
      <div
        ref={scroller}
        className={`flex overflow-x-auto overflow-y-hidden pb-2 ${SCROLLBAR}`}
        role="img"
        aria-label={calendarSummary(type, days)}
        // the keyboard's way to scroll it
        tabIndex={0}
      >
        {/* in the middle of the card while it fits (auto margins), from the left edge once it
            scrolls; its squares shrink before it does */}
        <div
          className="mx-auto grid gap-[2px]"
          // a week per column, as many as the range has: a number only known at runtime (like
          // the column and row of a square below; what is fixed is a class)
          style={{ gridTemplateColumns: `max-content repeat(${weeks.columns}, ${SQUARE_PX})` }}
        >
          {/* the white the scrolling weeks disappear behind: the first column, top to bottom */}
          <span className="sticky left-0 z-[1] bg-white col-start-1 row-start-1 row-span-8" />
          {weeks.months.map(({ column, label, year }) => (
            <span
              key={`${column}-${label}`}
              // the last columns have no room to the right: there the name ends at the edge
              className={`${SMALL} row-start-1 pb-1 ${year ? "font-bold" : ""} ${
                weeks.columns - column < 3 ? "justify-self-end" : ""
              }`}
              style={{ gridColumn: column + 2 }}
            >
              {label}
            </span>
          ))}
          {WEEKDAYS.map(
            (name, row) =>
              name && (
                <span
                  key={name}
                  // no height of its own: a row is as tall as its squares
                  className={`${SMALL} ${STAYS} col-start-1 h-0 self-center flex items-center pr-1`}
                  style={{ gridRow: row + 2 }}
                >
                  {name}
                </span>
              )
          )}
          {/* seven rows, also where the range has no day on some of them */}
          {ROWS.map((row) => (
            <span
              key={`row-${row}`}
              className={`${SQUARE} invisible col-start-2`}
              style={{ gridRow: row + 2 }}
            />
          ))}
          {weeks.cells.map(({ day, column, row }) => {
            const opacity = squareOpacity(type, day, most)
            return (
              <span
                key={day.date}
                title={squareTitle(type, day)}
                className={`${SQUARE} bg-black/5`}
                style={{
                  gridColumn: column + 2,
                  gridRow: row + 2,
                  ...(opacity !== null && { backgroundColor: `rgba(${COLOR[type]}, ${opacity})` }),
                }}
                data-day={day.date}
                data-strength={opacity ?? 0}
                data-newest={day.date === newest ? "" : undefined}
              />
            )
          })}
        </div>
      </div>
      <div className={`${SMALL} h-[14px] flex items-center justify-end gap-[3px]`} aria-hidden>
        <span className="mr-[2px] flex items-center">{legend.from}</span>
        {legend.steps.map((step) => (
          <span
            key={step}
            className="w-[10px] h-[10px] rounded-[2px]"
            style={{ backgroundColor: `rgba(${COLOR[type]}, ${step})` }}
          />
        ))}
        <span className="ml-[2px] flex items-center">{legend.to}</span>
      </div>
    </div>
  )
}
