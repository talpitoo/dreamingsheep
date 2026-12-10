import { Alert, Typography } from "@mui/material"
import type { ReactNode } from "react"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import classnames from "src/utils/classnames"
import { ElectricSheep } from "src/electricSheep/components/ElectricSheep"
import { SheepBubble, SheepCaption } from "src/electricSheep/components/SheepBubble"
import {
  BUBBLE_UNDER_SHEEP,
  GAP_ABOVE,
  HANGS_FROM,
  type SheepGap,
} from "src/electricSheep/components/sheepLayout"
import { BUBBLE_CAPTION, BUTTON_LABELS, partialNote, silenceText } from "src/electricSheep/copy"
import type { ReadingPartial, SheepSilence } from "src/electricSheep/interpretation"

export interface InterpretationBubbleProps {
  kind: "dream" | "symbol"
  open: boolean
  waiting: boolean // the ask is on its way: the bubble is open with the page loader in it
  reading: string | null
  partial: ReadingPartial | null
  silence: SheepSilence | null
  gap: SheepGap // px between the card and its bubble: the list's own rhythm
  // the hanging sheep's click (below md): what the card's standing sheep does from md up
  onSheepClick?: () => void
  // shown while nothing else is: what a freshly loaded page says on its resting card
  teaser?: ReactNode
}

// The interpretation (or the sheep's shrug), or the teaser: a speech bubble under the card, on
// every width. It opens with the click that asks, the page loader turning in it until the answer
// takes its place (an answer takes 4 to 9 seconds since the model thinks first, and the eye is
// already where it will appear). The text is a plain text node, never HTML. From md up the card's own sheep stands in
// the margin above it; below md the sheep hangs from the card's bottom edge over the bubble, and
// is rendered here: it comes and goes with the bubble (a sheep under a closed card would wedge
// itself between the cards and move the list each time it moves).
export function InterpretationBubble({
  kind,
  open,
  waiting,
  reading,
  partial,
  silence,
  gap,
  onSheepClick,
  teaser,
}: InterpretationBubbleProps) {
  const text = silence ? silenceText(kind, silence) : reading
  const shown = open && !!text
  // the list's refetch can bring the reading a moment before the ask reports back: then it shows
  const thinking = open && waiting && !text
  if (!shown && !thinking && !teaser) return null

  const hangingSheep = (
    <ElectricSheep
      pose="hanging"
      className={classnames("w-1/4", HANGS_FROM[gap])}
      onClick={onSheepClick}
    />
  )
  if (thinking)
    return (
      <div className={GAP_ABOVE[gap]}>
        {hangingSheep}
        <SheepBubble kind="waiting" className={BUBBLE_UNDER_SHEEP}>
          <div role="status" aria-label={BUTTON_LABELS.asking}>
            <LoadingSpiral />
          </div>
        </SheepBubble>
      </div>
    )
  if (!shown)
    return (
      <div className={GAP_ABOVE[gap]}>
        {hangingSheep}
        <SheepBubble kind="teaser" className={BUBBLE_UNDER_SHEEP}>
          <Typography variant="body2">{teaser}</Typography>
        </SheepBubble>
      </div>
    )
  const note = silence ? null : partialNote(kind, partial)

  return (
    <div className={GAP_ABOVE[gap]}>
      {hangingSheep}
      <SheepBubble
        kind="interpretation"
        className={BUBBLE_UNDER_SHEEP}
        footer={<SheepCaption>{BUBBLE_CAPTION}</SheepCaption>}
      >
        <Typography variant="body2" className="pre-wrap">
          {text}
        </Typography>
        {note && (
          <Alert severity="info" className="mt-4">
            {note}
          </Alert>
        )}
      </SheepBubble>
    </div>
  )
}

export default InterpretationBubble
