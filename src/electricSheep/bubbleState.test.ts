import { describe, expect, it } from "vitest"
import { buttonMode, CLOSED, nextBubble } from "./bubbleState"
import type { InterpretResult } from "./interpretation"

// the bubble opens with the click and waits there; folded by another card's bubble, the ask goes on
const ASKING = { open: true, asking: true, silence: null }
const ASKING_FOLDED = { open: false, asking: true, silence: null }
const OPEN = { open: true, asking: false, silence: null }
// typed rather than `as const`: a readonly messages tuple is not assignable to InterpretResult
const READING: InterpretResult = {
  ok: true,
  interpretation: { v: 1, model: "m", messages: [{ role: "sheep", text: "baa", at: "x" }] },
}

describe("nextBubble", () => {
  it("a click with no reading asks, and the bubble opens at once to wait in", () => {
    const asking = nextBubble(CLOSED, { type: "click", hasReading: false, online: true })
    expect(asking).toEqual(ASKING)
    expect(asking.open).toBe(true)
  })
  it("does not ask offline", () => {
    expect(nextBubble(CLOSED, { type: "click", hasReading: false, online: false })).toEqual(CLOSED)
  })
  it("a click while asking changes nothing", () => {
    expect(nextBubble(ASKING, { type: "click", hasReading: false, online: true })).toEqual(ASKING)
    expect(nextBubble(ASKING_FOLDED, { type: "click", hasReading: false, online: true })).toEqual(
      ASKING_FOLDED
    )
  })
  it("an answer opens the bubble", () => {
    expect(nextBubble(ASKING, { type: "answered", result: READING })).toEqual(OPEN)
  })
  it("a silence opens the bubble with its reason, and the next click dismisses it without asking", () => {
    const shrug = nextBubble(ASKING, { type: "answered", result: { ok: false, reason: "thin" } })
    expect(shrug).toEqual({ open: true, asking: false, silence: "thin" })
    expect(nextBubble(shrug, { type: "click", hasReading: false, online: true })).toEqual(CLOSED)
  })
  it("failed: a thrown request is the unavailable shrug, not a crash", () => {
    expect(nextBubble(ASKING, { type: "failed" })).toEqual({
      open: true,
      asking: false,
      silence: "unavailable",
    })
  })
  it("with a reading the click only shows and hides it", () => {
    expect(nextBubble(CLOSED, { type: "click", hasReading: true, online: true })).toEqual(OPEN)
    expect(nextBubble(OPEN, { type: "click", hasReading: true, online: true })).toEqual(CLOSED)
  })
  it("closed closes a waiting bubble too, and the answer that comes late is dropped", () => {
    // offline or edit mode in the middle of an ask: the list's refetch brings the reading, the
    // button offers to show it
    expect(nextBubble(ASKING, { type: "closed" })).toEqual(CLOSED)
    expect(nextBubble(CLOSED, { type: "answered", result: READING })).toEqual(CLOSED)
  })
  it("the sheep's click shows and hides, never asks, and does nothing while the sheep thinks", () => {
    expect(nextBubble(OPEN, { type: "sheepClick", hasReading: true })).toEqual(CLOSED)
    expect(nextBubble(CLOSED, { type: "sheepClick", hasReading: true })).toEqual(OPEN)
    expect(nextBubble(CLOSED, { type: "sheepClick", hasReading: false })).toEqual(CLOSED)
    const shrug = { open: true, asking: false, silence: "thin" as const }
    expect(nextBubble(shrug, { type: "sheepClick", hasReading: false })).toEqual(CLOSED)
    // the ask is on its way and cannot be taken back: the bubble stays
    expect(nextBubble(ASKING, { type: "sheepClick", hasReading: false })).toEqual(ASKING)
    expect(nextBubble(ASKING_FOLDED, { type: "sheepClick", hasReading: false })).toEqual(
      ASKING_FOLDED
    )
  })
  it("closed closes whatever was open", () => {
    expect(nextBubble(OPEN, { type: "closed" })).toEqual(CLOSED)
    expect(nextBubble({ open: true, asking: false, silence: "limit" }, { type: "closed" })).toEqual(
      CLOSED
    )
  })
  it("another card's bubble opening closes this one, a reading or a shrug", () => {
    expect(nextBubble(OPEN, { type: "openedElsewhere" })).toEqual(CLOSED)
    expect(
      nextBubble({ open: true, asking: false, silence: "thin" }, { type: "openedElsewhere" })
    ).toEqual(CLOSED)
  })
  it("show (on load) opens a saved interpretation", () => {
    expect(nextBubble(CLOSED, { type: "show", hasReading: true })).toEqual(OPEN)
  })
  it("show without an interpretation, or while open or asking, changes nothing", () => {
    expect(nextBubble(CLOSED, { type: "show", hasReading: false })).toEqual(CLOSED)
    expect(nextBubble(ASKING, { type: "show", hasReading: true })).toEqual(ASKING)
    expect(nextBubble(ASKING_FOLDED, { type: "show", hasReading: true })).toEqual(ASKING_FOLDED)
    const shrug = { open: true, asking: false, silence: "thin" as const }
    expect(nextBubble(shrug, { type: "show", hasReading: true })).toEqual(shrug)
  })
  it("another card's bubble opening folds a waiting bubble, and its ask goes on", () => {
    expect(nextBubble(ASKING, { type: "openedElsewhere" })).toEqual(ASKING_FOLDED)
    expect(nextBubble(ASKING_FOLDED, { type: "openedElsewhere" })).toEqual(ASKING_FOLDED)
    expect(nextBubble(CLOSED, { type: "openedElsewhere" })).toEqual(CLOSED)
  })
  it("the answer of an ask folded meanwhile opens its bubble again, a shrug too", () => {
    expect(nextBubble(ASKING_FOLDED, { type: "answered", result: READING })).toEqual(OPEN)
    expect(
      nextBubble(ASKING_FOLDED, { type: "answered", result: { ok: false, reason: "limit" } })
    ).toEqual({ open: true, asking: false, silence: "limit" })
    expect(nextBubble(ASKING_FOLDED, { type: "failed" })).toEqual({
      open: true,
      asking: false,
      silence: "unavailable",
    })
  })
})

describe("buttonMode", () => {
  it.each([
    [{ enabled: false, hasReading: true }, OPEN, "hidden"],
    [{ enabled: true, hasReading: false }, ASKING, "asking"],
    [{ enabled: true, hasReading: false }, ASKING_FOLDED, "asking"],
    [{ enabled: true, hasReading: true }, CLOSED, "toggle"],
    [{ enabled: true, hasReading: false }, { open: true, asking: false, silence: "thin" }, "ask"],
    [{ enabled: true, hasReading: false }, CLOSED, "ask"],
  ])("buttonMode(%j, %j) is %s", (ctx, state, mode) => {
    expect(buttonMode(state as any, ctx)).toBe(mode)
  })
})
