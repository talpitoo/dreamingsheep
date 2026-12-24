import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  analyticsAllowed,
  demoLooks,
  featuresSwitchedOn,
  GA_MEASUREMENT_ID,
  internalMark,
  markInternal,
  track,
} from "./analytics"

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

  it("says whether the step was handed to Google Analytics", () => {
    at("dreamingsheep.net")
    expect(track({ name: "dream_add" })).toBe(true)
    at("localhost")
    expect(track({ name: "dream_add" })).toBe(false)
    at("dreamingsheep.net", false)
    expect(track({ name: "dream_add" })).toBe(false)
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

// The landing page's demo (maintainer, 2026-12-24): whether a visitor looked at it says more than
// sign-ups, which are rare. Its button, or the carousel moved by hand.
describe("a look at the landing page's demo", () => {
  const original = globalThis.window
  const gtag = vi.fn()
  const at = (hostname: string) => {
    // @ts-expect-error a stand-in for the browser's window
    globalThis.window = { location: { hostname }, gtag }
  }
  beforeEach(() => gtag.mockClear())
  afterEach(() => {
    globalThis.window = original
  })

  it("is counted once for each way in, however often it happens", () => {
    at("dreamingsheep.net")
    const look = demoLooks()
    look("slides")
    look("slides")
    look("button")
    look("slides")
    look("button")
    expect(gtag.mock.calls).toEqual([
      ["event", "demo_look", { via: "slides" }],
      ["event", "demo_look", { via: "button" }],
    ])
  })

  it("is not used up by a look before Google Analytics has loaded", () => {
    // @ts-expect-error a stand-in for the browser's window, GA not loaded yet
    globalThis.window = { location: { hostname: "dreamingsheep.net" } }
    const look = demoLooks()
    look("button")
    at("dreamingsheep.net")
    look("button")
    look("button")
    expect(gtag.mock.calls).toEqual([["event", "demo_look", { via: "button" }]])
  })

  it("counts again on the next page view, which makes a new one", () => {
    at("dreamingsheep.net")
    demoLooks()("button")
    demoLooks()("button")
    expect(gtag).toHaveBeenCalledTimes(2)
  })

  it("sends nothing anywhere but on dreamingsheep.net", () => {
    at("localhost")
    demoLooks()("slides")
    expect(gtag).not.toHaveBeenCalled()
  })

  it("has the two ways in and nothing else", () => {
    at("dreamingsheep.net")
    // @ts-expect-error only the button and the slides
    demoLooks()("scroll")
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

// The maintainer uses the site every day, from phones on changing networks: no IP rule can tell
// those visits apart, the account can (maintainer, 2026-12-17). The server names the account
// internal (getCurrentUser's `internal`, from GA_INTERNAL_ACCOUNTS); GA4's "Internal Traffic"
// data filter leaves out whatever carries traffic_type "internal".
describe("the maintainer's own visits", () => {
  it("are marked internal for an account the server names internal", () => {
    expect(internalMark(true)).toEqual({ traffic_type: "internal" })
  })

  it.each([[false], [undefined]])("carry nothing new otherwise (%j)", (internal) => {
    expect(internalMark(internal)).toEqual({})
  })

  describe("after a login on an open page", () => {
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

    it("mark every hit that follows on dreamingsheep.net", () => {
      at("dreamingsheep.net")
      markInternal(true)
      expect(gtag.mock.calls).toEqual([["set", { traffic_type: "internal" }]])
    })

    it("are left alone for anyone else, and anywhere else", () => {
      at("dreamingsheep.net")
      markInternal(false)
      markInternal(undefined)
      at("localhost")
      markInternal(true)
      expect(gtag).not.toHaveBeenCalled()
    })

    it("do nothing while Google Analytics is not loaded, or on the server", () => {
      at("dreamingsheep.net", false)
      expect(() => markInternal(true)).not.toThrow()
      // @ts-expect-error no window on the server
      globalThis.window = undefined
      expect(() => markInternal(true)).not.toThrow()
    })
  })
})
