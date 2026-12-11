import { afterEach, describe, expect, it, vi } from "vitest"
import type { KeyValueStorage } from "src/core/offline/storage"
import { forgetDeviceData } from "src/core/offline/deviceData"
import { NO_CONVERSATION, type Conversation } from "./conversation"
import {
  MAX_STORED_MESSAGES,
  chatKey,
  clearConversation,
  dropAnswers,
  forgetConversation,
  arrivedBy,
  forgetOtherConversations,
  newQuestion,
  readConversation,
  takenUpAgain,
  stillWanted,
  writeConversation,
} from "./conversationStore"

function fakeStorage(): KeyValueStorage & { keys: () => string[] } {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
    removeItem: (key) => {
      map.delete(key)
    },
    keys: () => [...map.keys()],
  }
}
const throwingStorage: KeyValueStorage = {
  getItem: () => {
    throw new Error("blocked")
  },
  setItem: () => {
    throw new Error("full")
  },
  removeItem: () => {
    throw new Error("blocked")
  },
}

const talking: Conversation = {
  page: "/dreams",
  messages: [
    {
      from: "sheep",
      text: "a door too many.",
      links: [],
      note: "only part of it was read",
      of: { kind: "dream", id: 7 },
    },
    { from: "you", text: "which door?" },
    {
      from: "sheep",
      text: "the red one.",
      links: [
        { href: { pathname: "/search", query: { q: "door", symbols: "5" } }, label: "Search" },
      ],
      note: null,
    },
    { from: "you", text: "and today?" },
    { from: "sheep", silence: "limit" },
    { from: "sheep", silence: "thin", of: { kind: "symbol", id: 3 } },
  ],
  pending: false,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("the conversation in the tab's storage", () => {
  it("is kept under the user's own key", () => {
    expect(chatKey(12)).toBe("ds.chat.12")
  })

  it("each user has a conversation of their own", () => {
    const storage = fakeStorage()
    writeConversation(storage, 1, talking)
    expect(readConversation(storage, 2)).toEqual(NO_CONVERSATION)
    // with the card each interpretation was of: a shrug's line and the "interpret" link need it
    expect(readConversation(storage, 1).messages).toEqual(talking.messages)
  })

  it("comes back with the page it belongs to", () => {
    const storage = fakeStorage()
    writeConversation(storage, 1, talking)
    expect(readConversation(storage, 1).page).toBe("/dreams")
  })

  it("a reload never comes back waiting", () => {
    const storage = fakeStorage()
    writeConversation(storage, 1, { ...talking, pending: true })
    expect(readConversation(storage, 1).pending).toBe(false)
    expect(readConversation(storage, 1).messages).toEqual(talking.messages)
  })

  it("broken storage reads as no conversation and never throws", () => {
    const storage = fakeStorage()
    storage.setItem(chatKey(1), "{not json")
    expect(readConversation(storage, 1)).toEqual(NO_CONVERSATION)
    expect(() => writeConversation(throwingStorage, 1, talking)).not.toThrow()
    expect(readConversation(throwingStorage, 1)).toEqual(NO_CONVERSATION)
    expect(() => clearConversation(throwingStorage, 1)).not.toThrow()
  })

  it("anything that lost its shape reads as no conversation", () => {
    const storage = fakeStorage()
    const stored = (value: unknown) => {
      storage.setItem(chatKey(1), JSON.stringify(value))
      return readConversation(storage, 1)
    }
    const said = [
      { from: "you", text: "hi" },
      { from: "sheep", text: "baa", links: [], note: null },
    ]
    const ok = { v: 3, page: "/faq", messages: said }
    expect(stored(ok)).toEqual({ page: "/faq", messages: said, pending: false })
    for (const broken of [
      null,
      [],
      "words",
      // what v6.2's first builds stored had no page: a conversation that belongs nowhere is none
      { ...ok, v: 1 },
      // and the builds after them a card the whole conversation was about: another shape
      { ...ok, v: 2 },
      { ...ok, v: 4 },
      { ...ok, page: undefined },
      { ...ok, page: null },
      { ...ok, page: 5 },
      { ...ok, page: "faq" },
      { ...ok, page: "//evil.example" },
      { ...ok, messages: "none" },
      // the card an interpretation is of is a dream or a symbol by its id, or it is not there
      {
        ...ok,
        messages: [
          { from: "sheep", text: "baa", links: [], note: null, of: { kind: "user", id: 1 } },
        ],
      },
      {
        ...ok,
        messages: [{ from: "sheep", silence: "thin", of: { kind: "dream", id: "1" } }],
      },
      { ...ok, messages: [{ from: "them", text: "hi" }] },
      { ...ok, messages: [{ from: "you", text: 5 }] },
      { ...ok, messages: [{ from: "sheep", silence: "bored" }] },
      { ...ok, messages: [{ from: "sheep", text: "baa", links: "none", note: null }] },
      { ...ok, messages: [{ from: "sheep", text: "baa", links: [], note: 5 }] },
      {
        ...ok,
        messages: [
          { from: "sheep", text: "baa", links: [{ href: "/stats", label: "Stats" }], note: null },
        ],
      },
    ]) {
      expect(stored(broken), JSON.stringify(broken)).toEqual(NO_CONVERSATION)
    }
  })

  it("a link that leads off the site is not a link of ours: the whole thing is dropped", () => {
    const storage = fakeStorage()
    for (const pathname of ["https://evil.example", "//evil.example", "javascript:alert(1)", ""]) {
      storage.setItem(
        chatKey(1),
        JSON.stringify({
          v: 3,
          page: "/faq",
          messages: [
            { from: "sheep", text: "baa", links: [{ href: { pathname }, label: "x" }], note: null },
          ],
        })
      )
      expect(readConversation(storage, 1), pathname).toEqual(NO_CONVERSATION)
    }
  })

  it("an answer comes back with the symbols it names", () => {
    const storage = fakeStorage()
    const naming: Conversation = {
      page: "/dreams",
      messages: [
        {
          from: "sheep",
          text: "dao fits best.",
          links: [],
          note: null,
          mentions: [{ start: 0, end: 3, symbol: 5, icon: "tag" }],
        },
      ],
      pending: false,
    }
    writeConversation(storage, 1, naming)
    expect(readConversation(storage, 1)).toEqual(naming)
  })

  it("a mention that lost its shape, or does not fit its text: the whole thing is dropped", () => {
    for (const mentions of [
      "dao",
      [{ start: 0, end: 3, symbol: 5 }],
      [{ start: 0, end: 3, symbol: 5, icon: "tag hidden" }],
      [{ start: 0, end: 300, symbol: 5, icon: "tag" }],
      [{ start: 2, end: 1, symbol: 5, icon: "tag" }],
    ]) {
      const storage = fakeStorage()
      storage.setItem(
        chatKey(1),
        JSON.stringify({
          v: 3,
          page: "/dreams",
          messages: [{ from: "sheep", text: "dao fits best.", links: [], note: null, mentions }],
        })
      )
      expect(readConversation(storage, 1)).toEqual(NO_CONVERSATION)
    }
  })

  it("no conversation takes no room, and forgetting removes the key", () => {
    const storage = fakeStorage()
    writeConversation(storage, 1, talking)
    expect(storage.keys()).toEqual([chatKey(1)])
    writeConversation(storage, 1, NO_CONVERSATION)
    expect(storage.keys()).toEqual([])
    writeConversation(storage, 1, talking)
    clearConversation(storage, 1)
    expect(storage.keys()).toEqual([])
  })

  it("a card whose answer never came is no conversation: a reload starts clean", () => {
    // a card's button was clicked and the page reloaded before the answer: nothing was said, so
    // nothing is kept, and what is typed next names no card
    const storage = fakeStorage()
    writeConversation(storage, 1, talking)
    writeConversation(storage, 1, { page: "/dreams", messages: [], pending: true })
    expect(storage.keys()).toEqual([])
    expect(readConversation(storage, 1)).toEqual(NO_CONVERSATION)
    // and one that got into the storage anyway is read as none
    storage.setItem(chatKey(1), JSON.stringify({ v: 3, page: "/dreams", messages: [] }))
    expect(readConversation(storage, 1)).toEqual(NO_CONVERSATION)
  })

  it("a question whose answer never came is not restored: its request died with the page", () => {
    // The tab was discarded, or crashed, with an answer on its way: nothing took the question
    // back (no pagehide), and nobody will answer it now. What was said before it stays.
    const storage = fakeStorage()
    writeConversation(storage, 1, {
      ...talking,
      messages: [...talking.messages, { from: "you", text: "and then?" }],
      pending: true,
    })
    expect(readConversation(storage, 1)).toEqual({ ...talking, pending: false })
    // a first question without its answer is no conversation at all
    writeConversation(storage, 1, {
      page: "/faq",
      messages: [{ from: "you", text: "hello?" }],
      pending: true,
    })
    expect(readConversation(storage, 1)).toEqual(NO_CONVERSATION)
  })

  it("a very long conversation keeps its newest messages", () => {
    const storage = fakeStorage()
    const messages = Array.from({ length: MAX_STORED_MESSAGES + 30 }, (_, n) =>
      n % 2 === 0
        ? { from: "you" as const, text: `m${n}` }
        : { from: "sheep" as const, text: `m${n}`, links: [], note: null }
    )
    writeConversation(storage, 1, { page: "/faq", messages, pending: false })
    const back = readConversation(storage, 1).messages
    expect(back).toHaveLength(MAX_STORED_MESSAGES)
    expect(back[0]).toEqual({ from: "you", text: "m30" })
    expect(back[back.length - 1]).toMatchObject({
      from: "sheep",
      text: `m${MAX_STORED_MESSAGES + 29}`,
    })
  })

  it("forgetDeviceData forgets it", () => {
    const sessionStorage = fakeStorage()
    const localStorage = fakeStorage()
    vi.stubGlobal("window", { sessionStorage, localStorage })
    writeConversation(sessionStorage, 1, talking)
    writeConversation(sessionStorage, 2, talking)
    forgetDeviceData(1)
    expect(readConversation(sessionStorage, 1)).toEqual(NO_CONVERSATION)
    // someone else's is not this logout's to forget
    expect(readConversation(sessionStorage, 2).messages).toEqual(talking.messages)
  })
})

// a storage whose keys can be listed, as the browser's is
function listableStorage(entries: Record<string, string>) {
  const map = new Map(Object.entries(entries))
  return {
    get length() {
      return map.size
    },
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => {
      map.delete(key)
    },
    keys: () => [...map.keys()],
  }
}

describe("a stored conversation and the way its page was loaded", () => {
  it("is taken up again by a reload of its page, and by nothing else", () => {
    expect(takenUpAgain("reload")).toBe(true)
    // Back or Forward from another page or another site, a link from elsewhere, a duplicated
    // tab: that is arriving, and the chat ended when its page was left
    for (const arrival of ["back_forward", "navigate", "prerender", "something new"])
      expect(takenUpAgain(arrival), arrival).toBe(false)
  })
  // forgetting is the safe side: every text says the chat ends when its page is left
  it("a browser that does not say how it loaded the page starts over", () => {
    expect(takenUpAgain(undefined)).toBe(false)
  })
  it("the way a page was loaded is the navigation's type", () => {
    for (const type of ["reload", "navigate", "back_forward"])
      expect(arrivedBy({ getEntriesByType: () => [{ type }] })).toBe(type)
  })
  it("a browser without that entry is asked the older way: 1 is a reload, 2 is Back or Forward", () => {
    const older = (type: number) => ({ getEntriesByType: () => [], navigation: { type } })
    expect(arrivedBy(older(1))).toBe("reload")
    expect(arrivedBy(older(2))).toBe("back_forward")
    expect(arrivedBy(older(0))).toBe("navigate")
    expect(arrivedBy(older(255))).toBeUndefined()
    // and one that has no list of entries at all
    expect(arrivedBy({ navigation: { type: 1 } })).toBe("reload")
  })
  it("a browser that says nothing, or throws, says nothing", () => {
    expect(arrivedBy({})).toBeUndefined()
    expect(arrivedBy({ getEntriesByType: () => [] })).toBeUndefined()
    expect(
      arrivedBy({
        getEntriesByType: () => {
          throw new Error("no")
        },
      })
    ).toBeUndefined()
  })
})

describe("the answer that is still wanted", () => {
  it("is the newest question's only, and nobody's once answers are dropped", () => {
    const first = newQuestion()
    expect(stillWanted(first)).toBe(true)
    const second = newQuestion()
    expect(stillWanted(first)).toBe(false)
    expect(stillWanted(second)).toBe(true)
    // ✕, another page, the opt-in switched off
    dropAnswers()
    expect(stillWanted(second)).toBe(false)
    expect(stillWanted(newQuestion())).toBe(true)
  })

  it("is nobody's once the tab forgets its conversation: a logout, the account deleted", () => {
    vi.stubGlobal("window", { sessionStorage: fakeStorage(), localStorage: fakeStorage() })
    const asked = newQuestion()
    forgetConversation(1)
    expect(stillWanted(asked)).toBe(false)
    const again = newQuestion()
    forgetDeviceData(1)
    expect(stillWanted(again)).toBe(false)
  })
})

describe("other users' conversations found in the tab", () => {
  const entries = {
    [chatKey(1)]: "one",
    [chatKey(2)]: "two",
    [chatKey(12)]: "twelve",
    "ds.chatty": "not a conversation",
    "stats.range": "month",
  }

  it("are dropped: the tab is whoever is logged in's", () => {
    const storage = listableStorage(entries)
    forgetOtherConversations(storage, 1)
    expect(storage.keys()).toEqual([chatKey(1), "ds.chatty", "stats.range"])
  })

  it("logged out, every conversation goes", () => {
    const storage = listableStorage(entries)
    forgetOtherConversations(storage, null)
    expect(storage.keys()).toEqual(["ds.chatty", "stats.range"])
  })

  it("a storage that refuses is left alone, without a throw", () => {
    const refusing = {
      get length(): number {
        throw new Error("blocked")
      },
      key: () => null,
      removeItem: () => undefined,
    }
    expect(() => forgetOtherConversations(refusing, 1)).not.toThrow()
  })
})
