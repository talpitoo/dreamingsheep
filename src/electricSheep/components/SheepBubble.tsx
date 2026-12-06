import { Card, CardActions, CardContent } from "@mui/material"
import type { ReactNode } from "react"
import classnames from "src/utils/classnames"

export interface SheepBubbleProps {
  kind: "interpretation" | "teaser" | "says" // what it says, as data-sheep-bubble (for the e2e)
  children: ReactNode
  footer?: ReactNode
  className?: string
}

// A speech bubble, from md up: the sheep above says this. The caret on its top edge, 16px in from
// the left, points up at the sheep. The card's own shadow would stop at the caret's base, so the
// card goes flat and one drop shadow (close to MUI's elevation 1) traces card and caret together.
// The navbar's grey (theme secondary.main), a shade darker than the cards it hangs under.
export function SheepBubble({ kind, children, footer, className }: SheepBubbleProps) {
  return (
    <div
      data-sheep-bubble={kind}
      className={classnames("relative drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.3)]", className)}
    >
      <div
        aria-hidden
        data-bubble-caret
        // a border triangle (Preflight is off, so the border style is spelled out)
        className="absolute bottom-full left-4 w-0 h-0 border-solid border-t-0 border-x-10 border-x-transparent border-b-10 border-b-mui-secondary"
      />
      <Card elevation={0} className="bg-mui-secondary rounded-lg">
        <CardContent>{children}</CardContent>
        {footer && <CardActions className="p-4">{footer}</CardActions>}
      </Card>
    </div>
  )
}

export default SheepBubble
