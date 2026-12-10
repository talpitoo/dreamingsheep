import { useEffect, useRef, type ReactNode } from "react"
import Link from "next/link"
import { Alert, Typography } from "@mui/material"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import type { Conversation } from "src/electricSheep/conversation"
import { BUBBLE_CAPTION, BUTTON_LABELS, silenceText } from "src/electricSheep/copy"
import { ChatBox } from "src/electricSheep/components/ChatBox"
import { SheepCaption, type SheepBubbleProps } from "src/electricSheep/components/SheepBubble"
import type { Copilot } from "src/electricSheep/components/useCopilot"

// A shrug's line. The answer to a card's button is the first thing said, and its "too thin" names
// what was thin (a dream's text, or a symbol's three dreams); a typed message is never too thin.
function shrug(conversation: Conversation, index: number): string {
  const message = conversation.messages[index]
  if (!message || message.from !== "sheep" || !("silence" in message)) return ""
  const kind = index === 0 && conversation.about ? conversation.about.kind : "dream"
  return silenceText(kind, message.silence)
}

// The conversation, oldest first: what you typed and what the sheep said, each as a plain text
// node (never HTML: an answer is the model's words), a sheep's links under its answer (address
// and words written by our code, links.ts), its note when something was cut, a shrug as its line,
// and the page loader while an answer is on its way. It scrolls inside itself, in a box no taller
// than half the window, so the chat box under it stays where it is.
export function SheepThread({ conversation }: { conversation: Conversation }) {
  const { messages, pending } = conversation
  const box = useRef<HTMLDivElement | null>(null)
  // to the newest message's first line: a long answer is read from its top, a short one shows
  // whole (the browser stops at the end). The box only: the page is never scrolled
  useEffect(() => {
    const thread = box.current
    const newest = thread?.lastElementChild
    if (thread && newest instanceof HTMLElement) thread.scrollTop = newest.offsetTop
  }, [messages.length, pending])

  return (
    <div
      ref={box}
      data-sheep-thread
      className="relative flex flex-col gap-3 max-h-[50vh] overflow-y-auto"
    >
      {messages.map((message, index) =>
        message.from === "you" ? (
          <div
            key={index}
            data-said-by="you"
            className="self-end min-w-0 max-w-[85%] bg-white rounded-lg px-3 py-2"
          >
            <span className="sr-only">you: </span>
            <Typography
              variant="body2"
              component="p"
              data-said
              className="pre-wrap [overflow-wrap:anywhere]"
            >
              {message.text}
            </Typography>
          </div>
        ) : (
          <div key={index} data-said-by="sheep" className="min-w-0">
            <span className="sr-only">the electric sheep: </span>
            <Typography
              variant="body2"
              component="p"
              data-said
              className="pre-wrap [overflow-wrap:anywhere]"
            >
              {"silence" in message ? shrug(conversation, index) : message.text}
            </Typography>
            {"links" in message &&
              message.links.map((link, at) => (
                <Typography key={at} variant="body2" component="p" className="mt-2">
                  <Link href={link.href}>{link.label}</Link>
                </Typography>
              ))}
            {"note" in message && message.note && (
              <Alert severity="info" className="mt-4">
                {message.note}
              </Alert>
            )}
          </div>
        )
      )}
      {pending && (
        <div role="status" aria-label={BUTTON_LABELS.asking}>
          <LoadingSpiral />
        </div>
      )}
    </div>
  )
}

// What the bubble of a sheep on the tour holds: its quiet line (a tip, or the line written for
// its spot) while nothing is said, the conversation otherwise; and under it, for those who opted
// in, the caption that an AI said this (once there is an answer) and the chat box.
export function sheepTalk(
  copilot: Copilot,
  quiet: ReactNode,
  quietKind: "tip" | "says"
): Pick<SheepBubbleProps, "kind" | "children" | "footer"> {
  const { conversation, enabled, talking } = copilot
  const answered = talking && conversation.messages.some((message) => message.from === "sheep")
  return {
    kind: !talking ? quietKind : conversation.pending ? "waiting" : "thread",
    children: talking ? <SheepThread conversation={conversation} /> : quiet,
    footer: enabled ? (
      // CardActions is a row: one child as wide as the bubble
      <div className="w-full">
        {answered && <SheepCaption>{BUBBLE_CAPTION}</SheepCaption>}
        <ChatBox
          onSay={copilot.say}
          onForget={copilot.forget}
          disabled={conversation.pending}
          talking={talking}
          className={answered ? "mt-3" : undefined}
        />
      </div>
    ) : undefined,
  }
}

export default SheepThread
