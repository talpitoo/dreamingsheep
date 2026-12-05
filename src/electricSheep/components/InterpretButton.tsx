import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import TextsmsOutlinedIcon from "@mui/icons-material/TextsmsOutlined"
import TextsmsIcon from "@mui/icons-material/Textsms"
import HourglassTopIcon from "@mui/icons-material/HourglassTop"
import { BUTTON_LABELS } from "src/electricSheep/copy"
import type { ButtonMode } from "src/electricSheep/bubbleState"

export interface InterpretButtonProps {
  mode: ButtonMode
  open: boolean
  onClick: () => void
  className?: string
}

export function InterpretButton({ mode, open, onClick, className }: InterpretButtonProps) {
  if (mode === "hidden") return null
  const label =
    mode === "ask"
      ? BUTTON_LABELS.ask
      : mode === "asking"
      ? BUTTON_LABELS.asking
      : open
      ? BUTTON_LABELS.hide
      : BUTTON_LABELS.show
  // The box of the trash and pencil buttons beside it (a 16px font glyph + 8px padding = 32px):
  // a 20px icon, which draws about 17px like their glyphs do, + 6px padding
  return (
    <LabeledIconButton
      color="primary"
      label={label}
      // disabled while asking: a double click cannot spend two readings
      disabled={mode === "asking"}
      onClick={onClick}
      className={className ? `p-1.5 ${className}` : "p-1.5"}
    >
      {mode === "ask" && <TextsmsOutlinedIcon fontSize="small" />}
      {mode === "asking" && <HourglassTopIcon fontSize="small" className="opacity-50" />}
      {mode === "toggle" && <TextsmsIcon fontSize="small" />}
    </LabeledIconButton>
  )
}

export default InterpretButton
