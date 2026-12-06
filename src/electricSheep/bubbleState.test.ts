import { describe, expect, it } from "vitest"
import { buttonMode, CLOSED, nextBubble } from "./bubbleState"
import type { InterpretResult } from "./interpretation"

const ASKING = { open: false, asking: true, silence: null }
const OPEN = { open: true, asking: false, silence: null }
// typed rather than `as const`: a readonly messages tuple is not assignable to InterpretResult
const READING: InterpretResult = {
  ok: true,
  interpretation: { v: 1, model: "m", messages: [{ role: "sheep", text: "baa", at: "x" }] },
}

describe("nextBubble", () => {
  it("a click with no reading asks", () => {
    expect(nextBubble(CLOSED, { type: "click", hasReading: false, online: true })).toEqual(ASKING)
  })
  it("does not ask offline", () => {
    expect(nextBubble(CLOSED, { type: "click", hasReading: false, online: false })).toEqual(CLOSED)
  })
  it("a click while asking changes nothing", () => {
    expect(nextBubble(ASKING, { type: "click", hasReading: false, online: true })).toEqual(ASKING)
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
    const shrug = { open: true, asking: false, silence: "thin" as const }
    expect(nextBubble(shrug, { type: "show", hasReading: true })).toEqual(shrug)
  })
  it("another card's bubble opening leaves an ask in flight alone, and a closed bubble closed", () => {
    expect(nextBubble(ASKING, { type: "openedElsewhere" })).toEqual(ASKING)
    expect(nextBubble(CLOSED, { type: "openedElsewhere" })).toEqual(CLOSED)
  })
})

describe("buttonMode", () => {
  it.each([
    [{ enabled: false, hasReading: true }, OPEN, "hidden"],
    [{ enabled: true, hasReading: false }, ASKING, "asking"],
    [{ enabled: true, hasReading: true }, CLOSED, "toggle"],
    [{ enabled: true, hasReading: false }, { open: true, asking: false, silence: "thin" }, "ask"],
    [{ enabled: true, hasReading: false }, CLOSED, "ask"],
  ])("buttonMode(%j, %j) is %s", (ctx, state, mode) => {
    expect(buttonMode(state as any, ctx)).toBe(mode)
  })
})
