import { forwardRef } from "react"
import { IconButton, IconButtonProps, Tooltip } from "@mui/material"

export interface LabeledIconButtonProps extends Omit<IconButtonProps, "aria-label" | "title"> {
  /** What the button does: its accessible name, and the tooltip on hover and keyboard focus. */
  label: string
}

// An icon-only button that says what it does, to screen readers and to the mouse alike. Tooltip
// adds no element of its own, so the classes (margins, `mr-auto`) still reach the flex row.
export const LabeledIconButton = forwardRef<HTMLButtonElement, LabeledIconButtonProps>(
  ({ label, ...props }, ref) => (
    // a disabled button gets no mouse events, so no tooltip either (MUI warns about one); the
    // button's own aria-label wins over the one Tooltip passes down, so its name stays
    <Tooltip title={props.disabled ? "" : label}>
      <IconButton ref={ref} aria-label={label} {...props} />
    </Tooltip>
  )
)
LabeledIconButton.displayName = "LabeledIconButton"

export default LabeledIconButton
