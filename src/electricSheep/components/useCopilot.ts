import { useCallback, useEffect } from "react"
import { useRouter } from "next/router"
import { rpcFetch } from "src/core/rpc-client"
import { isBrowserOnline } from "src/core/offline/onlineStatus"
import { interpretDream } from "src/dreams/client"
import { interpretSymbol } from "src/symbols/client"
import { sayToElectricSheep } from "src/electricSheep/client"
import {
  cleanMessage,
  history,
  linkPageOf,
  localDay,
  type About,
  type ChatMessage,
  type Conversation,
  type SayResult,
} from "src/electricSheep/conversation"
import { currentConversation, useConversation } from "src/electricSheep/conversationStore"
import { partialNote } from "src/electricSheep/copy"
import type { InterpretResult } from "src/electricSheep/interpretation"
import type { TipContext } from "src/electricSheep/tips"

export interface Copilot {
  conversation: Conversation
  enabled: boolean // opted in and online: the chat box shows, and the cards' buttons ask
  talking: boolean // there is a thread to show: something was said, or an answer is on its way
  startAbout: (about: About) => void // a card's speech bubble button: sends that card, at once
  say: (text: string) => boolean // what was typed; false when nothing went out
  forget: () => void // ✕
}

// The request whose answer is still wanted, for the whole tab (the sheep of this page and of the
// next one are one sheep): an answer that comes back after ✕, or after a newer question, is
// nobody's and is dropped.
let ticket = 0

function interpreted(kind: About["kind"], result: InterpretResult): ChatMessage {
  return result.ok
    ? { from: "sheep", text: result.text, links: [], note: partialNote(kind, result.partial) }
    : { from: "sheep", silence: result.reason }
}
function answered(result: SayResult): ChatMessage {
  return result.ok
    ? { from: "sheep", text: result.text, links: result.links, note: null }
    : { from: "sheep", silence: result.reason }
}

// The conversation with the electric sheep, and the two ways to move it on (issue #49): a card's
// speech bubble button, which sends that dream or symbol and nothing typed, and the chat box,
// which sends what was typed with the conversation so far. One thing is asked at a time. Both ask
// with a plain request, not a react-query mutation: one started offline would not fail, it would
// wait and go out on reconnect, behind the user's back. Offline, and without the opt-in, there is
// nothing: `tour` is whoever is on the tour (TipSheep's `useTour`), null until they are known.
export function useCopilot(tour: TipContext | null): Copilot {
  const router = useRouter()
  const [conversation, dispatch] = useConversation()
  const enabled = !!tour?.optedIn
  const hasChat = conversation.messages.length > 0 || conversation.pending
  const talking = enabled && hasChat

  // switched off in Settings: what was said in this tab goes too
  const optedOut = tour !== null && !tour.optedIn
  useEffect(() => {
    if (optedOut && hasChat) {
      ticket++
      dispatch({ type: "forgotten" })
    }
  }, [optedOut, hasChat, dispatch])

  // a 403, a 401, a dropped connection: the promise is always caught, and is the unavailable shrug
  const wait = useCallback(
    (answer: Promise<ChatMessage>) => {
      const mine = ++ticket
      answer.then(
        (message) => {
          if (mine === ticket) dispatch({ type: "answered", message })
        },
        () => {
          if (mine === ticket) dispatch({ type: "failed" })
        }
      )
    },
    [dispatch]
  )

  const startAbout = useCallback(
    (about: About) => {
      // the live values: the rendered ones can be a render behind the connection, or a click
      if (!enabled || !isBrowserOnline() || currentConversation().pending) return
      if (!dispatch({ type: "started", about }).pending) return // nobody is logged in
      const { key } = about.kind === "dream" ? interpretDream : interpretSymbol
      // the card is named by its id, and that is all that is sent: the server reads the row
      wait(
        rpcFetch(key, { id: about.id }).then((result: InterpretResult) =>
          interpreted(about.kind, result)
        )
      )
    },
    [enabled, dispatch, wait]
  )

  const { pathname } = router
  const say = useCallback(
    (typed: string) => {
      const text = cleanMessage(typed)
      if (text === null) return false
      if (!enabled || !isBrowserOnline() || currentConversation().pending) return false
      const next = dispatch({ type: "said", text })
      if (!next.pending) return false
      wait(
        rpcFetch(sayToElectricSheep.key, {
          text,
          history: history(next.messages), // what was said before; the new message is `text`
          page: linkPageOf(pathname),
          // only a card's own button sends a card: a conversation that was typed from the start
          // names none, wherever the sheep stands
          about: next.about,
          today: localDay(new Date()),
        }).then(answered)
      )
      return true
    },
    [enabled, dispatch, wait, pathname]
  )

  const forget = useCallback(() => {
    ticket++ // an answer still on its way is nobody's now
    dispatch({ type: "forgotten" })
  }, [dispatch])

  return { conversation, enabled, talking, startAbout, say, forget }
}
