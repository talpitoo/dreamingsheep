import { describe, expect, it } from "vitest"
import { buildDreamSearchWhere } from "src/dreams/utils/buildDreamSearchWhere"
import {
  ClientFilterError,
  clientOrderBy,
  dreamWhere,
  sleepingTimeWhere,
  symbolWhere,
} from "./clientFilter"

const ME = 7
const refused = (run: () => unknown) => expect(run).toThrow(ClientFilterError)

describe("a client-supplied where", () => {
  it("keeps filters on the model's own columns exactly as sent, dates included", () => {
    const from = new Date("2026-01-01T00:00:00.000Z")
    const to = new Date("2026-02-01T00:00:00.000Z")
    const where = {
      dreamAt: { gte: from, lt: to },
      title: { contains: "owl", mode: "insensitive" },
      mood: { in: [1, 2] },
      favorite: true,
      type: "LUCID",
    }
    expect(dreamWhere(where)).toEqual(where)
    expect((dreamWhere(where) as any).dreamAt.gte).toBe(from)
    expect(sleepingTimeWhere({ sleepingAt: from })).toEqual({ sleepingAt: from })
    expect(symbolWhere({ id: { in: [1, 2] }, builtIn: true }, ME)).toEqual({
      id: { in: [1, 2] },
      builtIn: true,
    })
  })

  it("walks AND, OR and NOT, as a list or as one object", () => {
    const where = {
      AND: [{ OR: [{ title: { contains: "a" } }, { description: { contains: "a" } }] }],
      NOT: { favorite: true },
    }
    expect(dreamWhere(where)).toEqual(where)
  })

  it("nothing sent means no filter", () => {
    expect(dreamWhere(undefined)).toEqual({})
    expect(dreamWhere(null)).toEqual({})
    expect(symbolWhere(undefined, ME)).toEqual({})
  })

  it("an undefined part is no filter at all, as it is for Prisma", () => {
    expect(dreamWhere({ AND: undefined, symbols: undefined, title: undefined, mood: 3 })).toEqual({
      mood: 3,
    })
    expect(symbolWhere({ relatedTo: undefined, authorId: undefined }, ME)).toEqual({})
  })

  it("accepts what the search page and the advanced stats send", () => {
    const where = buildDreamSearchWhere({
      q: "owl",
      favorite: "TRUE",
      mood: [1, 2],
      symbolIds: [3, 4],
    })
    expect(dreamWhere(where)).toEqual(where)
    expect(dreamWhere({ AND: [where, { dreamAt: { gte: new Date(0) } }] })).toBeTruthy()
  })

  it("a dream's symbols can be filtered by the symbols' own columns", () => {
    const where = { symbols: { some: { id: { in: [3, 4] } } } }
    expect(dreamWhere(where)).toEqual(where)
    expect(dreamWhere({ symbols: { none: { builtIn: false } } })).toEqual({
      symbols: { none: { builtIn: false } },
    })
  })

  it("refuses to walk on from a dream's symbols to other rows", () => {
    // each of these asks a yes/no question about rows that are not the caller's
    refused(() => dreamWhere({ symbols: { some: { dreams: { some: { userId: 2 } } } } }))
    refused(() => dreamWhere({ symbols: { some: { relatedTo: { some: { email: "a@b.c" } } } } }))
    refused(() => dreamWhere({ symbols: { some: { author: { email: { startsWith: "a" } } } } }))
    refused(() => dreamWhere({ symbols: { some: { OR: [{ dreams: { some: {} } }] } } }))
    refused(() => dreamWhere({ symbols: { is: { id: 1 } } }))
    refused(() => dreamWhere({ symbols: [] }))
  })

  it("refuses the relation to the user row on a dream and on a sleeping time", () => {
    refused(() => dreamWhere({ user: { hashedPassword: { startsWith: "x" } } }))
    refused(() => dreamWhere({ OR: [{ user: { relatedSymbols: { some: {} } } }] }))
    refused(() => sleepingTimeWhere({ user: { email: { contains: "@" } } }))
  })

  it("a symbol's relatedTo always means the logged-in user, whatever was sent", () => {
    const mine = { relatedTo: { some: { id: ME } } }
    expect(symbolWhere({ relatedTo: { some: { id: ME } } }, ME)).toEqual(mine)
    expect(symbolWhere({ relatedTo: { some: { id: 99 } } }, ME)).toEqual(mine)
    expect(symbolWhere({ relatedTo: { some: { email: { startsWith: "a" } } } }, ME)).toEqual(mine)
    expect(symbolWhere({ relatedTo: { some: {} } }, ME)).toEqual(mine)
    expect(symbolWhere({ relatedTo: { none: {} } }, ME)).toEqual({
      relatedTo: { none: { id: ME } },
    })
    // the symbol pickers' own filter
    expect(
      symbolWhere({ OR: [{ relatedTo: { some: { id: ME } } }, { authorId: ME }] }, ME)
    ).toEqual({ OR: [mine, { authorId: ME }] })
    refused(() => symbolWhere({ relatedTo: { every: { id: ME } } }, ME))
    refused(() => symbolWhere({ relatedTo: { some: { id: ME }, none: { id: ME } } }, ME))
  })

  it("refuses a symbol's dreams and its author, wherever they hide", () => {
    refused(() => symbolWhere({ dreams: { some: { userId: 2 } } }, ME))
    refused(() => symbolWhere({ author: { email: { startsWith: "a" } } }, ME))
    refused(() => symbolWhere({ OR: [{ id: 1 }, { NOT: { dreams: { none: {} } } }] }, ME))
    refused(() => symbolWhere({ AND: { dreams: { some: {} } } }, ME))
  })

  it("refuses what is not a column, and what is not an object", () => {
    refused(() => dreamWhere({ nonsense: 1 }))
    refused(() => dreamWhere(JSON.parse('{"__proto__": {"user": {}}}')))
    refused(() => dreamWhere("userId = 2"))
    refused(() => dreamWhere([{ title: "a" }]))
    refused(() => dreamWhere({ AND: "title" }))
  })

  it("the refusal is a 400 and repeats nothing the client sent", () => {
    const secret = "text-from-the-request"
    try {
      dreamWhere({ [secret]: { contains: secret } })
      throw new Error("was not refused")
    } catch (error: any) {
      expect(error).toBeInstanceOf(ClientFilterError)
      expect(error.name).toBe("ClientFilterError")
      expect(error.statusCode).toBe(400)
      expect(error.message).not.toContain(secret)
    }
  })
})

describe("a client-supplied orderBy", () => {
  it("orders by the model's own columns, one or several", () => {
    expect(clientOrderBy("Dream", { dreamAt: "asc" })).toEqual({ dreamAt: "asc" })
    expect(clientOrderBy("Dream", [{ dreamAt: "desc" }, { id: "asc" }])).toEqual([
      { dreamAt: "desc" },
      { id: "asc" },
    ])
    expect(clientOrderBy("Symbol", { name: "asc" })).toEqual({ name: "asc" })
    expect(clientOrderBy("SleepingTime", { sleepingAt: "asc" })).toEqual({ sleepingAt: "asc" })
    expect(clientOrderBy("Dream", undefined)).toBeUndefined()
  })

  it("refuses to order by a relation or by anything else", () => {
    refused(() => clientOrderBy("Dream", { user: { email: "asc" } }))
    refused(() => clientOrderBy("Dream", { symbols: { _count: "desc" } }))
    refused(() => clientOrderBy("Symbol", { author: { email: "asc" } }))
    refused(() => clientOrderBy("Dream", { nonsense: "asc" }))
    refused(() => clientOrderBy("Dream", { dreamAt: "sideways" }))
    refused(() => clientOrderBy("Dream", "dreamAt"))
  })
})
