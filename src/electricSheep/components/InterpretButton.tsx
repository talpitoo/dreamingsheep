import { IconButton } from "@mui/material"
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
  return (
    <IconButton
      color="primary"
      aria-label={label}
      // disabled while asking: a double click cannot spend two readings
      disabled={mode === "asking"}
      onClick={onClick}
      className={className}
    >
      {mode === "ask" && <TextsmsOutlinedIcon />}
      {mode === "asking" && <HourglassTopIcon className="opacity-50" />}
      {mode === "toggle" && <TextsmsIcon />}
    </IconButton>
  )
}

export default InterpretButton
