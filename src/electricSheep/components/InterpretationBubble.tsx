import Image from "next/image"
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
  useMediaQuery,
} from "@mui/material"
import { useTheme } from "@mui/material/styles"
import { Fragment, useEffect, useId, useState, type ReactNode } from "react"
import sheepElectric from "public/assets/sheep-electric.png"
import DeletionConfirmationDialog from "src/core/components/DeletionConfirmationDIalog"
import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import { SheepBubble } from "src/electricSheep/components/SheepBubble"
import {
  BUBBLE_CAPTION,
  BUTTON_LABELS,
  DIALOG,
  FORGET_DIALOG,
  partialNote,
  silenceText,
} from "src/electricSheep/copy"
import type { ReadingPartial, SheepSilence } from "src/electricSheep/interpretation"

export interface InterpretationBubbleProps {
  kind: "dream" | "symbol"
  open: boolean
  reading: string | null
  partial: ReadingPartial | null
  silence: SheepSilence | null
  onForget: () => Promise<void>
  onClose: () => void
  className?: string // the card's, from md up
  // shown from md up while nothing else is: what a freshly loaded page says on its resting card
  teaser?: ReactNode
}

// The reading (or the sheep's shrug): from md up a speech bubble under the card, below md a dialog
// built like the delete dialog. The text is a plain text node, never HTML. The teaser (hardcoded)
// is desktop only: a dialog popping up on load would be awful.
export function InterpretationBubble({
  kind,
  open,
  reading,
  partial,
  silence,
  onForget,
  onClose,
  className,
  teaser,
}: InterpretationBubbleProps) {
  const theme = useTheme()
  // noSsr: the dream lists only render client-side, resolve the breakpoint on the first render
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true })
  const [forgetDialogVisibility, setForgetDialogVisibility] = useState(false)
  const titleId = useId()

  const text = silence ? silenceText(kind, silence) : reading
  const shown = open && !!text
  // the cards keep this component mounted while nothing is shown (offline, collapsed, forgotten
  // elsewhere): a confirmation left open then must not come back with the next "show"
  useEffect(() => {
    if (!shown) setForgetDialogVisibility(false)
  }, [shown])
  if (!shown)
    return isDesktop && teaser ? (
      <SheepBubble kind="teaser" className={className}>
        <Typography variant="body2">{teaser}</Typography>
      </SheepBubble>
    ) : null
  const note = silence ? null : partialNote(kind, partial)
  const canForget = !silence && reading !== null

  const body = (
    <Fragment>
      {/* 14px in the speech bubble, the dialog keeps the body size */}
      <Typography variant={isDesktop ? "body2" : "body1"} className="pre-wrap">
        {text}
      </Typography>
      {note && (
        <Alert severity="info" className="mt-4">
          {note}
        </Alert>
      )}
    </Fragment>
  )

  const forgetDialog = (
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
  )

  if (isDesktop) {
    return (
      <Fragment>
        <SheepBubble
          kind="interpretation"
          className={className}
          footer={
            <Fragment>
              <Typography variant="body2" className="text-gray-400">
                {BUBBLE_CAPTION}
              </Typography>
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
          {body}
        </SheepBubble>
        {forgetDialog}
      </Fragment>
    )
  }

  return (
    <Fragment>
      <Dialog maxWidth="sm" fullWidth open onClose={onClose} aria-labelledby={titleId}>
        <DialogTitle id={titleId}>{DIALOG.title}</DialogTitle>
        <DialogContent>
          {/* no rotation: the drawing is already the right way up */}
          <Box className="text-center">
            <Image
              src={sheepElectric}
              alt=""
              width={160}
              height={160}
              className="w-full h-auto max-w-[160px]"
            />
          </Box>
          {body}
          <Typography variant="body2" className="text-gray-400 mt-4">
            {BUBBLE_CAPTION}
          </Typography>
        </DialogContent>
        <DialogActions className="mx-4 mb-4">
          {canForget && (
            <Button onClick={() => setForgetDialogVisibility(true)}>{DIALOG.forget}</Button>
          )}
          <Button variant="contained" className="w-auto" onClick={onClose}>
            {DIALOG.close}
          </Button>
        </DialogActions>
      </Dialog>
      {forgetDialog}
    </Fragment>
  )
}

export default InterpretationBubble
