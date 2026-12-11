import { describe, expect, it, vi, type Mock } from "vitest"
import superjson from "superjson"
import { NotFoundError } from "./errors"

// mock the registry with controlled resolvers BEFORE importing the handler
vi.mock("./rpc-registry", () => ({
  rpcRegistry: {
    echoDate: async (input: { when: Date }) => ({
      got: input.when,
      isDate: input.when instanceof Date,
    }),
    boom: async () => {
      throw new NotFoundError()
    },
    echo: vi.fn(async (input: unknown) => ({ got: input })),
  },
}))
// session: authenticated, CSRF satisfied — session internals are Task 6's tests
vi.mock("src/auth/session", () => ({
  getSession: vi.fn(async () => ({ userId: 7, $authorize: () => undefined })),
}))

import { handleRpc, MAX_VALUES } from "./rpc-server"
import { rpcRegistry } from "./rpc-registry"

function fakeRes() {
  const res: any = {
    statusCode: 200,
    body: undefined,
    status(code: number) {
      res.statusCode = code
      return res
    },
    send(payload: any) {
      res.body = payload
      return res
    },
    json(payload: any) {
      res.body = JSON.stringify(payload)
      return res
    },
    end() {
      return res
    },
    setHeader() {},
    getHeader() {},
  }
  return res
}

describe("handleRpc", () => {
  it("dispatches with superjson-revived Dates and superjson-encodes the result", async () => {
    const when = new Date("2026-08-02T00:00:00.000Z")
    const req: any = {
      method: "POST",
      query: { endpoint: "echoDate" },
      body: JSON.parse(superjson.stringify({ when })),
      cookies: {},
      headers: {},
    }
    const res = fakeRes()
    await handleRpc(req, res)
    expect(res.statusCode).toBe(200)
    const parsed = superjson.parse(res.body) as any
    expect(parsed.result.isDate).toBe(true)
    expect(parsed.result.got.getTime()).toBe(when.getTime())
  })

  it("maps thrown errors to their statusCode with a serialized payload", async () => {
    const req: any = {
      method: "POST",
      query: { endpoint: "boom" },
      body: JSON.parse(superjson.stringify(null)),
      cookies: {},
      headers: {},
    }
    const res = fakeRes()
    await handleRpc(req, res)
    expect(res.statusCode).toBe(404)
    const parsed = superjson.parse(res.body) as any
    expect(parsed.error.name).toBe("NotFoundError")
  })

  // the body as the rpc-client sends it: superjson, so a Set, a Map or an infinite number arrive as such
  const asSent = (endpoint: string, input: unknown): any => ({
    method: "POST",
    query: { endpoint },
    body: JSON.parse(superjson.stringify(input)),
    cookies: {},
    headers: {},
  })

  // No id, count, page or mood of this app is past Number.MAX_SAFE_INTEGER, the largest whole
  // number JavaScript counts exactly: a request that carries one is refused before any endpoint
  // runs, wherever the number is in it.
  it("refuses a number past the safe integers anywhere in a request, before any endpoint runs", async () => {
    const echo = rpcRegistry.echo as Mock
    for (const input of [
      { id: 1e21 },
      { id: -1e21 },
      { skip: 2 ** 53 },
      { where: { AND: [{ id: { in: [7, 1e300] } }] } },
      [[{ deep: [Infinity] }]],
      { ids: new Set([3, -Infinity]) },
      { byName: new Map([["a", 1e21]]) },
    ]) {
      echo.mockClear()
      const res = fakeRes()
      await handleRpc(asSent("echo", input), res)
      expect(res.statusCode).toBe(400)
      const { error } = superjson.parse(res.body) as any
      expect(error.name).toBe("NumberOutOfRangeError")
      // the handler logs every thrown error: it says nothing of what was sent
      expect(error.message).not.toMatch(/\d/)
      expect(echo).not.toHaveBeenCalled()
    }
  })

  // a body made by hand: superjson's `referentialEqualities` let one object stand in several places
  // of a request, and even inside itself
  const asBody = (endpoint: string, body: unknown): any => ({
    method: "POST",
    query: { endpoint },
    body,
    cookies: {},
    headers: {},
  })
  // `levels` objects, each one standing twice in the one before it
  const repeated = (levels: number) => ({
    json: Array.from({ length: levels + 1 }, () => ({ l: null, r: null })),
    meta: {
      referentialEqualities: Object.fromEntries(
        Array.from({ length: levels }, (_, i) => [String(i + 1), [`${i}.l`, `${i}.r`]])
      ),
    },
  })

  // No request of this app holds more than a few thousand values: one that holds more than
  // MAX_VALUES, each counted as often as it is reached, is refused before any endpoint runs.
  it("refuses a request that holds more values than any request of the app, counted as often as each is reached", async () => {
    const echo = rpcRegistry.echo as Mock
    for (const body of [
      JSON.parse(superjson.stringify(Array.from({ length: MAX_VALUES + 1 }, () => 0))),
      repeated(20),
      { json: { a: { b: null } }, meta: { referentialEqualities: { a: ["a.b"] } } },
      repeated(60),
    ]) {
      echo.mockClear()
      const res = fakeRes()
      await handleRpc(asBody("echo", body), res)
      expect(res.statusCode).toBe(413)
      const { error } = superjson.parse(res.body) as any
      expect(error.name).toBe("RequestTooLargeError")
      expect(echo).not.toHaveBeenCalled()
    }
  })

  it("lets every number an endpoint can use through", async () => {
    const echo = rpcRegistry.echo as Mock
    echo.mockClear()
    const input = {
      id: Number.MAX_SAFE_INTEGER,
      below: -Number.MAX_SAFE_INTEGER,
      mood: 3,
      share: 0.25,
      when: new Date("2026-12-11T00:00:00.000Z"),
      words: "1e300",
    }
    // as large as a request of the app gets, and then some; one object in two places is fine
    const shared = { mood: 3 }
    const res = fakeRes()
    const large = Array.from({ length: 50_000 }, (_, i) => i)
    await handleRpc(asSent("echo", { ...input, large, twice: [shared, shared] }), res)
    expect(res.statusCode).toBe(200)
    const { got } = (superjson.parse(res.body) as any).result
    expect(got).toEqual({ ...input, large, twice: [shared, shared] })
    expect(got.twice[0]).toBe(got.twice[1])
    expect(echo).toHaveBeenCalledTimes(1)
  })

  it("404s unknown endpoints and 405s non-POST", async () => {
    const res1 = fakeRes()
    await handleRpc(
      { method: "POST", query: { endpoint: "nope" }, body: null, cookies: {}, headers: {} } as any,
      res1
    )
    expect(res1.statusCode).toBe(404)
    const res2 = fakeRes()
    await handleRpc(
      { method: "GET", query: { endpoint: "echoDate" }, cookies: {}, headers: {} } as any,
      res2
    )
    expect(res2.statusCode).toBe(405)
  })
})
