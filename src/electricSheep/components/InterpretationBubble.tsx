import Image from "next/image"
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
  useMediaQuery,
} from "@mui/material"
import { useTheme } from "@mui/material/styles"
import { Fragment, useEffect, useId, useState } from "react"
import sheepElectric from "public/assets/sheep-electric.png"
import DeletionConfirmationDialog from "src/core/components/DeletionConfirmationDIalog"
import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import classnames from "src/utils/classnames"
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
}

// The reading (or the sheep's shrug): from md up a card under the card, below md a dialog built
// like the delete dialog. The text is a plain text node, never HTML.
export function InterpretationBubble({
  kind,
  open,
  reading,
  partial,
  silence,
  onForget,
  onClose,
  className,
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
  if (!shown) return null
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

  // A speech bubble: the sheep above says this. The caret on its top edge, 16px in from the left,
  // points up at the sheep. The card's own shadow would stop at the caret's base, so the card
  // goes flat and one drop shadow (close to MUI's elevation 1) traces card and caret together.
  if (isDesktop) {
    return (
      <Fragment>
        <div
          className={classnames("relative drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.3)]", className)}
        >
          <div
            aria-hidden
            data-bubble-caret
            // a border triangle (Preflight is off, so the border style is spelled out)
            className="absolute bottom-full left-4 w-0 h-0 border-solid border-t-0 border-x-10 border-x-transparent border-b-10 border-b-mui-secondary-light"
          />
          <Card elevation={0} className="bg-mui-secondary-light rounded-lg">
            <CardContent>{body}</CardContent>
            <CardActions className="p-4">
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
            </CardActions>
          </Card>
        </div>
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
