import { describe, expect, it } from "vitest"
import {
  LINK_PAGES,
  MAX_EXCHANGES,
  MAX_HISTORY_TEXT_CHARS,
  MAX_MESSAGE_CHARS,
  NO_CONVERSATION,
  cleanMessage,
  history,
  linkPageOf,
  localDay,
  nextConversation,
  silenceKind,
  type ChatMessage,
  type Conversation,
} from "./conversation"

const you = (text: string): ChatMessage => ({ from: "you", text })
const sheep = (text: string): ChatMessage => ({ from: "sheep", text, links: [], note: null })

describe("nextConversation", () => {
  // the page goes away (a reload, a full-page link) with an answer on its way: what was asked
  // and not answered is taken back, and nothing is left waiting or shrugging
  it("abandoned: a card's button that got no answer leaves no conversation", () => {
    const asked: Conversation = { about: { kind: "dream", id: 1 }, messages: [], pending: true }
    expect(nextConversation(asked, { type: "abandoned" })).toEqual(NO_CONVERSATION)
  })

  it("abandoned: a typed question that got no answer is taken back, the rest stays", () => {
    const about = { kind: "symbol" as const, id: 7 }
    const asked: Conversation = {
      about,
      messages: [sheep("baa"), you("and?"), sheep("baa baa"), you("and then?")],
      pending: true,
    }
    expect(nextConversation(asked, { type: "abandoned" })).toEqual({
      about,
      messages: [sheep("baa"), you("and?"), sheep("baa baa")],
      pending: false,
    })
    // the first thing typed: nothing is left at all
    const first: Conversation = { about: null, messages: [you("hi")], pending: true }
    expect(nextConversation(first, { type: "abandoned" })).toEqual(NO_CONVERSATION)
  })

  it("abandoned: with nothing on its way, nothing changes", () => {
    const settled: Conversation = {
      about: null,
      messages: [you("hi"), sheep("baa")],
      pending: false,
    }
    expect(nextConversation(settled, { type: "abandoned" })).toBe(settled)
    expect(nextConversation(NO_CONVERSATION, { type: "abandoned" })).toBe(NO_CONVERSATION)
  })

  it("a speech bubble click starts over, about that card, and waits", () => {
    const talking: Conversation = {
      about: { kind: "dream", id: 1 },
      messages: [you("hi")],
      pending: false,
    }
    expect(
      nextConversation(talking, { type: "started", about: { kind: "symbol", id: 7 } })
    ).toEqual({
      about: { kind: "symbol", id: 7 },
      messages: [],
      pending: true,
    })
  })

  it("typing keeps the card the conversation is about, and one thing is asked at a time", () => {
    const said = nextConversation(NO_CONVERSATION, {
      type: "said",
      text: "where are my flying dreams?",
    })
    expect(said).toEqual({
      about: null,
      messages: [you("where are my flying dreams?")],
      pending: true,
    })
    expect(nextConversation(said, { type: "said", text: "again" })).toBe(said)
    // a speech bubble click while it waits asks nothing either
    expect(nextConversation(said, { type: "started", about: { kind: "dream", id: 2 } })).toBe(said)

    const aboutADream: Conversation = {
      about: { kind: "dream", id: 1 },
      messages: [sheep("a door too many.")],
      pending: false,
    }
    expect(nextConversation(aboutADream, { type: "said", text: "which door?" })).toEqual({
      about: { kind: "dream", id: 1 },
      messages: [sheep("a door too many."), you("which door?")],
      pending: true,
    })
  })

  it("an answer, a shrug and a failure all end the wait", () => {
    const waiting = nextConversation(NO_CONVERSATION, { type: "said", text: "baa?" })
    const answer: ChatMessage = {
      from: "sheep",
      text: "baa.",
      links: [{ href: { pathname: "/stats" }, label: "Stats" }],
      note: null,
    }
    expect(nextConversation(waiting, { type: "answered", message: answer })).toEqual({
      about: null,
      messages: [you("baa?"), answer],
      pending: false,
    })
    const shrug: ChatMessage = { from: "sheep", silence: "limit" }
    expect(nextConversation(waiting, { type: "answered", message: shrug })).toEqual({
      about: null,
      messages: [you("baa?"), shrug],
      pending: false,
    })
    expect(nextConversation(waiting, { type: "failed" })).toEqual({
      about: null,
      messages: [you("baa?"), { from: "sheep", silence: "unavailable" }],
      pending: false,
    })
  })

  it("✕ forgets everything, the card too, even while it waits", () => {
    const waiting = nextConversation(NO_CONVERSATION, {
      type: "started",
      about: { kind: "dream", id: 1 },
    })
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
    const before: Conversation = { about: null, messages: [you("a")], pending: true }
    const copy = JSON.parse(JSON.stringify(before))
    nextConversation(before, { type: "answered", message: sheep("b") })
    expect(before).toEqual(copy)
  })
})

describe("cleanMessage", () => {
  it("refuses nothing-but-spaces and never cuts through an emoji", () => {
    expect(cleanMessage("   ")).toBeNull()
    expect(cleanMessage("")).toBeNull()
    expect(cleanMessage(" \n\t ")).toBeNull()
    expect(cleanMessage("a".repeat(999) + "🐑")).toBe("a".repeat(999))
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

  it("an answer to a speech bubble click has no question, and is kept while it fits", () => {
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
    expect(its).toEqual({ from: "sheep", text: "a".repeat(MAX_HISTORY_TEXT_CHARS) })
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

describe("silenceKind", () => {
  const shrug: ChatMessage = { from: "sheep", silence: "limit" }

  it("a card's button was not answered: the shrug is about that dream or symbol", () => {
    expect(silenceKind({ about: { kind: "dream", id: 1 }, messages: [shrug] }, 0)).toBe("dream")
    expect(silenceKind({ about: { kind: "symbol", id: 2 }, messages: [shrug] }, 0)).toBe("symbol")
  })

  it("a typed message was not answered: the shrug is about what was typed", () => {
    expect(silenceKind({ about: null, messages: [you("hi"), shrug] }, 1)).toBe("typed")
    // in a conversation about a card too
    const about = { kind: "symbol" as const, id: 2 }
    expect(silenceKind({ about, messages: [sheep("baa"), you("and?"), shrug] }, 2)).toBe("typed")
    // the card's own shrug stays the card's, whatever is typed after it
    expect(silenceKind({ about, messages: [shrug, you("and?"), shrug] }, 0)).toBe("symbol")
  })

  it("a shrug out of nowhere reads as a dream's", () => {
    expect(silenceKind({ about: null, messages: [shrug] }, 0)).toBe("dream")
  })
})
