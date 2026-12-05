import { beforeEach, expect, it } from "vitest"
import { dailyLimit, refund, reserve, resetLimiter } from "./limiter"

beforeEach(resetLimiter)

const NOON = new Date("2026-12-05T12:00:00.000Z")
it.each([
  [undefined, 20],
  ["", 20],
  ["abc", 20],
  ["-3", 20],
  ["2.5", 20],
  ["5", 5],
  ["0", 0],
])("dailyLimit(%j) is %i", (raw, expected) => {
  expect(dailyLimit({ ELECTRIC_SHEEP_DAILY_LIMIT: raw as any })).toBe(expected)
})
it("lets 20 through and refuses the 21st, per user", () => {
  for (let i = 0; i < 20; i++) expect(reserve(1, NOON, {})).toBe(true)
  expect(reserve(1, NOON, {})).toBe(false)
  expect(reserve(2, NOON, {})).toBe(true)
})
it("starts again on the next UTC day", () => {
  for (let i = 0; i < 20; i++) reserve(1, new Date("2026-12-05T23:59:59.000Z"), {})
  expect(reserve(1, new Date("2026-12-06T00:00:01.000Z"), {})).toBe(true)
})
it("a refund gives one back, never more than was taken, never across midnight", () => {
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1" }
  expect(reserve(1, NOON, env)).toBe(true)
  refund(1, NOON)
  refund(1, NOON)
  expect(reserve(1, NOON, env)).toBe(true)
  expect(reserve(1, NOON, env)).toBe(false)
  refund(1, new Date("2026-12-06T00:00:01.000Z"))
  expect(reserve(1, new Date("2026-12-06T00:00:02.000Z"), env)).toBe(true)
  expect(reserve(1, new Date("2026-12-06T00:00:03.000Z"), env)).toBe(false)
})
it("a limit of 0 refuses everything", () => {
  expect(reserve(1, NOON, { ELECTRIC_SHEEP_DAILY_LIMIT: "0" })).toBe(false)
})
