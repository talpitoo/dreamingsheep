import { Fragment } from "react"
import TextsmsOutlinedIcon from "@mui/icons-material/TextsmsOutlined"
import { SPEECH_BUBBLE_NAME } from "src/electricSheep/copy"

// The card button's own outlined speech bubble, inline in a line that points at that button. In
// the colour of the words around it: it is a picture of the button, not a button, and the
// controls' red would say "click me" (maintainer, 2026-12-11)
export function SpeechBubbleIcon() {
  return (
    <TextsmsOutlinedIcon
      color="inherit"
      fontSize="inherit"
      titleAccess={SPEECH_BUBBLE_NAME}
      className="text-lg align-text-bottom"
    />
  )
}

// A line written around it: before + the icon + after
export function AroundSpeechBubble({ copy }: { copy: { before: string; after: string } }) {
  return (
    <Fragment>
      {copy.before}
      <SpeechBubbleIcon />
      {copy.after}
    </Fragment>
  )
}

export default SpeechBubbleIcon
