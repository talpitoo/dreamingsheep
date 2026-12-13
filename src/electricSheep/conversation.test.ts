import { describe, expect, it } from "vitest"
import {
  LINK_PAGES,
  MAX_EXCHANGES,
  MAX_HISTORY_TEXT_CHARS,
  MAX_LINK_LABEL_CHARS,
  MAX_MESSAGE_CHARS,
  NO_CONVERSATION,
  STARTS_OVER_ON,
  cleanMessage,
  conversationOn,
  history,
  interpretedHere,
  jumpTarget,
  linkPageOf,
  localDay,
  nextConversation,
  silenceKind,
  type ChatMessage,
  type Conversation,
} from "./conversation"

const you = (text: string): ChatMessage => ({ from: "you", text })
const sheep = (text: string): ChatMessage => ({ from: "sheep", text, links: [], note: null })
// the page the conversations of these tests are on
const PAGE = "/dreams"

describe("nextConversation", () => {
  // the page goes away (a reload, a full-page link) with an answer on its way: what was asked
  // and not answered is taken back, and nothing is left waiting or shrugging
  it("abandoned: an interpretation that got no answer leaves the chat as it was", () => {
    const asked: Conversation = { page: PAGE, messages: [], pending: true }
    expect(nextConversation(asked, { type: "abandoned" })).toEqual(NO_CONVERSATION)
    // asked for in the middle of a chat: nothing was typed for it, so nothing is taken back
    const later: Conversation = { page: PAGE, messages: [you("hi"), sheep("baa")], pending: true }
    expect(nextConversation(later, { type: "abandoned" })).toEqual({
      page: PAGE,
      messages: [you("hi"), sheep("baa")],
      pending: false,
    })
  })

  it("abandoned: a typed question that got no answer is taken back, the rest stays", () => {
    const asked: Conversation = {
      page: PAGE,
      messages: [sheep("baa"), you("and?"), sheep("baa baa"), you("and then?")],
      pending: true,
    }
    expect(nextConversation(asked, { type: "abandoned" })).toEqual({
      page: PAGE,
      messages: [sheep("baa"), you("and?"), sheep("baa baa")],
      pending: false,
    })
    // the first thing typed: nothing is left at all
    const first: Conversation = { page: PAGE, messages: [you("hi")], pending: true }
    expect(nextConversation(first, { type: "abandoned" })).toEqual(NO_CONVERSATION)
  })

  it("abandoned: with nothing on its way, nothing changes", () => {
    const settled: Conversation = {
      page: PAGE,
      messages: [you("hi"), sheep("baa")],
      pending: false,
    }
    expect(nextConversation(settled, { type: "abandoned" })).toBe(settled)
    expect(nextConversation(NO_CONVERSATION, { type: "abandoned" })).toBe(NO_CONVERSATION)
  })

  // "interpret this dream" in the bubble: one chat per page (maintainer, 2026-12-11), so what
  // was said stays, and the interpretation is added to it
  it("asking for an interpretation keeps what was said, and waits", () => {
    const talking: Conversation = {
      page: PAGE,
      messages: [you("hi"), sheep("baa")],
      pending: false,
    }
    expect(nextConversation(talking, { type: "asked", page: PAGE })).toEqual({
      page: PAGE,
      messages: [you("hi"), sheep("baa")],
      pending: true,
    })
    // the first thing in a chat: nothing said yet, and waiting
    expect(nextConversation(NO_CONVERSATION, { type: "asked", page: PAGE })).toEqual({
      page: PAGE,
      messages: [],
      pending: true,
    })
  })

  it("one thing is asked at a time", () => {
    const said = nextConversation(NO_CONVERSATION, {
      type: "said",
      page: PAGE,
      text: "where are my flying dreams?",
    })
    expect(said).toEqual({
      page: PAGE,
      messages: [you("where are my flying dreams?")],
      pending: true,
    })
    expect(nextConversation(said, { type: "said", page: PAGE, text: "again" })).toBe(said)
    // an interpretation asked for while it waits asks nothing either
    expect(nextConversation(said, { type: "asked", page: PAGE })).toBe(said)
    const asked = nextConversation(NO_CONVERSATION, { type: "asked", page: PAGE })
    expect(nextConversation(asked, { type: "said", page: PAGE, text: "and?" })).toBe(asked)

    const interpreted: Conversation = {
      page: PAGE,
      messages: [sheep("a door too many.")],
      pending: false,
    }
    expect(
      nextConversation(interpreted, { type: "said", page: PAGE, text: "which door?" })
    ).toEqual({
      page: PAGE,
      messages: [sheep("a door too many."), you("which door?")],
      pending: true,
    })
  })

  it("an answer, a shrug and a failure all end the wait", () => {
    const waiting = nextConversation(NO_CONVERSATION, { type: "said", page: PAGE, text: "baa?" })
    const answer: ChatMessage = {
      from: "sheep",
      text: "baa.",
      links: [{ href: { pathname: "/stats" }, label: "Stats" }],
      note: null,
    }
    expect(nextConversation(waiting, { type: "answered", message: answer })).toEqual({
      page: PAGE,
      messages: [you("baa?"), answer],
      pending: false,
    })
    const shrug: ChatMessage = { from: "sheep", silence: "limit" }
    expect(nextConversation(waiting, { type: "answered", message: shrug })).toEqual({
      page: PAGE,
      messages: [you("baa?"), shrug],
      pending: false,
    })
    expect(nextConversation(waiting, { type: "failed" })).toEqual({
      page: PAGE,
      messages: [you("baa?"), { from: "sheep", silence: "unavailable" }],
      pending: false,
    })
  })

  it("✕ forgets everything, even while it waits", () => {
    const waiting = nextConversation(NO_CONVERSATION, { type: "asked", page: PAGE })
    expect(nextConversation(waiting, { type: "forgotten" })).toBe(NO_CONVERSATION)
  })

  it("an answer that arrives after ✕ is dropped", () => {
    expect(
      nextConversation(NO_CONVERSATION, {
        type: "answered",
        message: sheep("late"),
      })
    ).toBe(NO_CONVERSATION)
    expect(nextConversation(NO_CONVERSATION, { type: "failed" })).toBe(NO_CONVERSATION)
  })

  it("never changes the state it was given", () => {
    const before: Conversation = { page: PAGE, messages: [you("a")], pending: true }
    const copy = JSON.parse(JSON.stringify(before))
    nextConversation(before, { type: "answered", message: sheep("b") })
    expect(before).toEqual(copy)
  })
})

// A conversation belongs to the page it was started on (maintainer, 2026-12-10): on another page
// the chat starts again.
describe("a conversation and its page", () => {
  const onDreams: Conversation = {
    page: "/dreams",
    messages: [sheep("a door too many."), you("which?"), sheep("the red one.")],
    pending: false,
  }

  it("is the conversation on its own page, and none on any other", () => {
    expect(conversationOn(onDreams, "/dreams")).toBe(onDreams)
    expect(conversationOn(onDreams, "/symbols")).toBe(NO_CONVERSATION)
    expect(conversationOn(onDreams, "/blog/use-case-four-dreaming-offline")).toBe(NO_CONVERSATION)
    expect(conversationOn(NO_CONVERSATION, "/dreams")).toBe(NO_CONVERSATION)
  })

  it("what is typed on another page starts a new one: nothing said before", () => {
    expect(
      nextConversation(onDreams, { type: "said", page: "/symbols", text: "and here?" })
    ).toEqual({ page: "/symbols", messages: [you("and here?")], pending: true })
    // and so does an interpretation asked for there
    expect(nextConversation(onDreams, { type: "asked", page: "/symbols" })).toEqual({
      page: "/symbols",
      messages: [],
      pending: true,
    })
  })

  it("an answer still on its way on the page that was left holds nothing back", () => {
    const waiting: Conversation = { ...onDreams, messages: [you("hm?")], pending: true }
    expect(
      nextConversation(waiting, { type: "said", page: "/symbols", text: "and here?" })
    ).toEqual({ page: "/symbols", messages: [you("and here?")], pending: true })
    expect(nextConversation(waiting, { type: "asked", page: "/symbols" })).toEqual({
      page: "/symbols",
      messages: [],
      pending: true,
    })
  })

  it("a reload in the middle keeps the page", () => {
    const waiting = nextConversation(onDreams, { type: "said", page: "/dreams", text: "and?" })
    expect(nextConversation(waiting, { type: "abandoned" })).toEqual(onDreams)
  })
})

// The answer whose link was followed goes along to the page it leads to (maintainer, 2026-12-11:
// "for every page jump show the last tip which lead there"), and is all that does: the chat
// starts again there, with that answer as its first line.
describe("the answer that goes along with its own link", () => {
  const faq: ChatMessage = {
    from: "sheep",
    text: "that is on the FAQ.",
    links: [{ href: { pathname: "/faq", query: { id: "who" } }, label: "FAQ: Who?" }],
    note: null,
  }
  const onDreams: Conversation = {
    page: "/dreams",
    messages: [you("who reads this?"), faq, you("and then?"), sheep("nothing.")],
    pending: false,
  }
  const followed = nextConversation(onDreams, { type: "followed", to: "/faq", message: faq })

  it("until the page is there, the conversation is still its own page's, whole", () => {
    expect(conversationOn(followed, "/dreams").messages).toEqual(onDreams.messages)
    expect(followed.page).toBe("/dreams")
  })

  it("on the page the link leads to it is that one answer, from the first render on", () => {
    expect(conversationOn(followed, "/faq")).toEqual({
      page: "/faq",
      messages: [faq],
      pending: false,
    })
    // and on any other page there is none, as ever
    expect(conversationOn(followed, "/symbols")).toBe(NO_CONVERSATION)
  })

  it("arriving there keeps that answer and nothing else", () => {
    expect(nextConversation(followed, { type: "arrived", page: "/faq" })).toEqual({
      page: "/faq",
      messages: [faq],
      pending: false,
    })
  })

  it("arriving anywhere else forgets the conversation, as a page left behind always did", () => {
    expect(nextConversation(followed, { type: "arrived", page: "/symbols" })).toEqual(
      NO_CONVERSATION
    )
    expect(nextConversation(onDreams, { type: "arrived", page: "/faq" })).toEqual(NO_CONVERSATION)
  })

  it("arriving on its own page changes nothing", () => {
    expect(nextConversation(onDreams, { type: "arrived", page: "/dreams" })).toBe(onDreams)
    expect(nextConversation(NO_CONVERSATION, { type: "arrived", page: "/dreams" })).toBe(
      NO_CONVERSATION
    )
  })

  it("an answer still on its way does not come along", () => {
    const waiting: Conversation = { ...onDreams, messages: [faq, you("and?")], pending: true }
    const left = nextConversation(waiting, { type: "followed", to: "/faq", message: faq })
    expect(nextConversation(left, { type: "arrived", page: "/faq" })).toEqual({
      page: "/faq",
      messages: [faq],
      pending: false,
    })
  })

  it("only an answer of this conversation is followed: not a shrug, not what was typed", () => {
    const shrug: ChatMessage = { from: "sheep", silence: "limit" }
    const stranger = sheep("from another chat.")
    for (const message of [shrug, you("who reads this?"), stranger]) {
      const chat: Conversation = { ...onDreams, messages: [...onDreams.messages, shrug] }
      const next = nextConversation(chat, { type: "followed", to: "/faq", message })
      expect(nextConversation(next, { type: "arrived", page: "/faq" })).toEqual(NO_CONVERSATION)
    }
  })

  it("a link to a place on the same page is no jump: the chat stays whole", () => {
    const same = nextConversation(onDreams, { type: "followed", to: "/dreams", message: faq })
    expect(conversationOn(same, "/dreams").messages).toEqual(onDreams.messages)
    expect(nextConversation(same, { type: "arrived", page: "/dreams" }).messages).toEqual(
      onDreams.messages
    )
  })

  // Settings' sheep says what a card is for and nothing else (maintainer, 2026-12-10 and
  // 2026-12-11: "except the settings page which has predefined help texts")
  it("nothing goes along to Settings", () => {
    const settings = nextConversation(onDreams, {
      type: "followed",
      to: STARTS_OVER_ON,
      message: faq,
    })
    expect(STARTS_OVER_ON).toBe("/settings")
    expect(conversationOn(settings, "/settings")).toBe(NO_CONVERSATION)
    expect(nextConversation(settings, { type: "arrived", page: "/settings" })).toEqual(
      NO_CONVERSATION
    )
  })

  it("what is said next on its own page takes the link's promise back", () => {
    const said = nextConversation(followed, { type: "said", page: "/dreams", text: "wait" })
    expect(conversationOn(said, "/faq")).toBe(NO_CONVERSATION)
    const asked = nextConversation(followed, { type: "asked", page: "/dreams" })
    expect(conversationOn(asked, "/faq")).toBe(NO_CONVERSATION)
  })

  it("the answer that came along is history for what is typed next", () => {
    const there = nextConversation(followed, { type: "arrived", page: "/faq" })
    const next = nextConversation(there, { type: "said", page: "/faq", text: "and?" })
    expect(next.messages).toEqual([faq, you("and?")])
    // with its link's label, and not as a link that moved them: they clicked it
    expect(history(next.messages, "/faq")).toEqual([
      { from: "sheep", text: "that is on the FAQ.", links: ["FAQ: Who?"] },
    ])
  })
})

// An answer that points at one card of the page the sheep is on: the sheep goes there by itself
describe("jumpTarget", () => {
  const answer = (...links: { pathname: string; query?: Record<string, string | number> }[]) =>
    ({
      from: "sheep",
      text: "it is on that card.",
      links: links.map((href) => ({ href, label: "a card" })),
      note: null,
    } as ChatMessage)
  const card = { pathname: "/privacy-policy", query: { id: "international-transfers" } }

  it("is the one link of an answer, when it names a card of this page", () => {
    expect(jumpTarget(answer(card), "/privacy-policy")).toEqual(card)
    const symbol = { pathname: "/symbols", query: { id: 887 } }
    expect(jumpTarget(answer(symbol), "/symbols")).toEqual(symbol)
  })

  it("is nothing for a card of another page: that stays a link to click", () => {
    expect(jumpTarget(answer(card), "/terms-of-service")).toBeNull()
    expect(jumpTarget(answer({ pathname: "/blog", query: { id: "a-post" } }), "/blog/a-post")).toBe(
      null
    )
  })

  it("is nothing when the link names no card: a search, the page itself, a day", () => {
    expect(
      jumpTarget(answer({ pathname: "/search", query: { q: "lighthouse" } }), "/search")
    ).toBeNull()
    expect(jumpTarget(answer({ pathname: "/privacy-policy" }), "/privacy-policy")).toBeNull()
    expect(
      jumpTarget(answer({ pathname: "/dreams", query: { date: "2026-12-09" } }), "/dreams")
    ).toBeNull()
  })

  it("is nothing when the answer has more than one link, or none: no place is the answer", () => {
    const other = { pathname: "/privacy-policy", query: { id: "cookies" } }
    expect(jumpTarget(answer(card, other), "/privacy-policy")).toBeNull()
    expect(jumpTarget(answer(), "/privacy-policy")).toBeNull()
  })

  it("is nothing for a shrug and for what was typed", () => {
    expect(jumpTarget({ from: "sheep", silence: "limit" }, "/privacy-policy")).toBeNull()
    expect(jumpTarget(you("where?"), "/privacy-policy")).toBeNull()
  })
})

describe("cleanMessage", () => {
  it("refuses nothing-but-spaces and never cuts through an emoji", () => {
    expect(cleanMessage("   ")).toBeNull()
    expect(cleanMessage("")).toBeNull()
    expect(cleanMessage(" \n\t ")).toBeNull()
    expect(cleanMessage("a".repeat(MAX_MESSAGE_CHARS - 1) + "🐑")).toBe(
      "a".repeat(MAX_MESSAGE_CHARS - 1)
    )
  })

  it("trims, and cuts at the limit", () => {
    expect(cleanMessage("  why do i fly?  ")).toBe("why do i fly?")
    expect(cleanMessage("a".repeat(MAX_MESSAGE_CHARS + 50))).toBe("a".repeat(MAX_MESSAGE_CHARS))
    expect(cleanMessage("a".repeat(998) + "🐑")).toBe("a".repeat(998) + "🐑")
    // the spaces before the text do not count against it
    expect(cleanMessage(" ".repeat(50) + "a".repeat(MAX_MESSAGE_CHARS))).toBe(
      "a".repeat(MAX_MESSAGE_CHARS)
    )
  })
})

describe("history", () => {
  it("is the last ten exchanges, without shrugs", () => {
    const messages: ChatMessage[] = []
    for (let n = 1; n <= 12; n++) messages.push(you(`q${n}`), sheep(`a${n}`))
    const sent = history(messages)
    expect(sent).toHaveLength(2 * MAX_EXCHANGES)
    expect(sent[0]).toEqual({ from: "you", text: "q3" })
    expect(sent[sent.length - 1]).toEqual({ from: "sheep", text: "a12" })
  })

  it("a shrug goes, and the question it was the answer to", () => {
    expect(
      history([
        you("q1"),
        sheep("a1"),
        you("too much today?"),
        { from: "sheep", silence: "limit" },
        you("q3"),
        sheep("a3"),
      ])
    ).toEqual([
      { from: "you", text: "q1" },
      { from: "sheep", text: "a1" },
      { from: "you", text: "q3" },
      { from: "sheep", text: "a3" },
    ])
    expect(history([{ from: "sheep", silence: "thin" }])).toEqual([])
  })

  it("an interpretation has no question before it, and is kept while it fits", () => {
    expect(
      history([sheep("your dream has a door too many."), you("which?"), sheep("the red one.")])
    ).toEqual([
      { from: "sheep", text: "your dream has a door too many." },
      { from: "you", text: "which?" },
      { from: "sheep", text: "the red one." },
    ])
    const long: ChatMessage[] = [sheep("the interpretation")]
    for (let n = 1; n <= MAX_EXCHANGES; n++) long.push(you(`q${n}`), sheep(`a${n}`))
    const sent = history(long)
    expect(sent).toHaveLength(2 * MAX_EXCHANGES)
    expect(sent[0]).toEqual({ from: "you", text: "q1" })
  })

  it("the question still waiting for its answer is not history", () => {
    expect(history([you("q1"), sheep("a1"), you("being sent now")])).toEqual([
      { from: "you", text: "q1" },
      { from: "sheep", text: "a1" },
    ])
    expect(history([you("the first thing typed")])).toEqual([])
  })

  it("cuts each earlier text, never through an emoji, and carries only who said what", () => {
    const [mine, its] = history([
      you("q".repeat(MAX_HISTORY_TEXT_CHARS - 1) + "🐑"),
      {
        from: "sheep",
        text: "a".repeat(MAX_HISTORY_TEXT_CHARS + 10),
        links: [{ href: { pathname: "/stats" }, label: "Stats" }],
        note: "only part of it was read",
      },
    ])
    expect(mine).toEqual({ from: "you", text: "q".repeat(MAX_HISTORY_TEXT_CHARS - 1) })
    // the links go along by their labels (round 1 of the persona run, 2026-12-12), never a note
    expect(its).toEqual({
      from: "sheep",
      text: "a".repeat(MAX_HISTORY_TEXT_CHARS),
      links: ["Stats"],
    })
  })

  // round 1 (Z8.3): asked "why did you bring me here?" right after its one link had, it said it
  // had not
  it("an answer whose one link took them to a card of its own page says so", () => {
    const answer: ChatMessage = {
      from: "sheep",
      text: "Only you.",
      links: [
        {
          href: { pathname: "/faq", query: { id: "who-can-read-my-dreams" } },
          label: "Who can read my dreams?",
        },
      ],
      note: null,
    }
    expect(history([you("who reads them?"), answer], "/faq")).toEqual([
      { from: "you", text: "who reads them?" },
      { from: "sheep", text: "Only you.", links: ["Who can read my dreams?"], moved: true },
    ])
    // from another page it was a link to click, and went nowhere by itself
    expect(history([you("who reads them?"), answer], "/dreams")[1]).toEqual({
      from: "sheep",
      text: "Only you.",
      links: ["Who can read my dreams?"],
    })
  })

  it("an answer's labels are cut, and an answer without links has none", () => {
    const [its] = history([
      {
        from: "sheep",
        text: "Look.",
        links: [{ href: { pathname: "/search" }, label: "s".repeat(MAX_LINK_LABEL_CHARS + 5) }],
        note: null,
      },
    ])
    expect(its).toEqual({ from: "sheep", text: "Look.", links: ["s".repeat(MAX_LINK_LABEL_CHARS)] })
    expect(history([sheep("No links.")])).toEqual([{ from: "sheep", text: "No links." }])
  })
})

describe("the page a typed message comes from", () => {
  it("is named by the address's first part", () => {
    expect(linkPageOf("/dreams")).toBe("dreams")
    expect(linkPageOf("/search")).toBe("search")
    expect(linkPageOf("/privacy-policy")).toBe("privacy-policy")
    expect(linkPageOf("/blog/use-case-four-dreaming-offline")).toBe("blog")
  })

  it("every page of the list is found by its own address", () => {
    for (const page of LINK_PAGES) expect(linkPageOf(`/${page}`)).toBe(page)
  })

  it("a page that is not on the list is no page", () => {
    for (const pathname of ["/", "", "/contact", "/dreamsicle", "/statsy/stats", "dreams"])
      expect(linkPageOf(pathname), pathname).toBeNull()
  })
})

describe("the browser's own day", () => {
  it("is the day on the local calendar, whatever the hour", () => {
    expect(localDay(new Date(2026, 11, 10, 23, 59))).toBe("2026-12-10")
    expect(localDay(new Date(2026, 11, 10, 0, 1))).toBe("2026-12-10")
    expect(localDay(new Date(2027, 0, 5, 12))).toBe("2027-01-05")
  })
})

// A shrug says what it could not do: read a dream, read a symbol, or answer what was typed. An
// interpretation and its shrug carry the card they are of; an answer to what was typed does not.
describe("silenceKind", () => {
  const typed: ChatMessage = { from: "sheep", silence: "limit" }
  const ofDream: ChatMessage = { from: "sheep", silence: "thin", of: { kind: "dream", id: 1 } }
  const ofSymbol: ChatMessage = { from: "sheep", silence: "thin", of: { kind: "symbol", id: 2 } }

  it("an interpretation was not given: the shrug is about that dream or symbol", () => {
    expect(silenceKind([ofDream], 0)).toBe("dream")
    expect(silenceKind([ofSymbol], 0)).toBe("symbol")
    // in the middle of a chat too, whatever was typed around it
    expect(silenceKind([you("hi"), sheep("baa"), ofSymbol, you("and?"), typed], 2)).toBe("symbol")
  })

  it("a typed message was not answered: the shrug is about what was typed", () => {
    expect(silenceKind([you("hi"), typed], 1)).toBe("typed")
    expect(silenceKind([ofSymbol, you("and?"), typed], 2)).toBe("typed")
    // the unavailable shrug of a request that failed carries no card either
    expect(silenceKind([typed], 0)).toBe("typed")
  })
})

// The bubble offers "interpret this dream" for the card the sheep was brought to, until that card
// was interpreted in this very chat.
describe("interpretedHere", () => {
  const dream = { kind: "dream" as const, id: 1 }
  const read: ChatMessage = { ...sheep("a door too many."), of: dream } as ChatMessage

  it("is true once the chat holds an interpretation of that card", () => {
    expect(interpretedHere([you("hi"), sheep("baa"), read], dream)).toBe(true)
    expect(interpretedHere([read, you("which door?"), sheep("the red one.")], dream)).toBe(true)
  })

  it("another card's interpretation, a shrug and a typed answer do not count", () => {
    expect(interpretedHere([read], { kind: "dream", id: 2 })).toBe(false)
    expect(interpretedHere([read], { kind: "symbol", id: 1 })).toBe(false)
    expect(interpretedHere([{ from: "sheep", silence: "limit", of: dream }], dream)).toBe(false)
    expect(interpretedHere([you("interpret it"), sheep("baa")], dream)).toBe(false)
    expect(interpretedHere([], dream)).toBe(false)
  })
})
