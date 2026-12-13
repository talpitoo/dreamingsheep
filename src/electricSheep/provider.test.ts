import { afterEach, beforeEach, expect, it, vi, type MockInstance } from "vitest"
import { PLACEHOLDER_READING } from "./copy"
import { askElectricSheep, cannedAnswer } from "./provider"

// a fake Response: no headers unless asked for, like most of the fakes below
const fakeFetch = (status: number, body: unknown, headers?: Record<string, string>) =>
  vi.fn().mockResolvedValue({
    ok: status === 200,
    status,
    json: async () => body,
    ...(headers ? { headers: new Headers(headers) } : {}),
  })
const notJson = (status: number) =>
  vi.fn().mockResolvedValue({
    ok: status === 200,
    status,
    json: async () => {
      throw new SyntaxError("Unexpected token < in <html>SECRET-DREAM-TEXT")
    },
  })
const PROMPT = { system: "SECRET-SYSTEM-TEXT", user: "SECRET-DREAM-TEXT" }
const KEY = { ANTHROPIC_API_KEY: "SECRET-KEY", NODE_ENV: "production" }
const LINE = "[electric-sheep] provider failure"

const METHODS = ["log", "info", "warn", "error"] as const
let spies: MockInstance[]
beforeEach(() => {
  spies = METHODS.map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
})
afterEach(() => {
  vi.restoreAllMocks()
})
// every console call of any kind, as [method, ...args]
const consoleCalls = () =>
  spies.flatMap((spy, i) => spy.mock.calls.map((args) => [METHODS[i], ...args]))

it("placeholder mode: ELECTRIC_SHEEP_STUB=1 answers without calling, even with a key", async () => {
  const fetch = fakeFetch(200, {})
  expect(
    await askElectricSheep(PROMPT, { fetch, env: { ...KEY, ELECTRIC_SHEEP_STUB: "1" } })
  ).toEqual({ ok: true, text: PLACEHOLDER_READING, model: "placeholder" })
  expect(fetch).not.toHaveBeenCalled()
})
it("no key in production: unavailable, nothing sent, one line in the log", async () => {
  const fetch = fakeFetch(200, {})
  expect(await askElectricSheep(PROMPT, { fetch, env: { NODE_ENV: "production" } })).toEqual({
    ok: false,
    reason: "unavailable",
  })
  expect(fetch).not.toHaveBeenCalled()
  expect(consoleCalls()).toEqual([["warn", `${LINE} error=no_api_key`]])
})
it("no key in development: the placeholder, and nothing logged", async () => {
  const fetch = fakeFetch(200, {})
  expect(await askElectricSheep(PROMPT, { fetch, env: { NODE_ENV: "development" } })).toEqual(
    cannedAnswer()
  )
  expect(fetch).not.toHaveBeenCalled()
  expect(consoleCalls()).toEqual([])
})
it("ELECTRIC_SHEEP_STUB=1 without a key in production: the placeholder, and nothing logged", async () => {
  const fetch = fakeFetch(200, {})
  expect(
    await askElectricSheep(PROMPT, {
      fetch,
      env: { NODE_ENV: "production", ELECTRIC_SHEEP_STUB: "1" },
    })
  ).toEqual(cannedAnswer())
  expect(fetch).not.toHaveBeenCalled()
  expect(consoleCalls()).toEqual([])
})
it("sends exactly the request the constraints describe", async () => {
  const fetch = fakeFetch(200, {
    stop_reason: "end_turn",
    content: [{ type: "text", text: "baa" }],
  })
  await askElectricSheep(PROMPT, { fetch, env: KEY })
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe("https://api.anthropic.com/v1/messages")
  expect(init.method).toBe("POST")
  expect(init.headers).toMatchObject({
    "x-api-key": "SECRET-KEY",
    "anthropic-version": "2026-10-21",
    "content-type": "application/json",
  })
  expect(init.signal).toBeInstanceOf(AbortSignal)
  expect(JSON.parse(init.body)).toEqual({
    model: "claude-haiku-5-5",
    max_tokens: 4000,
    system: "SECRET-SYSTEM-TEXT",
    messages: [{ role: "user", content: "SECRET-DREAM-TEXT" }],
    output_config: { effort: "medium" },
  })
})
it("an effort and a schema of the caller's go into output_config, and nothing else changes", async () => {
  const fetch = fakeFetch(200, {
    stop_reason: "end_turn",
    content: [{ type: "text", text: '{"text":"baa","links":[]}' }],
  })
  const schema = {
    type: "object",
    properties: { text: { type: "string" } },
    required: ["text"],
    additionalProperties: false,
  }
  const answer = await askElectricSheep(PROMPT, { fetch, env: KEY }, { effort: "low", schema })
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    model: "claude-haiku-5-5",
    max_tokens: 4000,
    system: "SECRET-SYSTEM-TEXT",
    messages: [{ role: "user", content: "SECRET-DREAM-TEXT" }],
    output_config: { effort: "low", format: { type: "json_schema", schema } },
  })
  // the structured answer comes back as the text it is: the caller parses it
  expect(answer).toEqual({ ok: true, text: '{"text":"baa","links":[]}', model: "claude-haiku-5-5" })
})
it("an effort alone changes the effort alone", async () => {
  const fetch = fakeFetch(200, {
    stop_reason: "end_turn",
    content: [{ type: "text", text: "baa" }],
  })
  await askElectricSheep(PROMPT, { fetch, env: KEY }, { effort: "low" })
  expect(JSON.parse(fetch.mock.calls[0][1].body).output_config).toEqual({ effort: "low" })
})
// round 3 of the persona run (Z1.6, "Compare August with November."): a closer look's notes,
// dream by dream, ran the thinking past 4000 tokens in 18 to 20 s, one try in two
it("a long ask has room to think it through: more tokens and more time", async () => {
  const timeout = vi.spyOn(AbortSignal, "timeout")
  const fetch = fakeFetch(200, {
    stop_reason: "end_turn",
    content: [{ type: "text", text: "baa" }],
  })
  await askElectricSheep(PROMPT, { fetch, env: KEY }, { effort: "medium", long: true })
  expect(JSON.parse(fetch.mock.calls[0][1].body).max_tokens).toBe(8000)
  expect(timeout).toHaveBeenLastCalledWith(45_000)
  await askElectricSheep(PROMPT, { fetch, env: KEY }, { effort: "medium" })
  expect(JSON.parse(fetch.mock.calls[1][1].body).max_tokens).toBe(4000)
  expect(timeout).toHaveBeenLastCalledWith(30_000)
  timeout.mockRestore()
})
it("ELECTRIC_SHEEP_MODEL replaces the model and is what gets recorded", async () => {
  const fetch = fakeFetch(200, {
    stop_reason: "end_turn",
    content: [{ type: "text", text: "baa" }],
  })
  const answer = await askElectricSheep(PROMPT, {
    fetch,
    env: { ...KEY, ELECTRIC_SHEEP_MODEL: "claude-sonnet-5-5" },
  })
  expect(JSON.parse(fetch.mock.calls[0][1].body).model).toBe("claude-sonnet-5-5")
  expect(answer).toEqual({ ok: true, text: "baa", model: "claude-sonnet-5-5" })
})
it("joins the text blocks, skips thinking blocks, trims", async () => {
  const body = {
    stop_reason: "end_turn",
    content: [
      { type: "thinking", thinking: "hm" },
      { type: "text", text: " one\n\n" },
      { type: "text", text: "two " },
    ],
  }
  expect(await askElectricSheep(PROMPT, { fetch: fakeFetch(200, body), env: KEY })).toEqual({
    ok: true,
    text: "one\n\ntwo",
    model: "claude-haiku-5-5",
  })
})
it.each([
  [
    "a refusal",
    200,
    { stop_reason: "refusal", content: [] },
    "declined",
    "status=200 stop_reason=refusal",
  ],
  [
    "a cut-off answer",
    200,
    { stop_reason: "max_tokens", content: [{ type: "text", text: "half a" }] },
    "unavailable",
    "status=200 stop_reason=max_tokens",
  ],
  [
    "an answer with no text",
    200,
    { stop_reason: "end_turn", content: [{ type: "thinking", thinking: "hm" }] },
    "unavailable",
    "status=200 stop_reason=end_turn",
  ],
  [
    "an answer with no content",
    200,
    { stop_reason: "end_turn" },
    "unavailable",
    "status=200 stop_reason=end_turn",
  ],
  [
    "an answer without a stop reason",
    200,
    { content: [{ type: "text", text: "baa" }] },
    "unavailable",
    "status=200 stop_reason=?",
  ],
  [
    "a spend limit",
    400,
    {
      type: "error",
      error: {
        type: "invalid_request_error",
        message: "You have reached your specified API usage limits",
      },
    },
    "unavailable",
    "status=400 type=invalid_request_error",
  ],
  [
    "a bad key",
    401,
    { type: "error", error: { type: "authentication_error" } },
    "unavailable",
    "status=401 type=authentication_error",
  ],
  [
    "no credit",
    402,
    { type: "error", error: { type: "billing_error" } },
    "unavailable",
    "status=402 type=billing_error",
  ],
  [
    "a model the organisation cannot use",
    404,
    { type: "error", error: { type: "not_found_error" } },
    "unavailable",
    "status=404 type=not_found_error",
  ],
  [
    "a rate limit",
    429,
    { type: "error", error: { type: "rate_limit_error" } },
    "unavailable",
    "status=429 type=rate_limit_error",
  ],
  [
    "an overload",
    529,
    { type: "error", error: { type: "overloaded_error" } },
    "unavailable",
    "status=529 type=overloaded_error",
  ],
  ["an error body without a type", 503, { type: "error" }, "unavailable", "status=503"],
])("%s (%i) is %s and leaves one line in the log", async (_name, status, body, reason, fields) => {
  expect(await askElectricSheep(PROMPT, { fetch: fakeFetch(status, body), env: KEY })).toEqual({
    ok: false,
    reason,
  })
  expect(consoleCalls()).toEqual([["warn", `${LINE} ${fields}`]])
})
it("a failure logs status, error type and request id, and never the body's message", async () => {
  const fetch = fakeFetch(
    401,
    { type: "error", error: { type: "authentication_error", message: PROMPT.user } },
    { "request-id": "req_011CVpGJ6nWLqk2q" }
  )
  expect(await askElectricSheep(PROMPT, { fetch, env: KEY })).toEqual({
    ok: false,
    reason: "unavailable",
  })
  expect(consoleCalls()).toEqual([
    ["warn", `${LINE} status=401 type=authentication_error request=req_011CVpGJ6nWLqk2q`],
  ])
})
it("a 200 that is no answer logs its stop reason and request id", async () => {
  const fetch = fakeFetch(
    200,
    { stop_reason: "max_tokens", content: [{ type: "text", text: "SECRET-ANSWER" }] },
    { "request-id": "req_42" }
  )
  expect(await askElectricSheep(PROMPT, { fetch, env: KEY })).toEqual({
    ok: false,
    reason: "unavailable",
  })
  expect(consoleCalls()).toEqual([
    ["warn", `${LINE} status=200 stop_reason=max_tokens request=req_42`],
  ])
})
it("a 500 whose body is not JSON still logs its status", async () => {
  expect(await askElectricSheep(PROMPT, { fetch: notJson(500), env: KEY })).toEqual({
    ok: false,
    reason: "unavailable",
  })
  expect(consoleCalls()).toEqual([["warn", `${LINE} status=500`]])
})
it("a network error, a timeout or a non-JSON 200 is unavailable, never a throw, and logs its name", async () => {
  for (const [fetch, name] of [
    [vi.fn().mockRejectedValue(new TypeError("fetch failed")), "TypeError"],
    [
      vi.fn().mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError")),
      "TimeoutError",
    ],
    [notJson(200), "SyntaxError"],
  ] as const) {
    spies.forEach((spy) => spy.mockClear())
    expect(await askElectricSheep(PROMPT, { fetch: fetch as any, env: KEY })).toEqual({
      ok: false,
      reason: "unavailable",
    })
    expect(consoleCalls()).toEqual([["warn", `${LINE} error=${name}`]])
  }
})
it.each([
  ["an error type", 400, { type: "error", error: { type: "a sentence, with spaces" } }, "type=?"],
  ["a stop reason", 200, { stop_reason: "stop reason: <b>?</b>", content: [] }, "stop_reason=?"],
  ["a too long error type", 400, { error: { type: "x".repeat(65) } }, "type=?"],
])("%s that is not a plain word is logged as ?", async (_name, status, body, field) => {
  await askElectricSheep(PROMPT, { fetch: fakeFetch(status, body), env: KEY })
  expect(consoleCalls()).toEqual([["warn", `${LINE} status=${status} ${field}`]])
})
it("a request id that is not a plain word is logged as ?", async () => {
  const fetch = fakeFetch(529, { error: { type: "overloaded_error" } }, { "request-id": "a b" })
  await askElectricSheep(PROMPT, { fetch, env: KEY })
  expect(consoleCalls()).toEqual([["warn", `${LINE} status=529 type=overloaded_error request=?`]])
})
it("no failure ever logs the prompt, the key, the body's message or the answer", async () => {
  const message = {
    type: "error",
    error: { type: "invalid_request_error", message: "SECRET-BODY" },
  }
  for (const fetch of [
    fakeFetch(400, message, { "request-id": "req_1" }),
    fakeFetch(401, {
      type: "error",
      error: { type: "authentication_error", message: PROMPT.user },
    }),
    fakeFetch(429, { type: "error", error: { type: "SECRET-DREAM-TEXT is too long" } }),
    fakeFetch(200, {
      stop_reason: "max_tokens",
      content: [{ type: "text", text: "SECRET-ANSWER" }],
    }),
    fakeFetch(200, { stop_reason: "refusal", content: [{ type: "text", text: "SECRET-ANSWER" }] }),
    fakeFetch(200, { stop_reason: "end_turn", content: [{ type: "text", text: "  " }] }),
    notJson(500),
    notJson(200),
    vi.fn().mockRejectedValue(new TypeError("fetch failed: SECRET-DREAM-TEXT SECRET-KEY")),
    vi.fn().mockRejectedValue(new DOMException("SECRET-SYSTEM-TEXT", "TimeoutError")),
  ])
    await askElectricSheep(PROMPT, { fetch: fetch as any, env: KEY })
  const calls = consoleCalls()
  expect(calls).toHaveLength(10)
  expect(calls.every(([method]) => method === "warn")).toBe(true)
  const logged = JSON.stringify(calls)
  for (const secret of [
    "SECRET-SYSTEM-TEXT",
    "SECRET-DREAM-TEXT",
    "SECRET-KEY",
    "SECRET-BODY",
    "SECRET-ANSWER",
  ])
    expect(logged).not.toContain(secret)
})
it("a success, the placeholder and the stub log nothing at all", async () => {
  const fetch = fakeFetch(
    200,
    { stop_reason: "end_turn", content: [{ type: "text", text: "baa" }] },
    { "request-id": "req_1" }
  )
  expect((await askElectricSheep(PROMPT, { fetch, env: KEY })).ok).toBe(true)
  expect((await askElectricSheep(PROMPT, { fetch, env: { NODE_ENV: "development" } })).ok).toBe(
    true
  )
  expect(
    (await askElectricSheep(PROMPT, { fetch, env: { ...KEY, ELECTRIC_SHEEP_STUB: "1" } })).ok
  ).toBe(true)
  expect(consoleCalls()).toEqual([])
})
