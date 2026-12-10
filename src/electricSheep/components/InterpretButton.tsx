import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import TextsmsOutlinedIcon from "@mui/icons-material/TextsmsOutlined"
import HourglassTopIcon from "@mui/icons-material/HourglassTop"
import { BUTTON_LABELS } from "src/electricSheep/copy"

// hidden: the sheep is off, offline, or the card is being edited (or is not the user's to ask
// about); asking: the answer about this card is on its way
export type ButtonMode = "hidden" | "ask" | "asking"

export interface InterpretButtonProps {
  mode: ButtonMode
  disabled?: boolean // an answer is on its way, to this card or another: one thing at a time
  onClick: () => void
  className?: string
}

// A card's speech bubble button: one click sends that dream or symbol to the electric sheep and
// starts a conversation about it in the sheep's bubble. One icon, an hourglass while it waits;
// there is nothing to show or hide (what was said lives in the bubble until it is forgotten).
export function InterpretButton({ mode, disabled, onClick, className }: InterpretButtonProps) {
  if (mode === "hidden") return null
  const asking = mode === "asking"
  // The box of the trash and pencil buttons beside it (a 16px font glyph + 8px padding = 32px):
  // a 20px icon, which draws about 17px like their glyphs do, + 6px padding
  return (
    <LabeledIconButton
      color="primary"
      label={asking ? BUTTON_LABELS.asking : BUTTON_LABELS.ask}
      // disabled while an answer is on its way: a double click cannot spend two interpretations
      disabled={asking || disabled}
      onClick={onClick}
      className={className ? `p-1.5 ${className}` : "p-1.5"}
    >
      {asking ? (
        <HourglassTopIcon fontSize="small" className="opacity-50" />
      ) : (
        <TextsmsOutlinedIcon fontSize="small" />
      )}
    </LabeledIconButton>
  )
}

export default InterpretButton
