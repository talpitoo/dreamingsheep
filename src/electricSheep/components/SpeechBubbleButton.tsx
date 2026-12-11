import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import TextsmsOutlinedIcon from "@mui/icons-material/TextsmsOutlined"
import { BUTTON_LABELS } from "src/electricSheep/copy"

export interface SpeechBubbleButtonProps {
  onClick: () => void
  className?: string
}

// A card's speech bubble button, for those who opted in: it brings the electric sheep to that
// card, and that is all it does. Nothing is sent by it (maintainer, 2026-12-11): asking is the
// "interpret" link in the sheep's bubble, or the chat box under it.
export function SpeechBubbleButton({ onClick, className }: SpeechBubbleButtonProps) {
  // The box of the trash and pencil buttons beside it (a 16px font glyph + 8px padding = 32px):
  // a 20px icon, which draws about 17px like their glyphs do, + 6px padding
  return (
    <LabeledIconButton
      color="primary"
      label={BUTTON_LABELS.call}
      onClick={onClick}
      className={className ? `p-1.5 ${className}` : "p-1.5"}
    >
      <TextsmsOutlinedIcon fontSize="small" />
    </LabeledIconButton>
  )
}

export default SpeechBubbleButton
