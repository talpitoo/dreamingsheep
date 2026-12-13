import { Card, CardActions, CardContent, Typography } from "@mui/material"
import type { ReactNode } from "react"
import classnames from "src/utils/classnames"

export interface SheepBubbleProps {
  // what it says, as data-sheep-bubble (for the e2e); "tip": a tip of the tour under a card;
  // "hint": on a card the sheep was brought to, the offer to interpret it; "says": a hardcoded
  // line, or a tip outside a list; "thread": a conversation; "waiting": a conversation with an
  // answer on its way, the sheep thinks
  kind: "thread" | "tip" | "hint" | "says" | "waiting"
  children: ReactNode
  footer?: ReactNode
  className?: string // its place under the sheep: `BUBBLE_UNDER_SHEEP`
}

// A speech bubble: the sheep above says this. The caret on its top edge points up at the sheep:
// from md up 16px in from the left, under the standing sheep; below md under the hanging
// drawing's middle, which is at 12.69% of the column (a quarter-wide sheep, its drawing centred at
// 50.77% of it): with the bubble 16px in and the caret 20px wide, 12.69% of the bubble less 22px
// lands within a px of it at every phone width. The card's own shadow would stop at the caret's
// base, so the card goes flat and one drop shadow (close to MUI's elevation 1) traces card and
// caret together. The navbar's grey (theme secondary.main), a shade darker than the cards.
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
        className="absolute bottom-full left-[calc(12.69%_-_22px)] md:left-4 w-0 h-0 border-solid border-t-0 border-x-10 border-x-transparent border-b-10 border-b-mui-secondary"
      />
      <Card elevation={0} className="bg-mui-secondary rounded-lg">
        <CardContent>{children}</CardContent>
        {footer && <CardActions className="p-4 pt-0">{footer}</CardActions>}
      </Card>
    </div>
  )
}

// A footer's line (the interpretation's caption, the home page's signature): the bubble's text
// size, in a grey dark enough to read on the bubble (about 6:1; text-gray-400 was 2:1 there)
export function SheepCaption({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Typography variant="body2" className={classnames("text-gray-600", className)}>
      {children}
    </Typography>
  )
}

export default SheepBubble
