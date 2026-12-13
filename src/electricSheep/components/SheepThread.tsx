import { Fragment, useEffect, useRef, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/router"
import { Alert, Typography } from "@mui/material"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import { leadsHere } from "src/core/cardLink"
import { Routes } from "src/routes"
import {
  interpretedHere,
  silenceKind,
  type About,
  type ChatMessage,
  type Conversation,
} from "src/electricSheep/conversation"
import {
  BUBBLE_CAPTION,
  BUTTON_LABELS,
  CARD_HINT,
  silenceText,
  standalone,
} from "src/electricSheep/copy"
import { mentionParts, saidInline } from "src/electricSheep/mentions"
import { ChatBox } from "src/electricSheep/components/ChatBox"
import { leavesThisTab } from "src/electricSheep/components/leavesThisTab"
import { SheepCaption, type SheepBubbleProps } from "src/electricSheep/components/SheepBubble"
import type { Copilot } from "src/electricSheep/components/useCopilot"

// A shrug's line: an interpretation and a typed message each have their own (the card's "too
// thin" names what was thin, a typed message's limit is its own day's count)
function shrug(conversation: Conversation, index: number): string {
  const message = conversation.messages[index]
  if (!message || message.from !== "sheep" || !("silence" in message)) return ""
  return silenceText(silenceKind(conversation.messages, index), message.silence)
}

// The card the sheep was brought to (its speech bubble button, its "… more" or a link), for
// those who opted in: what its bubble offers there
export interface CardOffer {
  about: About
  builtIn?: boolean // a built-in symbol: there is no interpretation of it, only the chat
}

// "interpret this dream" / "interpret this symbol": the one control that asks for the careful
// interpretation of a card (interpretDream / interpretSymbol, counted on their own). It reads as
// a link of the line it stands in, and is a button: it leads nowhere, it asks. `alone`: on a
// line of its own under a conversation, which starts with a capital like any other.
function InterpretLink({
  about,
  onInterpret,
  alone = false,
}: {
  about: About
  onInterpret: () => void
  alone?: boolean
}) {
  const { link } = CARD_HINT[about.kind]
  return (
    <button
      type="button"
      data-interpret={about.kind}
      onClick={onInterpret}
      className="m-0 p-0 border-0 bg-transparent cursor-pointer text-mui-primary [font:inherit] hover:underline"
    >
      {alone ? standalone(link) : link}
    </button>
  )
}

// What the sheep says on the card it was brought to, while nothing is said yet: that it can
// interpret it (the link asks, at once) and that anything else goes into the box below
function CardHint({ offer, onInterpret }: { offer: CardOffer; onInterpret: () => void }) {
  if (offer.builtIn) return <Typography variant="body2">{CARD_HINT.builtIn}</Typography>
  const copy = CARD_HINT[offer.about.kind]
  return (
    <Typography variant="body2">
      {copy.before}
      <InterpretLink about={offer.about} onInterpret={onInterpret} />
      {copy.after}
    </Typography>
  )
}

// What the sheep answered, as text nodes (never HTML: an answer is the model's words). Where it
// names a symbol of the user's (`mentions`: found by our code in the finished text, mentions.ts)
// those words are a link to that symbol's card, an address of ours, with the symbol's own icon
// after them, as in a tip: decoration, not read out. On the card it leads to the words are
// plain again. Followed, it is the answer's own link: the answer goes along (`onFollow`).
function Answer({
  message,
  onFollow,
}: {
  message: Extract<ChatMessage, { text: string; from: "sheep" }>
  onFollow?: (message: ChatMessage, to: string) => void
}) {
  const router = useRouter()
  return (
    <>
      {mentionParts(message.text, message.mentions).map((part, at) => {
        if (typeof part === "string") return <Fragment key={at}>{part}</Fragment>
        const href = Routes.SymbolsPage({ id: part.mention.symbol })
        const icon = <span aria-hidden className={`lucidicon-${part.mention.icon} ml-1`} />
        return leadsHere(href, router.pathname, router.query) ? (
          <span key={at} data-mention="symbol">
            {part.words}
            {icon}
          </span>
        ) : (
          <Link
            key={at}
            href={href}
            data-mention="symbol"
            onClick={(event) => {
              if (leavesThisTab(event)) onFollow?.(message, href.pathname)
            }}
          >
            {part.words}
            {icon}
          </Link>
        )
      })}
    </>
  )
}

// The conversation, oldest first: what you typed and what the sheep said, each as a plain text
// node (never HTML: an answer is the model's words; the symbols it names are linked by
// `Answer`), a sheep's links under its answer (address
// and words written by our code, links.ts), its note when something was cut, a shrug as its line,
// and the page loader while an answer is on its way. A link that leads to where the reader
// already is is left out (maintainer, 2026-12-11: the sheep went to that card by itself, and a
// page that links to itself is weird); the same answer on another page shows it. So is one to a
// symbol the answer links inside its text already (`saidInline`). A link that
// is followed to another page takes its answer along (`onFollow`: the `followed` event).
// From md up it scrolls inside itself, in a box
// no taller than half the window, so the chat box under it stays where it is. On a phone the
// whole conversation shows and the bubble grows with it (maintainer, 2026-12-10): a box that
// scrolls inside a page that scrolls is two scrollbars under one thumb.
export function SheepThread({
  conversation,
  onFollow,
}: {
  conversation: Conversation
  onFollow?: (message: ChatMessage, to: string) => void
}) {
  const { messages, pending } = conversation
  const router = useRouter()
  const box = useRef<HTMLDivElement | null>(null)
  // to the newest message's first line: a long answer is read from its top, a short one shows
  // whole (the browser stops at the end). The box only: the page is never scrolled (on a phone,
  // where the box does not scroll, this moves nothing)
  useEffect(() => {
    const thread = box.current
    const newest = thread?.lastElementChild
    if (thread && newest instanceof HTMLElement) thread.scrollTop = newest.offsetTop
  }, [messages.length, pending])

  return (
    <div
      ref={box}
      data-sheep-thread
      className="relative flex flex-col gap-3 md:max-h-[50vh] md:overflow-y-auto"
    >
      {messages.map((message, index) =>
        message.from === "you" ? (
          <div
            key={index}
            data-said-by="you"
            className="self-end min-w-0 max-w-[85%] bg-white rounded-lg px-3 py-2"
          >
            <span className="sr-only">You: </span>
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
            <span className="sr-only">The electric sheep: </span>
            <Typography
              variant="body2"
              component="p"
              data-said
              className="pre-wrap [overflow-wrap:anywhere]"
            >
              {"silence" in message ? (
                shrug(conversation, index)
              ) : (
                <Answer message={message} onFollow={onFollow} />
              )}
            </Typography>
            {"links" in message &&
              message.links.map(
                (link, at) =>
                  !leadsHere(link.href, router.pathname, router.query) &&
                  !saidInline(link.href, message.mentions) && (
                    <Typography key={at} variant="body2" component="p" className="mt-2">
                      <Link
                        href={link.href}
                        onClick={(event) => {
                          if (leavesThisTab(event)) onFollow?.(message, link.href.pathname)
                        }}
                      >
                        {link.label}
                      </Link>
                    </Typography>
                  )
              )}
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
// in, the caption that an AI said this (once there is an answer) and the chat box. On a card it
// was brought to (`offer`, opted in only) the quiet line is the offer to interpret that card, and
// under a conversation the same link stands alone until that card was interpreted in it.
export function sheepTalk(
  copilot: Copilot,
  quiet: ReactNode,
  quietKind: "tip" | "says",
  offer?: CardOffer | null
): Pick<SheepBubbleProps, "kind" | "children" | "footer"> {
  const { conversation, enabled, talking } = copilot
  const answered = talking && conversation.messages.some((message) => message.from === "sheep")
  const offered = enabled && offer ? offer : null
  const interpret = offered ? () => copilot.interpret(offered.about) : undefined
  const again =
    offered &&
    !offered.builtIn &&
    !conversation.pending &&
    !interpretedHere(conversation.messages, offered.about)
  return {
    kind: talking ? (conversation.pending ? "waiting" : "thread") : offered ? "hint" : quietKind,
    children: talking ? (
      <>
        <SheepThread conversation={conversation} onFollow={copilot.follow} />
        {again && interpret && (
          <Typography variant="body2" className="mt-3">
            <InterpretLink about={offered.about} onInterpret={interpret} alone />
          </Typography>
        )}
      </>
    ) : offered && interpret ? (
      <CardHint offer={offered} onInterpret={interpret} />
    ) : (
      quiet
    ),
    footer: enabled ? (
      // CardActions is a row: one child as wide as the bubble
      <div className="w-full">
        {/* italic: a side note, not part of what the sheep said (maintainer, 2026-12-13) */}
        {answered && <SheepCaption className="italic">{BUBBLE_CAPTION}</SheepCaption>}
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
