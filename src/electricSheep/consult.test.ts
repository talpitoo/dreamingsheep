import { beforeEach, describe, expect, it, vi } from "vitest"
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

// typed messages (issue #49)
it('budget "message" reserves and refunds on that budget, and leaves the readings alone', async () => {
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1", ELECTRIC_SHEEP_DAILY_MESSAGES: "1" }
  const message = { budget: "message" } as const
  const failing = async () => ({ ok: false, reason: "unavailable" } as const)
  expect(await consult(WHO, PROMPT, { ask: failing, env }, message)).toEqual({
    ok: false,
    reason: "unavailable",
  })
  // the failed message was given back to the messages
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env }, message)).toEqual(OK)
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env }, message)).toEqual({
    ok: false,
    reason: "limit",
  })
  // and a reading is still there, once
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env })).toEqual(OK)
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env })).toEqual({
    ok: false,
    reason: "limit",
  })
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env }, message)).toEqual({
    ok: false,
    reason: "limit",
  })
})
it("a message that throws is given back to the messages", async () => {
  // no readings at all: only the messages' own budget can let these through
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "0", ELECTRIC_SHEEP_DAILY_MESSAGES: "1" }
  const message = { budget: "message" } as const
  const throwing = async () => {
    throw new Error("boom")
  }
  expect(await consult(WHO, PROMPT, { ask: throwing, env }, message)).toEqual({
    ok: false,
    reason: "unavailable",
  })
  expect(await consult(WHO, PROMPT, { ask: async () => OK, env }, message)).toEqual(OK)
})
it("hands the effort and the schema to the provider, and nothing of its own without them", async () => {
  const schema = { type: "object" }
  const ask = vi.fn(async () => OK)
  await consult(WHO, PROMPT, { ask, env: {} }, { budget: "message", effort: "low", schema })
  expect(ask).toHaveBeenLastCalledWith(PROMPT, undefined, { effort: "low", schema })
  await consult(WHO, PROMPT, { ask, env: {} })
  expect(ask).toHaveBeenLastCalledWith(PROMPT, undefined, {})
})

// A typed message reads the journal to build its prompt (sheepSight.ts): that reading waits for
// the reservation, so the day's limit bounds the work and not only the asking.
describe("a prompt that is built on demand", () => {
  it("is built after the reservation and asked with", async () => {
    const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1" }
    const ask = vi.fn(async (_prompt: unknown) => OK)
    const build = vi.fn(async () => PROMPT)
    expect(await consult(WHO, build, { ask, env })).toEqual(OK)
    expect(build).toHaveBeenCalledTimes(1)
    expect(ask.mock.calls[0]![0]).toBe(PROMPT)
  })
  it("is not built at the day's limit", async () => {
    const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1" }
    const build = vi.fn(async () => PROMPT)
    await consult(WHO, build, { ask: async () => OK, env })
    expect(await consult(WHO, build, { ask: async () => OK, env })).toEqual({
      ok: false,
      reason: "limit",
    })
    expect(build).toHaveBeenCalledTimes(1)
  })
  it("is not built for a canned answer", async () => {
    const build = vi.fn(async () => PROMPT)
    const env = { NODE_ENV: "production" }
    expect(await consult({ userId: 2, role: "DEMO" }, build, { env })).toEqual(cannedAnswer())
    expect(build).not.toHaveBeenCalled()
  })
  it("that cannot be built is unavailable, and its reservation is given back", async () => {
    const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1" }
    const ask = vi.fn(async () => OK)
    const broken = async () => {
      throw new Error("boom")
    }
    expect(await consult(WHO, broken, { ask, env })).toEqual({ ok: false, reason: "unavailable" })
    expect(ask).not.toHaveBeenCalled()
    expect(await consult(WHO, PROMPT, { ask, env })).toEqual(OK)
  })
  it("parallel asks cannot slip past the limit while their prompts are built", async () => {
    const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "2" }
    const build = vi.fn(async () => PROMPT)
    const three = await Promise.all([
      consult(WHO, build, { ask: async () => OK, env }),
      consult(WHO, build, { ask: async () => OK, env }),
      consult(WHO, build, { ask: async () => OK, env }),
    ])
    expect(three.filter((answer) => answer.ok)).toHaveLength(2)
    expect(build).toHaveBeenCalledTimes(2)
  })
})
