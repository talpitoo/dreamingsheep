import { beforeEach, expect, it, vi } from "vitest"
import { consult, isCanned, type ConsultAnswer } from "./consult"
import { resetLimiter } from "./limiter"
import { cannedAnswer } from "./provider"

beforeEach(resetLimiter)

const PROMPT = { system: "SYS", user: "dream" }
const WHO = { userId: 1, role: "USER" }
const OK = { ok: true, text: "baa", model: "m" } as const

it("passes an answer through and counts it", async () => {
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1" }
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env })).toEqual(OK)
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env })).toEqual({
    ok: false,
    reason: "limit",
  })
})
it("parallel asks: the limit holds, and a failed ask is not counted", async () => {
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "2" }
  const gates: ((a: any) => void)[] = []
  const ask = vi.fn(() => new Promise<any>((resolve) => gates.push(resolve)))
  const three = [
    consult(WHO, PROMPT, { ask, env }),
    consult(WHO, PROMPT, { ask, env }),
    consult(WHO, PROMPT, { ask, env }),
  ]
  await Promise.resolve()
  expect(ask).toHaveBeenCalledTimes(2)
  gates[0]!(OK)
  gates[1]!({ ok: false, reason: "unavailable" })
  expect(await Promise.all(three)).toEqual([
    OK,
    { ok: false, reason: "unavailable" },
    { ok: false, reason: "limit" },
  ])
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env })).toEqual(OK) // the failed one was refunded
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env })).toEqual({
    ok: false,
    reason: "limit",
  })
})
it("an ask that throws is unavailable and refunded", async () => {
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1" }
  expect(
    await consult(WHO, PROMPT, {
      ask: async () => {
        throw new Error("boom")
      },
      env,
    })
  ).toEqual({ ok: false, reason: "unavailable" })
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env })).toEqual(OK)
})
it("failed asks are not counted as readings, but they spend the attempt budget", async () => {
  const limit = 2
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: String(limit) }
  const ask = vi.fn(async () => ({ ok: false, reason: "unavailable" } as const))
  const answers: ConsultAnswer[] = []
  for (let i = 0; i < limit * 3 + 1; i++) answers.push(await consult(WHO, PROMPT, { ask, env }))
  expect(ask).toHaveBeenCalledTimes(limit * 3)
  expect(answers.slice(0, -1).every((a) => !a.ok && a.reason === "unavailable")).toBe(true)
  expect(answers.at(-1)).toEqual({ ok: false, reason: "limit" })
})
it("a DEMO account gets the placeholder in production: nothing asked, nothing counted", async () => {
  const ask = vi.fn(async () => OK)
  const env = { NODE_ENV: "production", ELECTRIC_SHEEP_DAILY_LIMIT: "1" }
  const demo = { userId: 2, role: "DEMO" }
  expect(await consult(demo, PROMPT, { ask, env })).toEqual(cannedAnswer())
  expect(await consult(demo, PROMPT, { ask, env })).toEqual(cannedAnswer())
  expect(ask).not.toHaveBeenCalled()
  expect(isCanned("DEMO", { NODE_ENV: "development" })).toBe(false)
  expect(isCanned("USER", { NODE_ENV: "production" })).toBe(false)
})
