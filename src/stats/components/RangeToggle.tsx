import { Box, Card, Collapse, Grid, ToggleButton, ToggleButtonGroup } from "@mui/material"
import { DateTime } from "luxon"
import { DreamDatePicker } from "src/dreams/components/DreamDatePicker"
import {
  isCompleteCustomRange,
  RANGE_BUTTONS,
  type CustomRange,
  type Range,
} from "src/stats/helpers/range"

// The range buttons (day / week / month / from–to / all) and the two date pickers of the from–to
// window: Stats' own, shared with Search's filter panel so both pages pick a range the same way.

export interface RangeButtonsProps {
  range: Range
  custom: CustomRange | null | undefined
  onRange: (range: Range) => void
}

export function RangeButtons({ range, custom, onRange }: RangeButtonsProps) {
  // the custom toggle's label is the chosen span once both ends are set, else a prompt
  const complete = isCompleteCustomRange(custom)
  const customLabel = complete
    ? `${DateTime.fromISO(custom.from).toFormat("d MMM")} – ${DateTime.fromISO(custom.to).toFormat(
        "d MMM"
      )}`
    : "from–to"
  const customShortLabel = complete
    ? `${DateTime.fromISO(custom.from).toFormat("d/M")}–${DateTime.fromISO(custom.to).toFormat(
        "d/M"
      )}`
    : "↔"
  return (
    <ToggleButtonGroup
      data-range-toggle
      value={range}
      // NOTE: wrapping via a class instead of orientation={breakpointSm ? "vertical" : "horizontal"}
      color="primary"
      exclusive
      className="flex-wrap"
      onChange={(_, value) => {
        if (value !== null) onRange(value)
      }}
    >
      {/* day/week/month — [from–to] — all: the custom toggle is a direct child
        of the group (Fragments would break MUI's child cloning) so it stays
        between month and all; its label becomes the chosen span once set */}
      {[
        ...RANGE_BUTTONS.filter((button) => button.value !== "all"),
        {
          value: "custom" as Range,
          label: customLabel,
          shortLabel: customShortLabel,
        },
        ...RANGE_BUTTONS.filter((button) => button.value === "all"),
      ].map(({ value, label, shortLabel }) => (
        <ToggleButton
          key={value}
          value={value}
          // the xs value is !important, so it outranks the sm media rule at EVERY
          // width and these buttons stay 48px wide even on desktop. Pre-existing and
          // preserved: min-w-[48px]! reproduces it exactly (the contracts pin it)
          className="min-w-[48px]! sm:min-w-[86px] px-[7px] sm:px-[11px]"
        >
          <Box component="span" className="hidden sm:inline">
            {label}
          </Box>
          <Box component="span" className="inline sm:hidden">
            {shortLabel}
          </Box>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}

export interface RangeWindowProps {
  range: Range
  custom: CustomRange | null | undefined
  onCustom: (next: Partial<CustomRange>) => void
  className?: string // the card around the two pickers
}

// The from–to window for the "custom" range: it expands (the same Collapse animation as the
// filter panels) with two dream-highlighted date pickers. DreamDatePicker fires its own
// getDreamsByMonth query as soon as it mounts (the Collapse keeps it mounted whatever `range`
// is), so the caller renders this online only: offline it would query a month that was never
// cached and index into `undefined` for the day tint.
export function RangeWindow({ range, custom, onCustom, className }: RangeWindowProps) {
  return (
    <Collapse in={range === "custom"}>
      <Card className={className ?? "bg-white mt-4 p-4"}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <DreamDatePicker
              label="from"
              value={custom?.from ? DateTime.fromISO(custom.from) : null}
              onChange={(value) => value?.isValid && onCustom({ from: value.toISODate()! })}
              disableFuture
              maxDate={custom?.to ? DateTime.fromISO(custom.to) : undefined}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <DreamDatePicker
              label="to"
              value={custom?.to ? DateTime.fromISO(custom.to) : null}
              onChange={(value) => value?.isValid && onCustom({ to: value.toISODate()! })}
              disableFuture
              minDate={custom?.from ? DateTime.fromISO(custom.from) : undefined}
            />
          </Grid>
        </Grid>
      </Card>
    </Collapse>
  )
}
