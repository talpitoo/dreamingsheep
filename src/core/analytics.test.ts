import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { analyticsAllowed, featuresSwitchedOn, GA_MEASUREMENT_ID, track } from "./analytics"

describe("Google Analytics runs on the live site only", () => {
  it("is allowed on dreamingsheep.net", () => {
    expect(analyticsAllowed("dreamingsheep.net")).toBe(true)
  })

  it.each([
    "localhost",
    "127.0.0.1",
    "192.168.1.6",
    "www.dreamingsheep.net",
    "dreamingsheep.net.example.com",
    "",
  ])("is off on %j", (hostname) => {
    expect(analyticsAllowed(hostname)).toBe(false)
  })

  it("keeps the property the site has always reported to", () => {
    expect(GA_MEASUREMENT_ID).toBe("G-Q5WD5QFH1P")
  })
})

describe("the steps counted in Google Analytics", () => {
  const original = globalThis.window
  const gtag = vi.fn()
  const at = (hostname: string, withGtag = true) => {
    // @ts-expect-error a stand-in for the browser's window
    globalThis.window = { location: { hostname }, ...(withGtag ? { gtag } : {}) }
  }
  beforeEach(() => gtag.mockClear())
  afterEach(() => {
    globalThis.window = original
  })

  it("sends the step's name and its one fixed value on dreamingsheep.net", () => {
    at("dreamingsheep.net")
    track({ name: "dream_add" })
    track({ name: "feature_on", feature: "electric_sheep" })
    track({ name: "sheep_ask", kind: "message" })
    expect(gtag.mock.calls).toEqual([
      ["event", "dream_add", {}],
      ["event", "feature_on", { feature: "electric_sheep" }],
      ["event", "sheep_ask", { kind: "message" }],
    ])
  })

  it("sends nothing anywhere else", () => {
    at("localhost")
    track({ name: "sign_up" })
    expect(gtag).not.toHaveBeenCalled()
  })

  it("does nothing while Google Analytics is not loaded, or on the server", () => {
    at("dreamingsheep.net", false)
    expect(() => track({ name: "symbol_add" })).not.toThrow()
    // @ts-expect-error no window on the server
    globalThis.window = undefined
    expect(() => track({ name: "app_install" })).not.toThrow()
  })

  it("has no room for what someone wrote", () => {
    at("dreamingsheep.net")
    // @ts-expect-error a step carries no text: no title, no name, no words
    track({ name: "dream_add", title: "the flood" })
    // @ts-expect-error only the features Settings has
    track({ name: "feature_on", feature: "anything" })
  })
})

describe("the features a Settings save switched on", () => {
  it("names each switch that went from off to on", () => {
    expect(
      featuresSwitchedOn(
        { trackSleepingTime: false, advancedCharting: false, electricSheep: false },
        { trackSleepingTime: true, advancedCharting: true, electricSheep: true }
      )
    ).toEqual(["bedtimes", "advanced_charting", "electric_sheep"])
  })

  it("leaves out a switch that was already on, went off, or was not sent", () => {
    expect(
      featuresSwitchedOn(
        { trackSleepingTime: true, advancedCharting: true, electricSheep: false },
        { trackSleepingTime: true, advancedCharting: false }
      )
    ).toEqual([])
  })

  it("counts a switch with no stored value yet as off", () => {
    expect(featuresSwitchedOn(null, { advancedCharting: true })).toEqual(["advanced_charting"])
  })
})
