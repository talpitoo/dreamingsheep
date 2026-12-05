import { expect, it, vi } from "vitest"
import { PLACEHOLDER_READING } from "./copy"
import { askElectricSheep, cannedAnswer } from "./provider"

const fakeFetch = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue({ ok: status === 200, status, json: async () => body })
const PROMPT = { system: "SYS", user: "SECRET-DREAM-TEXT" }
const KEY = { ANTHROPIC_API_KEY: "k", NODE_ENV: "production" }

it("placeholder mode: ELECTRIC_SHEEP_STUB=1 answers without calling, even with a key", async () => {
  const fetch = fakeFetch(200, {})
  expect(
    await askElectricSheep(PROMPT, { fetch, env: { ...KEY, ELECTRIC_SHEEP_STUB: "1" } })
  ).toEqual({ ok: true, text: PLACEHOLDER_READING, model: "placeholder" })
  expect(fetch).not.toHaveBeenCalled()
})
it("no key: placeholder in development, unavailable in production", async () => {
  expect(
    await askElectricSheep(PROMPT, { fetch: fakeFetch(200, {}), env: { NODE_ENV: "development" } })
  ).toEqual(cannedAnswer())
  expect(
    await askElectricSheep(PROMPT, { fetch: fakeFetch(200, {}), env: { NODE_ENV: "production" } })
  ).toEqual({ ok: false, reason: "unavailable" })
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
    "x-api-key": "k",
    "anthropic-version": "2026-10-21",
    "content-type": "application/json",
  })
  expect(init.signal).toBeInstanceOf(AbortSignal)
  expect(JSON.parse(init.body)).toEqual({
    model: "claude-haiku-5-5",
    max_tokens: 2000,
    system: "SYS",
    messages: [{ role: "user", content: "SECRET-DREAM-TEXT" }],
    output_config: { effort: "low" },
  })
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
  ["a refusal", 200, { stop_reason: "refusal", content: [] }, "declined"],
  [
    "a cut-off answer",
    200,
    { stop_reason: "max_tokens", content: [{ type: "text", text: "half a" }] },
    "unavailable",
  ],
  [
    "an answer with no text",
    200,
    { stop_reason: "end_turn", content: [{ type: "thinking", thinking: "hm" }] },
    "unavailable",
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
  ],
  ["a bad key", 401, { type: "error", error: { type: "authentication_error" } }, "unavailable"],
  ["no credit", 402, { type: "error", error: { type: "billing_error" } }, "unavailable"],
  ["a rate limit", 429, { type: "error", error: { type: "rate_limit_error" } }, "unavailable"],
  ["an overload", 529, { type: "error", error: { type: "overloaded_error" } }, "unavailable"],
])("%s is %s", async (_name, status, body, reason) => {
  expect(await askElectricSheep(PROMPT, { fetch: fakeFetch(status, body), env: KEY })).toEqual({
    ok: false,
    reason,
  })
})
it("a network error, a timeout or a non-JSON body is unavailable, never a throw", async () => {
  for (const fetch of [
    vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    vi.fn().mockRejectedValue(Object.assign(new Error("timed out"), { name: "TimeoutError" })),
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("<html>")
      },
    }),
  ])
    expect(await askElectricSheep(PROMPT, { fetch: fetch as any, env: KEY })).toEqual({
      ok: false,
      reason: "unavailable",
    })
})
it("never logs the prompt, the key or the answer", async () => {
  const spies = (["log", "info", "warn", "error"] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {})
  )
  await askElectricSheep(PROMPT, {
    fetch: fakeFetch(429, {
      type: "error",
      error: { type: "rate_limit_error", message: "SECRET-DREAM-TEXT" },
    }),
    env: KEY,
  })
  await askElectricSheep(PROMPT, {
    fetch: fakeFetch(200, {
      stop_reason: "end_turn",
      content: [{ type: "text", text: "SECRET-ANSWER" }],
    }),
    env: KEY,
  })
  const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls))
  for (const secret of ["SECRET-DREAM-TEXT", "SECRET-ANSWER", "SYS", '"k"'])
    expect(logged).not.toContain(secret)
  spies.forEach((spy) => spy.mockRestore())
})
