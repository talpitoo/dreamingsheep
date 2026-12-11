import { useCallback, useEffect, useSyncExternalStore } from "react"
import { readPublicDataFromCookie, useSession } from "src/auth/client"
import type { KeyValueStorage } from "src/core/offline/storage"
import {
  NO_CONVERSATION,
  nextConversation,
  type About,
  type ChatLink,
  type ChatMessage,
  type Conversation,
  type ConversationEvent,
} from "./conversation"
import { isMention } from "./mentions"

// Where the conversation with the electric sheep lives: in the browser tab, and nowhere else
// (issue #49). One store for the whole tab, mirrored into the tab's `sessionStorage` under the
// user's own key so a reload keeps it (a reload only: `takenUpAgain`). It belongs to the page it was started on and is forgotten
// on any other (`ConversationPage`, mounted once for the whole app), by ✕, on logout and account deletion
// (`forgetDeviceData`), and when the user changes under an open tab (`OfflineSupport`). Two tabs
// are two conversations.

export const MAX_STORED_MESSAGES = 100 // the newest ones: the storage is small and shared
const SILENCES = ["thin", "limit", "declined", "unavailable"]

const CHAT_KEY_PREFIX = "ds.chat."
export function chatKey(userId: number): string {
  return `${CHAT_KEY_PREFIX}${userId}`
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function isAbout(value: unknown): value is About {
  return (
    isRecord(value) &&
    (value.kind === "dream" || value.kind === "symbol") &&
    typeof value.id === "number" &&
    Number.isInteger(value.id)
  )
}

// a link of ours: an address on this site (a path and plain parameters) and a label
function isLink(value: unknown): value is ChatLink {
  if (!isRecord(value) || typeof value.label !== "string" || !isRecord(value.href)) return false
  const { pathname, query } = value.href
  if (typeof pathname !== "string" || !/^\/(?!\/)/.test(pathname)) return false
  return (
    query === undefined ||
    (isRecord(query) &&
      Object.values(query).every((part) => typeof part === "string" || typeof part === "number"))
  )
}

function isMessage(value: unknown): value is ChatMessage {
  if (!isRecord(value)) return false
  if (value.from === "you") return typeof value.text === "string"
  if (value.from !== "sheep") return false
  // the card an interpretation is of, where there is one
  if (value.of !== undefined && !isAbout(value.of)) return false
  if ("silence" in value)
    return typeof value.silence === "string" && SILENCES.includes(value.silence)
  const { text, mentions } = value
  return (
    typeof text === "string" &&
    Array.isArray(value.links) &&
    value.links.every(isLink) &&
    (value.note === null || typeof value.note === "string") &&
    // the symbols it names, where it names any: each one inside its text
    (mentions === undefined ||
      (Array.isArray(mentions) &&
        mentions.every((mention) => isMention(mention) && mention.end <= text.length)))
  )
}

// What the storage holds for this user. Anything that lost its shape reads as no conversation at
// all, and it never comes back waiting: the request a reload interrupted is gone. So a question
// at its end is one nobody will answer (the page went away with the answer on its way, and
// without the `pagehide` that takes it back: a discarded tab, a crash), and is left out. With
// nothing said there is no conversation. One without the page it belongs to (an address on this
// site) belongs nowhere, and is none; so is one in the shape of an earlier build (`v`). Never throws.
export function readConversation(storage: KeyValueStorage, userId: number): Conversation {
  try {
    const stored: unknown = JSON.parse(storage.getItem(chatKey(userId)) ?? "null")
    if (!isRecord(stored) || stored.v !== 3) return NO_CONVERSATION
    const { page, messages } = stored
    if (typeof page !== "string" || !/^\/(?!\/)/.test(page)) return NO_CONVERSATION
    if (!Array.isArray(messages) || !messages.every(isMessage)) return NO_CONVERSATION
    const settled = messages[messages.length - 1]?.from === "you" ? messages.slice(0, -1) : messages
    if (settled.length === 0) return NO_CONVERSATION
    return { page, messages: settled, pending: false }
  } catch {
    return NO_CONVERSATION
  }
}

// Never throws: a full or blocked storage only means a reload starts without the conversation
export function writeConversation(
  storage: KeyValueStorage,
  userId: number,
  conversation: Conversation
): void {
  try {
    // nothing said yet (an interpretation was just asked for, and it is on its way) is nothing
    // to keep
    if (conversation.messages.length === 0) {
      storage.removeItem(chatKey(userId))
      return
    }
    storage.setItem(
      chatKey(userId),
      JSON.stringify({
        v: 3,
        page: conversation.page,
        messages: conversation.messages.slice(-MAX_STORED_MESSAGES),
      })
    )
  } catch {
    // nothing kept
  }
}

export function clearConversation(storage: KeyValueStorage, userId: number): void {
  try {
    storage.removeItem(chatKey(userId))
  } catch {
    // nothing there to forget
  }
}

// Conversations of OTHER users found in the tab at boot are dropped: they belong to a session
// that ended without its logout (expired, cookies cleared), and whoever uses the tab now must not
// find them, nor the first user a stale one days later. Logged out (`userId` null) every one
// goes. Takes a sessionStorage-shaped object because it has to list keys. Never throws.
export function forgetOtherConversations(
  storage: Pick<Storage, "length" | "key" | "removeItem">,
  userId: number | null
): void {
  try {
    const own = userId ? chatKey(userId) : null
    const foreign: string[] = []
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)
      if (key && key.startsWith(CHAT_KEY_PREFIX) && key !== own) foreign.push(key)
    }
    for (const key of foreign) storage.removeItem(key)
  } catch {
    // blocked storage: nothing stored, nothing to forget
  }
}

// ---- the tab's one conversation ----------------------------------------------------------
let current: Conversation = NO_CONVERSATION
let owner: number | null = null // the user it belongs to: nobody else's events touch it
const listeners = new Set<() => void>()

function set(next: Conversation): void {
  if (next === current) return
  current = next
  listeners.forEach((listener) => listener())
}
function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
// `window.sessionStorage` itself can throw where storage is blocked
function tabStorage(): KeyValueStorage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

// The tab's conversation as it is this instant, for a click handler: the rendered one can be a
// render behind (a second press of send before the first one shows)
export function currentConversation(): Conversation {
  return current
}

// The request whose answer is still wanted, for the whole tab: an answer that comes back after ✕,
// after a newer question or on another page is nobody's and is dropped.
let ticket = 0
/** A question goes out: its answer is the only one wanted from now on. */
export function newQuestion(): number {
  return ++ticket
}
/** Whether that question's answer is still wanted. */
export function stillWanted(question: number): boolean {
  return question === ticket
}
/** ✕, another page, the opt-in switched off: an answer still on its way is nobody's now. */
export function dropAnswers(): void {
  ticket++
}

// Logout, account deletion, the user changing under an open tab: the tab's conversation goes, and
// that user's copy in the tab's storage, and an answer still on its way is nobody's (it must not
// move the address of whoever is here next). Never throws.
export function forgetConversation(userId: number | null | undefined): void {
  dropAnswers()
  owner = null
  set(NO_CONVERSATION)
  const storage = tabStorage()
  if (storage && userId) clearConversation(storage, userId)
}

// The page is going away (a reload, a full-page link, the tab closing) with an answer still on
// its way: the request dies with the page, and the browser reports that as a failed request while
// the page is still there to hear it. Before it does, what was asked is taken back (the
// `abandoned` event), in the tab's storage too.
function abandonPending(): void {
  if (!current.pending || owner === null) return
  const next = nextConversation(current, { type: "abandoned" })
  set(next)
  const storage = tabStorage()
  if (storage) writeConversation(storage, owner, next)
}

// A stored conversation is taken up again by a reload of its page, and by nothing else. Coming to
// the page by the browser's Back or Forward (from another site too) or by a link from elsewhere
// is arriving: the chat ended when its page was left, which is what every text about it says
// ("until you go to another page"). `loadedBy` is the navigation's `type` in the browser's own
// words (to Chrome the page's own address typed again is a reload). A browser that does not
// say starts over: a chat lost on a reload is the smaller mistake than one that comes back.
export function takenUpAgain(loadedBy: string | undefined): boolean {
  return loadedBy === "reload"
}
// The older way to ask (`performance.navigation`), for a browser that lists no navigation entry
const OLDER_TYPES: Record<number, string> = { 0: "navigate", 1: "reload", 2: "back_forward" }
type NavigationClock = {
  getEntriesByType?: (type: string) => unknown[]
  navigation?: { type?: number }
}
export function arrivedBy(clock: NavigationClock): string | undefined {
  try {
    const [entry] = clock.getEntriesByType?.("navigation") ?? []
    const type = (entry as { type?: unknown } | undefined)?.type
    if (typeof type === "string") return type
    const older = clock.navigation?.type
    return typeof older === "number" ? OLDER_TYPES[older] : undefined
  } catch {
    return undefined
  }
}
function loadedBy(): string | undefined {
  return typeof performance === "undefined" ? undefined : arrivedBy(performance)
}
// How the document was loaded has its say once, on what the storage held before it: whatever
// is in there afterwards, this document wrote itself.
let arrived = false

// Back to a page the browser had kept whole (its back/forward cache): nothing was loaded, so
// nothing looked into the storage, and the conversation is still in memory. It is arriving all
// the same.
function restoredWhole(event: PageTransitionEvent): void {
  if (!event.persisted) return
  dropAnswers()
  const storage = tabStorage()
  if (storage && owner !== null) clearConversation(storage, owner)
  set(NO_CONVERSATION)
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", abandonPending)
  window.addEventListener("pageshow", restoredWhole)
}

// The conversation of whoever is logged in, and the way to move it on. Read from the tab's
// storage after mount (the server renders none); every change is written back. Logged out it is
// no conversation and events do nothing.
export function useConversation(): [Conversation, (event: ConversationEvent) => Conversation] {
  const { userId } = useSession()
  const conversation = useSyncExternalStore(
    subscribe,
    () => current,
    () => NO_CONVERSATION
  )

  useEffect(() => {
    // Who is logged in, by the cookie itself: a component that hydrates later than another one
    // renders once with nobody (useSession's server snapshot) after the first has found the
    // user, and that is not somebody leaving. Taken as one, it wiped the stored conversation.
    const here = (readPublicDataFromCookie().userId as number | undefined) ?? null
    if (owner === here) return
    const storage = tabStorage()
    // the one who was here is gone (a logout in another tab): their conversation goes with them,
    // and so does an answer to them still on its way
    if (owner !== null) dropAnswers()
    if (owner !== null && storage) clearConversation(storage, owner)
    owner = here
    if (here === null || !storage) return set(NO_CONVERSATION)
    if (!arrived && !takenUpAgain(loadedBy())) clearConversation(storage, here)
    arrived = true
    set(readConversation(storage, here))
  }, [userId])

  const dispatch = useCallback(
    (event: ConversationEvent): Conversation => {
      // an answer that arrives for someone who has left changes nothing
      if (userId === null || owner !== userId) return NO_CONVERSATION
      const next = nextConversation(current, event)
      if (next !== current) {
        set(next)
        const storage = tabStorage()
        if (storage) writeConversation(storage, userId, next)
      }
      return next
    },
    [userId]
  )

  return [userId !== null && owner === userId ? conversation : NO_CONVERSATION, dispatch]
}
