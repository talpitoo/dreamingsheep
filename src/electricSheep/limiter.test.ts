import { beforeEach, expect, it } from "vitest"
import {
  ATTEMPTS_PER_READING,
  DEFAULT_DAILY_MESSAGES,
  dailyLimit,
  refund,
  reserve,
  resetLimiter,
} from "./limiter"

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
it("refunded asks still spend the attempt budget: 60 go through, the 61st is refused", () => {
  expect(ATTEMPTS_PER_READING).toBe(3)
  for (let i = 0; i < 60; i++) {
    expect(reserve(1, NOON, {})).toBe(true)
    refund(1, NOON)
  }
  expect(reserve(1, NOON, {})).toBe(false)
  expect(reserve(2, NOON, {})).toBe(true)
})
it("20 reserves without refund still stop at the 21st", () => {
  for (let i = 0; i < 20; i++) expect(reserve(1, NOON, {})).toBe(true)
  expect(reserve(1, NOON, {})).toBe(false)
})
it("the next UTC day both budgets are fresh", () => {
  const evening = new Date("2026-12-05T23:59:59.000Z")
  for (let i = 0; i < 60; i++) {
    reserve(1, evening, {})
    refund(1, evening)
  }
  expect(reserve(1, evening, {})).toBe(false)
  const morning = new Date("2026-12-06T00:00:01.000Z")
  for (let i = 0; i < 20; i++) expect(reserve(1, morning, {})).toBe(true)
  expect(reserve(1, morning, {})).toBe(false)
})
it("ELECTRIC_SHEEP_DAILY_LIMIT=2 gives 6 attempts", () => {
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "2" }
  for (let i = 0; i < 6; i++) {
    expect(reserve(1, NOON, env)).toBe(true)
    refund(1, NOON)
  }
  expect(reserve(1, NOON, env)).toBe(false)
})
it("resetLimiter clears both budgets", () => {
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1" }
  for (let i = 0; i < 3; i++) {
    reserve(1, NOON, env)
    refund(1, NOON)
  }
  expect(reserve(1, NOON, env)).toBe(false)
  resetLimiter()
  expect(reserve(1, NOON, env)).toBe(true)
})

// typed messages (issue #49): a budget of their own, counted apart from the readings
it("50 typed messages go through and the 51st does not, while a reading still does", () => {
  expect(DEFAULT_DAILY_MESSAGES).toBe(50)
  for (let i = 0; i < 50; i++) expect(reserve(1, NOON, {}, "message")).toBe(true)
  expect(reserve(1, NOON, {}, "message")).toBe(false)
  expect(reserve(1, NOON, {})).toBe(true)
  expect(reserve(2, NOON, {}, "message")).toBe(true)
})
it("20 readings used up leave the typed messages alone", () => {
  for (let i = 0; i < 20; i++) expect(reserve(1, NOON, {}, "reading")).toBe(true)
  expect(reserve(1, NOON, {}, "reading")).toBe(false)
  expect(reserve(1, NOON, {}, "message")).toBe(true)
})
it.each([
  [undefined, 50],
  ["", 50],
  ["abc", 50],
  ["-3", 50],
  ["7", 7],
  ["0", 0],
])("dailyLimit for messages with ELECTRIC_SHEEP_DAILY_MESSAGES=%j is %i", (raw, expected) => {
  const env = { ELECTRIC_SHEEP_DAILY_MESSAGES: raw as any, ELECTRIC_SHEEP_DAILY_LIMIT: "3" }
  expect(dailyLimit(env, "message")).toBe(expected)
  expect(dailyLimit(env)).toBe(3) // the readings' own number, whatever the messages' is
})
it("a refund goes back to the budget it was taken from", () => {
  const env = { ELECTRIC_SHEEP_DAILY_LIMIT: "1", ELECTRIC_SHEEP_DAILY_MESSAGES: "1" }
  expect(reserve(1, NOON, env, "message")).toBe(true)
  expect(reserve(1, NOON, env, "reading")).toBe(true)
  refund(1, NOON, "message")
  expect(reserve(1, NOON, env, "reading")).toBe(false)
  expect(reserve(1, NOON, env, "message")).toBe(true)
  expect(reserve(1, NOON, env, "message")).toBe(false)
})
it("typed messages have attempts of their own: 150 refunded ones go through, the 151st does not", () => {
  for (let i = 0; i < 150; i++) {
    expect(reserve(1, NOON, {}, "message")).toBe(true)
    refund(1, NOON, "message")
  }
  expect(reserve(1, NOON, {}, "message")).toBe(false)
  expect(reserve(1, NOON, {}, "reading")).toBe(true) // the readings' attempts are untouched
})
