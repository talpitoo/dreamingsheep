import { useCallback, useEffect } from "react"
import Router, { useRouter } from "next/router"
import { rpcFetch } from "src/core/rpc-client"
import { isBrowserOnline } from "src/core/offline/onlineStatus"
import { linkedCardId } from "src/core/cardLink"
import { interpretDream } from "src/dreams/client"
import { interpretSymbol } from "src/symbols/client"
import { sayToElectricSheep } from "src/electricSheep/client"
import {
  cleanMessage,
  conversationOn,
  history,
  jumpTarget,
  linkPageOf,
  localDay,
  type About,
  type ChatMessage,
  type Conversation,
  type SayResult,
} from "src/electricSheep/conversation"
import {
  currentConversation,
  dropAnswers,
  newQuestion,
  stillWanted,
  useConversation,
} from "src/electricSheep/conversationStore"
import { partialNote } from "src/electricSheep/copy"
import { currentPageView } from "src/electricSheep/pageView"
import type { InterpretResult } from "src/electricSheep/interpretation"
import type { Mention } from "src/electricSheep/mentions"
import type { TipContext } from "src/electricSheep/tips"
import { track } from "src/core/analytics"

export interface Copilot {
  conversation: Conversation
  enabled: boolean // opted in and online: the chat box shows, and the cards have their button
  talking: boolean // there is a thread to show: something was said, or an answer is on its way
  interpret: (about: About) => void // the "interpret" link in the bubble: sends that card
  say: (text: string) => boolean // what was typed; false when nothing went out
  // a link under an answer is followed to another page: that answer goes along
  follow: (message: ChatMessage, to: string) => void
  forget: () => void // ✕, and the sheep brought to another dream or symbol: the chat starts over
}

// the symbols an answer names, where it names any (a server of the release before says none)
const naming = (mentions: Mention[] | undefined) =>
  mentions && mentions.length > 0 ? { mentions } : {}
// an interpretation, or its shrug, says which card it is of
function interpreted(of: About, result: InterpretResult): ChatMessage {
  return result.ok
    ? {
        from: "sheep",
        text: result.text,
        links: [],
        note: partialNote(of.kind, result.partial),
        of,
        ...naming(result.mentions),
      }
    : { from: "sheep", silence: result.reason, of }
}
function answered(result: SayResult): ChatMessage {
  return result.ok
    ? {
        from: "sheep",
        text: result.text,
        links: result.links,
        note: null,
        ...naming(result.mentions),
      }
    : { from: "sheep", silence: result.reason }
}

// The conversation with the electric sheep, and the two ways to move it on (issue #49): the
// "interpret this dream" / "interpret this symbol" link in the bubble of a sheep that was brought
// to a card, which sends that dream or symbol and nothing typed, and the chat box, which sends
// what was typed with the conversation so far and the names of what is on screen (the server
// adds the journal: sheepSight.ts). A card's speech bubble button is neither: it brings the
// sheep and sends nothing (maintainer, 2026-12-11). One thing is asked at a time. Both ask with a
// plain request, not a react-query mutation: one started offline would not fail, it would wait
// and go out on reconnect, behind the user's back. Offline, and without the opt-in, there is
// nothing: `tour` is whoever is on the tour (TipSheep's `useTour`), null until they are known.
//
// One chat per page: an interpretation is one more answer in it, and each typed message is about
// the card the sheep was brought to at that moment. The sheep carries it along where it goes by
// itself (`jumpTarget`), by a link under an answer or with the list (another page of it, another
// day). Brought to another dream or symbol by that card's speech bubble button or its "… more",
// it starts over (maintainer, 2026-12-11: an interpretation of one card under another one is
// confusing): `forget`, called by `useSheepCardFold`.
//
// A conversation belongs to the page it was started on (maintainer, 2026-12-10): any way to
// another page ends it, and the chat starts again (`ConversationPage`: on every page, one
// without a sheep too). A reload of its own page keeps it. One thing goes along to another page
// (maintainer, 2026-12-11): the answer whose own link was followed there is the first line of
// that page's chat (`follow`), so the page the sheep sent you to still says why. Settings is the
// exception: its sheep says what the cards are for.
export function useCopilot(tour: TipContext | null): Copilot {
  const { pathname } = useRouter()
  const [tabs, dispatch] = useConversation()
  // what this page has of it: its own conversation, never one that was left on another page
  const conversation = conversationOn(tabs, pathname)

  const enabled = !!tour?.optedIn
  const hasChat = conversation.messages.length > 0 || conversation.pending
  const talking = enabled && hasChat

  // switched off in Settings: what was said in this tab goes too
  const optedOut = tour !== null && !tour.optedIn
  useEffect(() => {
    if (optedOut && hasChat) {
      dropAnswers()
      dispatch({ type: "forgotten" })
    }
  }, [optedOut, hasChat, dispatch])

  // a 403, a 401, a dropped connection: the promise is always caught, and is the unavailable shrug
  const wait = useCallback(
    (answer: Promise<ChatMessage>) => {
      const mine = newQuestion()
      answer.then(
        (message) => {
          if (!stillWanted(mine)) return
          dispatch({ type: "answered", message })
          // The answer is one card of this very page: the sheep goes there, nothing to click.
          // In place, like a card's own "more…": no step in the browser's history. The router
          // as it is now, not as it was when the question went out.
          const card = jumpTarget(message, Router.pathname)
          if (card) void Router.replace(card, undefined, { shallow: true, scroll: false })
        },
        () => {
          if (stillWanted(mine)) dispatch({ type: "failed" })
        }
      )
    },
    [dispatch]
  )

  const interpret = useCallback(
    (about: About) => {
      // the live values: the rendered ones can be a render behind the connection, or a click
      if (!enabled || !isBrowserOnline()) return
      if (conversationOn(currentConversation(), pathname).pending) return
      // what was said so far stays: the interpretation is the chat's next answer
      if (!dispatch({ type: "asked", page: pathname }).pending) return // nobody is logged in
      track({ name: "sheep_ask", kind: "interpret" })
      const { key } = about.kind === "dream" ? interpretDream : interpretSymbol
      // the card is named by its id, and that is all that is sent: the server reads the row
      wait(
        rpcFetch(key, { id: about.id }).then((result: InterpretResult) =>
          interpreted(about, result)
        )
      )
    },
    [enabled, dispatch, wait, pathname]
  )

  const say = useCallback(
    (typed: string) => {
      const text = cleanMessage(typed)
      if (text === null) return false
      if (!enabled || !isBrowserOnline()) return false
      if (conversationOn(currentConversation(), pathname).pending) return false
      const next = dispatch({ type: "said", page: pathname, text })
      if (!next.pending) return false
      track({ name: "sheep_ask", kind: "message" }) // that one was asked, never what
      // What is on screen, by name only (ids, a day, the filters of the address): the card the
      // sheep stands on, the cards in view, what Search finds and Stats draws. The server reads
      // the rows itself, along with the journal (sheepSight.ts).
      const view = currentPageView()
      // The card the sheep was brought to (its speech bubble button, its "… more" or a link:
      // the address names it), as it is now: what is typed is about that card. A card the sheep
      // only rests on goes along in the view, and nobody asked about it.
      const card = view.card ?? null
      const about = card !== null && linkedCardId(Router.query) === String(card.id) ? card : null
      // a post of the blog, the one on screen, by its slug ("/blog/<post>")
      const post = linkPageOf(pathname) === "blog" ? pathname.split("/")[2] : undefined
      wait(
        rpcFetch(sayToElectricSheep.key, {
          text,
          // what was said before, with the labels of the links under each answer; the new
          // message is `text`
          history: history(next.messages, pathname),
          page: linkPageOf(pathname),
          about,
          today: localDay(new Date()),
          view: post ? { ...view, post } : view,
          // for the day a dream is on: one written down for another day is stored at this
          // zone's midnight. It never reaches the model.
          zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }).then(answered)
      )
      return true
    },
    [enabled, dispatch, wait, pathname]
  )

  const follow = useCallback(
    (message: ChatMessage, to: string) => {
      dispatch({ type: "followed", to, message })
    },
    [dispatch]
  )

  const forget = useCallback(() => {
    dropAnswers() // an answer still on its way is nobody's now
    dispatch({ type: "forgotten" })
  }, [dispatch])

  return { conversation, enabled, talking, interpret, say, follow, forget }
}
