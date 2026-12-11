import type { RouteUrlObject } from "src/routes"
import type { SheepSilence } from "src/electricSheep/interpretation"

// The conversation with the electric sheep, as a pure state machine (issue #49). It lives in the
// browser tab only: nothing of it is stored on the server, and the tab forgets it on ✕, on a new
// speech bubble click, on another page and on logout. Shared by client and server: types, limits
// and pure helpers.

export const MAX_MESSAGE_CHARS = 1000 // of one typed message
export const MAX_EXCHANGES = 10 // sent along with a message
export const MAX_HISTORY_TEXT_CHARS = 4000 // of one earlier message, when sent along

// The card a conversation is about: the dream or symbol whose speech bubble button started it.
// Only that button sends a card; a conversation that was typed from the start is about none.
export type About = { kind: "dream" | "symbol"; id: number }
// What is on screen when a message is typed, as the browser names it: the card the sheep stands
// on, the cards in view, a day, and the filters of its own address. Names only, never a word of a
// dream: the server reads every row again, from the caller's own (sheepSight.ts).
export const MAX_VIEW_CARDS = 50 // ids of one kind named in a view
export const MAX_VIEW_Q_CHARS = 200 // of the words a search on screen looks for
export interface ViewFilters {
  q?: string
  favorite?: "TRUE" | "FALSE"
  time?: string[]
  mood?: number[]
  recall?: string[]
  type?: string[]
  symbolIds?: number[]
  range?: "day" | "week" | "month" | "custom" | "all"
  custom?: { from: string; to: string } | null
  // the stretch of time as the browser cut it (its own midnight): null is the whole journal
  bounds?: { gte: string; lte: string } | null
}
export interface PageView {
  card?: About | null // the card the sheep stands on, in a list of cards
  dreams?: number[] // the dream cards on screen, in the page's order
  symbols?: number[] // the symbol cards on screen
  day?: string // Dreams: the day shown (yyyy-MM-dd)
  search?: ViewFilters // Search: the filters in use
  stats?: ViewFilters // Stats: what the charts are drawn from
  customOnly?: boolean // Stats: the bubble chart's box
}
// A link under an answer. Address and label are built by our code (links.ts), never by the
// model: all a label can carry of the model's are the words a search looks for, in quotes
export type ChatLink = { href: RouteUrlObject; label: string }
export type ChatMessage =
  | { from: "you"; text: string }
  | { from: "sheep"; text: string; links: ChatLink[]; note: string | null }
  | { from: "sheep"; silence: SheepSilence } // a shrug: no answer, and why
export interface Conversation {
  about: About | null
  // The page it was started on, as the router names it ("/dreams", "/blog/<post>"). A
  // conversation belongs to that page (maintainer, 2026-12-10): on any other page the chat
  // starts again. null: no conversation.
  page: string | null
  messages: ChatMessage[]
  pending: boolean // an answer is on its way: one thing is asked at a time
}
export const NO_CONVERSATION: Conversation = {
  about: null,
  page: null,
  messages: [],
  pending: false,
}
// The conversation as this page has it: its own, or none (one of another page is not shown here,
// is not sent along, and holds nothing back)
export function conversationOn(conversation: Conversation, page: string): Conversation {
  return conversation.page === page ? conversation : NO_CONVERSATION
}
// What a typed message is answered with (sayToElectricSheep)
export type SayResult =
  | { ok: true; text: string; links: ChatLink[] }
  | { ok: false; reason: SheepSilence }

// every page of the journal a link can lead to; also the pages a typed message can come from
export const LINK_PAGES = [
  "dreams",
  "symbols",
  "search",
  "stats",
  "settings",
  "faq",
  "blog",
  "privacy-policy",
  "terms-of-service",
] as const
export type LinkPage = typeof LINK_PAGES[number]
// The page an address belongs to, by its first part (a blog post is the blog); null for a page
// that is not on the list
export function linkPageOf(pathname: string): LinkPage | null {
  const first = pathname.split("/")[1]
  return LINK_PAGES.find((page) => page === first) ?? null
}

// The browser's own day, as YYYY-MM-DD: what "today" and "last week" mean to whoever is typing
export function localDay(now: Date): string {
  const two = (n: number) => String(n).padStart(2, "0")
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

export type ConversationEvent =
  | { type: "started"; page: string; about: About } // a speech bubble click: forgets what was there
  | { type: "said"; page: string; text: string }
  | { type: "answered"; message: ChatMessage }
  | { type: "failed" } // the unavailable shrug
  | { type: "abandoned" } // the page goes away with an answer still on its way
  | { type: "forgotten" } // ✕, logout

export function nextConversation(state: Conversation, event: ConversationEvent): Conversation {
  switch (event.type) {
    // while an answer is on its way nothing else is asked: that ask cannot be taken back. On
    // this page, that is: what was left on another page holds nothing back here
    case "started":
      return conversationOn(state, event.page).pending
        ? state
        : { about: event.about, page: event.page, messages: [], pending: true }
    case "said": {
      const here = conversationOn(state, event.page)
      if (here.pending) return state
      return {
        about: here.about,
        page: event.page,
        messages: [...here.messages, { from: "you", text: event.text }],
        pending: true,
      }
    }
    // an answer nobody waits for (✕ came first) is dropped
    case "answered":
      if (!state.pending) return state
      return { ...state, messages: [...state.messages, event.message], pending: false }
    case "failed":
      if (!state.pending) return state
      return {
        ...state,
        messages: [...state.messages, { from: "sheep", silence: "unavailable" }],
        pending: false,
      }
    // The page goes away (a reload, a full-page link) and takes the request with it. What was
    // asked and not answered is taken back, so the next page finds no question nobody will
    // answer, and no shrug about a cable nobody tripped over.
    case "abandoned": {
      if (!state.pending) return state
      const last = state.messages[state.messages.length - 1]
      const messages = last?.from === "you" ? state.messages.slice(0, -1) : state.messages
      return messages.length === 0 ? NO_CONVERSATION : { ...state, messages, pending: false }
    }
    case "forgotten":
      return NO_CONVERSATION
  }
}

// Where the sheep goes by itself after an answer (maintainer, 2026-12-10): when the answer's one
// link names a card of the very page it is on (`?id=`, src/core/cardLink.ts), that card is the
// answer, and there is nothing to click. A card of another page stays a link, and so does
// anything that is no card (a search, a day, a page as a whole) and an answer with several places.
export function jumpTarget(message: ChatMessage, pathname: string): RouteUrlObject | null {
  if (message.from !== "sheep" || !("links" in message) || message.links.length !== 1) return null
  const { href } = message.links[0]!
  const card = href.query?.id
  return href.pathname === pathname && card !== undefined && card !== "" ? href : null
}

// What a shrug of the sheep's answered, by its place in the conversation: a typed message (the one
// right before it), or a card's button (the first thing in a conversation about that card). The
// two have lines of their own in copy.ts: a typed message is counted apart from an interpretation
// and is never "too thin".
export function silenceKind(
  conversation: Pick<Conversation, "about" | "messages">,
  index: number
): "dream" | "symbol" | "typed" {
  if (conversation.messages[index - 1]?.from === "you") return "typed"
  return conversation.about?.kind ?? "dream"
}

// Cuts at `max` UTF-16 units and drops a high surrogate left dangling at the end (half an emoji):
// a lone surrogate makes a request invalid for the API
function cut(text: string, max: number): string {
  if (text.length <= max) return text
  const end = text.charCodeAt(max - 1)
  return text.slice(0, end >= 0xd800 && end <= 0xdbff ? max - 1 : max)
}

// What is sent of a typed message: trimmed and cut at MAX_MESSAGE_CHARS. null: nothing to send
export function cleanMessage(text: string): string | null {
  const clean = cut(text.trim(), MAX_MESSAGE_CHARS).trim()
  return clean === "" ? null : clean
}

// What goes along with a new message: the last MAX_EXCHANGES exchanges, who said what and nothing
// else (no links, no notes), each text cut. A shrug is no answer, so it is left out together with
// the question it was the answer to; the question still waiting for its answer is the message
// being sent, not history. The answer to a speech bubble click has no question before it and is
// kept while it fits.
export function history(messages: ChatMessage[]): { from: "you" | "sheep"; text: string }[] {
  const said: { from: "you" | "sheep"; text: string }[] = []
  const dropQuestion = () => {
    if (said[said.length - 1]?.from === "you") said.pop()
  }
  for (const message of messages) {
    if (message.from === "you") {
      dropQuestion() // two questions in a row: the first one never got an answer
      said.push({ from: "you", text: cut(message.text, MAX_HISTORY_TEXT_CHARS) })
    } else if ("silence" in message) {
      dropQuestion()
    } else {
      said.push({ from: "sheep", text: cut(message.text, MAX_HISTORY_TEXT_CHARS) })
    }
  }
  dropQuestion()
  return said.slice(-2 * MAX_EXCHANGES)
}
