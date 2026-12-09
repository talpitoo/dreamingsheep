import { Alert, Typography } from "@mui/material"
import { Fragment, useEffect, useState, type ReactNode } from "react"
import DeletionConfirmationDialog from "src/core/components/DeletionConfirmationDIalog"
import { LabeledIconButton } from "src/core/components/LabeledIconButton"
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
import {
  BUBBLE_CAPTION,
  BUTTON_LABELS,
  FORGET_DIALOG,
  partialNote,
  silenceText,
} from "src/electricSheep/copy"
import type { ReadingPartial, SheepSilence } from "src/electricSheep/interpretation"

export interface InterpretationBubbleProps {
  kind: "dream" | "symbol"
  open: boolean
  waiting: boolean // the ask is on its way: the bubble is open with the page loader in it
  reading: string | null
  partial: ReadingPartial | null
  silence: SheepSilence | null
  onForget: () => Promise<void>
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
  onForget,
  gap,
  onSheepClick,
  teaser,
}: InterpretationBubbleProps) {
  const [forgetDialogVisibility, setForgetDialogVisibility] = useState(false)

  const text = silence ? silenceText(kind, silence) : reading
  const shown = open && !!text
  // the cards keep this component mounted while nothing is shown (offline, collapsed, forgotten
  // elsewhere): a confirmation left open then must not come back with the next "show"
  useEffect(() => {
    if (!shown) setForgetDialogVisibility(false)
  }, [shown])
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
  const canForget = !silence && reading !== null

  return (
    <Fragment>
      <div className={GAP_ABOVE[gap]}>
        {hangingSheep}
        <SheepBubble
          kind="interpretation"
          className={BUBBLE_UNDER_SHEEP}
          footer={
            <Fragment>
              <SheepCaption>{BUBBLE_CAPTION}</SheepCaption>
              {canForget && (
                <LabeledIconButton
                  color="primary"
                  label={BUTTON_LABELS.forget}
                  onClick={() => setForgetDialogVisibility(true)}
                  className="ml-auto"
                >
                  <span className="lucidicon-trash"></span>
                </LabeledIconButton>
              )}
            </Fragment>
          }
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
      <DeletionConfirmationDialog
        open={forgetDialogVisibility}
        title={FORGET_DIALOG.title}
        message={FORGET_DIALOG.message}
        deleteButton={FORGET_DIALOG.button}
        onCancel={() => setForgetDialogVisibility(false)}
        onDelete={async () => {
          await onForget()
          setForgetDialogVisibility(false)
        }}
      />
    </Fragment>
  )
}

export default InterpretationBubble
