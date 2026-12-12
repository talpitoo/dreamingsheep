import type { RouteUrlObject } from "src/routes"
import type { SheepSilence } from "src/electricSheep/interpretation"
import type { Mention } from "src/electricSheep/mentions"

// The conversation with the electric sheep, as a pure state machine (issue #49). It lives in the
// browser tab only: nothing of it is stored on the server, and the tab forgets it on ✕, on
// another page and on logout. One chat per page: an interpretation is added to it, and bringing
// the sheep to another card starts it over (maintainer, 2026-12-11; that part is the cards' own:
// `useSheepCardFold`). Of a page that is left, one thing goes along: the answer whose link was
// followed. Shared by client and server: types, limits and pure helpers.

export const MAX_MESSAGE_CHARS = 1024 // of one typed message
export const MAX_EXCHANGES = 10 // sent along with a message
export const MAX_HISTORY_TEXT_CHARS = 4096 // of one earlier message, when sent along
// the labels of the links under an earlier answer, when sent along: as many as an answer has
export const MAX_HISTORY_LINKS = 3
export const MAX_LINK_LABEL_CHARS = 300
// One earlier message, as it is sent along. An answer of the sheep's comes with the labels of
// the links the site put under it, and `moved` when its one link took them to a card of its own
// page by itself (`jumpTarget`): so the sheep knows why they are where they are (round 1 of the
// persona run, 2026-12-12: "I didn't bring you here", right after it had).
export type Said = { from: "you" | "sheep"; text: string; links?: string[]; moved?: boolean }

// A card of a list, by name: the dream or symbol the sheep was brought to (what a typed message
// is about), and the one an interpretation is of.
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
  // The card of a hand-written page the sheep stands under (the FAQ, the Privacy Policy, the
  // Terms of Service, Settings; a post's card on the blog index), by its slug: `linked` when the
  // address names it, else it is the sheep's usual spot there. The site's own text, the same for
  // everyone: nothing of the journal.
  site?: { id: string; linked: boolean } | null
  post?: string // a post of the blog, the one on screen, by its slug
}
// A link under an answer. Address and label are built by our code (links.ts), never by the
// model: all a label can carry of the model's are the words a search looks for, in quotes
export type ChatLink = { href: RouteUrlObject; label: string }
// `of`: the card an interpretation is of (the "interpret" link in the bubble), on the answer and
// on its shrug alike. An answer to what was typed has none. `mentions`: where the answer names
// symbols of the user's, found by our code (mentions.ts); the bubble links those words.
export type ChatMessage =
  | { from: "you"; text: string }
  | {
      from: "sheep"
      text: string
      links: ChatLink[]
      note: string | null
      of?: About
      mentions?: Mention[]
    }
  | { from: "sheep"; silence: SheepSilence; of?: About } // a shrug: no answer, and why
export interface Conversation {
  // The page it was started on, as the router names it ("/dreams", "/blog/<post>"). A
  // conversation belongs to that page (maintainer, 2026-12-10): on any other page the chat
  // starts again. null: no conversation.
  page: string | null
  messages: ChatMessage[]
  pending: boolean // an answer is on its way: one thing is asked at a time
  // A link under one of its answers was followed, to another page: that answer goes along
  // (maintainer, 2026-12-11: "for every page jump show the last tip which lead there"). Until
  // that page is there the conversation is still its own page's. Never stored.
  following?: { to: string; message: ChatMessage }
}
export const NO_CONVERSATION: Conversation = {
  page: null,
  messages: [],
  pending: false,
}
// Settings' sheep says what a card is for and nothing else (maintainer, 2026-12-10; 2026-12-11:
// "except the settings page which has predefined help texts"): no answer goes along to it
export const STARTS_OVER_ON = "/settings"
// What a conversation leaves on the page a followed link leads to: the answer the link stood
// under, as the first line of a new chat; null when it leads nowhere with it
function broughtAlong(conversation: Conversation, page: string): Conversation | null {
  const { following } = conversation
  if (!following || following.to !== page) return null
  return { page, messages: [following.message], pending: false }
}
// The conversation as this page has it: its own, or none (one of another page is not shown here,
// is not sent along, and holds nothing back), but for the answer whose link led here. That one
// is this page's from its first render, before `arrived` has settled it.
export function conversationOn(conversation: Conversation, page: string): Conversation {
  if (conversation.page === page) return conversation
  return broughtAlong(conversation, page) ?? NO_CONVERSATION
}
// What a typed message is answered with (sayToElectricSheep)
export type SayResult =
  | { ok: true; text: string; links: ChatLink[]; mentions: Mention[] }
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
  | { type: "asked"; page: string } // the bubble's "interpret" link: nothing typed, an answer awaited
  | { type: "said"; page: string; text: string }
  | { type: "answered"; message: ChatMessage }
  | { type: "failed" } // the unavailable shrug
  | { type: "abandoned" } // the page goes away with an answer still on its way
  // a link under that answer was clicked: where it leads, the answer goes along
  | { type: "followed"; to: string; message: ChatMessage }
  | { type: "arrived"; page: string } // a page shows: a conversation of another page ends here
  | { type: "forgotten" } // ✕, logout, the sheep brought to another card

export function nextConversation(state: Conversation, event: ConversationEvent): Conversation {
  switch (event.type) {
    // while an answer is on its way nothing else is asked: that ask cannot be taken back. On
    // this page, that is: what was left on another page holds nothing back here
    // what was said stays: the interpretation is one more answer of the page's one chat
    case "asked": {
      const here = conversationOn(state, event.page)
      if (here.pending) return state
      return { page: event.page, messages: here.messages, pending: true }
    }
    case "said": {
      const here = conversationOn(state, event.page)
      if (here.pending) return state
      return {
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
    // Only an answer of this very conversation, and only to another page: a link to a place on
    // the same page is no jump, and the chat stays whole. What is asked or typed after the click
    // takes it back (`asked` and `said` build the state anew).
    case "followed": {
      const { to, message } = event
      const answer = message.from === "sheep" && !("silence" in message)
      if (!answer || !state.messages.includes(message)) return state
      if (to === state.page || to === STARTS_OVER_ON) return state
      return { ...state, following: { to, message } }
    }
    // Another page than its own ends a conversation (maintainer, 2026-12-10), whatever led
    // there; the answer whose link did is the new page's first line.
    case "arrived":
      if (state.page === null || state.page === event.page) return state
      return broughtAlong(state, event.page) ?? NO_CONVERSATION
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

// What a shrug of the sheep's answered: an interpretation that was asked for (the shrug carries
// its card), or a typed message. The two have lines of their own in copy.ts: a typed message is
// counted apart from an interpretation and is never "too thin".
export function silenceKind(messages: ChatMessage[], index: number): "dream" | "symbol" | "typed" {
  const message = messages[index]
  return message?.from === "sheep" && message.of ? message.of.kind : "typed"
}

// Whether this chat holds an interpretation of that card already (a shrug is none): the bubble
// stops offering one that is right there to read.
export function interpretedHere(messages: ChatMessage[], card: About): boolean {
  return messages.some(
    (message) =>
      message.from === "sheep" &&
      !("silence" in message) &&
      message.of?.kind === card.kind &&
      message.of.id === card.id
  )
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

// What goes along with a new message: the last MAX_EXCHANGES exchanges, who said what, each text
// cut, and of an answer the labels of its links (never a note): `moved` when its one link took
// them to a card of `page` by itself (jumpTarget), the page the conversation is on, right after
// their question. A shrug is no
// answer, so it is left out together with the question it was the answer to; the question still
// waiting for its answer is the message being sent, not history. An interpretation has no
// question before it and is kept while it fits.
export function history(messages: ChatMessage[], page: string | null = null): Said[] {
  const said: Said[] = []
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
      const links = message.links
        .slice(0, MAX_HISTORY_LINKS)
        .map((link) => cut(link.label, MAX_LINK_LABEL_CHARS))
      said.push({
        from: "sheep",
        text: cut(message.text, MAX_HISTORY_TEXT_CHARS),
        ...(links.length > 0 && { links }),
        // an answer to a question asked here: one that came along from another page (no
        // question before it) was followed by a click, and the conversation says so already
        ...(page !== null &&
          said[said.length - 1]?.from === "you" &&
          jumpTarget(message, page) !== null && { moved: true }),
      })
    }
  }
  dropQuestion()
  return said.slice(-2 * MAX_EXCHANGES)
}
