import { useState } from "react"
import { OutlinedInput } from "@mui/material"
import CloseIcon from "@mui/icons-material/Close"
import SendIcon from "@mui/icons-material/Send"
import { LabeledIconButton } from "src/core/components/LabeledIconButton"
import classnames from "src/utils/classnames"
import { MAX_MESSAGE_CHARS, cleanMessage } from "src/electricSheep/conversation"
import { CHAT_LABELS } from "src/electricSheep/copy"

export interface ChatBoxProps {
  onSay: (text: string) => boolean // true when it went out: the field is emptied
  onForget: () => void
  disabled: boolean // an answer is on its way: one thing is asked at a time
  talking: boolean // there is a conversation, so there is something to forget
  className?: string
}

// The input row of the sheep's bubble, for those who opted in: a field, a send button and, while
// there is a conversation, the ✕ that forgets it. Enter sends (the form's own submit, which a
// disabled send button holds back: nothing typed, or an answer still on its way). The field is
// 16px: anything smaller makes a phone zoom in on focus. It is outlined like every other field of
// the site: grey at rest, the theme's cyan on focus (maintainer, 2026-12-13). Its line is on its
// own edge: the theme hides every outline's notch, which leaves the line 5px above the field, a
// strip that a white form hides and the bubble's grey does not.
export function ChatBox({ onSay, onForget, disabled, talking, className }: ChatBoxProps) {
  const [text, setText] = useState("")
  const nothing = cleanMessage(text) === null
  return (
    <form
      data-chat-box
      className={classnames("flex items-center gap-1", className)}
      onSubmit={(event) => {
        event.preventDefault()
        if (disabled || nothing) return
        if (onSay(text)) setText("")
      }}
    >
      <OutlinedInput
        size="small"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={CHAT_LABELS.placeholder}
        className="flex-1 min-w-0 bg-white [&_.MuiOutlinedInput-notchedOutline]:top-0"
        inputProps={{
          "aria-label": CHAT_LABELS.field,
          maxLength: MAX_MESSAGE_CHARS,
          enterKeyHint: "send",
          autoComplete: "off",
          // the height of the bubble's old borderless field (36px), not MUI's small one (40px)
          className: "text-[16px] px-3 py-[6.5px]",
        }}
      />
      <LabeledIconButton
        type="submit"
        color="primary"
        label={CHAT_LABELS.send}
        disabled={disabled || nothing}
        className="p-1.5"
      >
        <SendIcon fontSize="small" />
      </LabeledIconButton>
      {talking && (
        <LabeledIconButton
          color="primary"
          label={CHAT_LABELS.forget}
          onClick={onForget}
          className="p-1.5"
        >
          <CloseIcon fontSize="small" />
        </LabeledIconButton>
      )}
    </form>
  )
}

export default ChatBox
