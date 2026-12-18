import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  analyticsAllowed,
  featuresSwitchedOn,
  GA_MEASUREMENT_ID,
  internalMark,
  markInternal,
  PENDING_KEY,
  sendPending,
  track,
  trackOnNextPage,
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

// Settings reloads the page right after a save, and gtag holds a step about five seconds before
// sending it: sent there, the step leaves while the page unloads, which Chrome lets through and
// Firefox did not (2026-12-13, feature_on). So the next page counts it.
describe("a step counted by the next page", () => {
  const original = globalThis.window
  const gtag = vi.fn()
  let stored: Record<string, string>
  const sessionStorage = {
    getItem: (key: string) => stored[key] ?? null,
    setItem: (key: string, value: string) => void (stored[key] = value),
    removeItem: (key: string) => void delete stored[key],
  }
  const at = (hostname: string, withGtag = true) => {
    // @ts-expect-error a stand-in for the browser's window
    globalThis.window = { location: { hostname }, sessionStorage, ...(withGtag ? { gtag } : {}) }
  }
  beforeEach(() => {
    gtag.mockClear()
    stored = {}
  })
  afterEach(() => {
    globalThis.window = original
  })

  it("is kept in the tab, not sent, on the page that goes away", () => {
    at("dreamingsheep.net")
    trackOnNextPage({ name: "feature_on", feature: "bedtimes" })
    trackOnNextPage({ name: "feature_on", feature: "electric_sheep" })
    expect(gtag).not.toHaveBeenCalled()
    expect(JSON.parse(stored[PENDING_KEY]!)).toEqual([
      { name: "feature_on", feature: "bedtimes" },
      { name: "feature_on", feature: "electric_sheep" },
    ])
  })

  it("is sent by the next page once Google Analytics is there, and only once", () => {
    at("dreamingsheep.net")
    trackOnNextPage({ name: "feature_on", feature: "advanced_charting" })
    sendPending()
    sendPending()
    expect(gtag.mock.calls).toEqual([["event", "feature_on", { feature: "advanced_charting" }]])
    expect(stored[PENDING_KEY]).toBeUndefined()
  })

  it("is not kept anywhere but the live site", () => {
    at("localhost")
    trackOnNextPage({ name: "feature_on", feature: "bedtimes" })
    expect(stored).toEqual({})
  })

  it("waits for a page where Google Analytics is there (a blocker stops it on this one)", () => {
    at("dreamingsheep.net", false)
    trackOnNextPage({ name: "feature_on", feature: "bedtimes" })
    sendPending()
    expect(stored[PENDING_KEY]).toBeDefined()
    at("dreamingsheep.net")
    sendPending()
    expect(gtag).toHaveBeenCalledTimes(1)
  })

  it("sends only well-formed steps of the list, and drops the rest", () => {
    at("dreamingsheep.net")
    stored[PENDING_KEY] = JSON.stringify([
      { name: "feature_on", feature: "bedtimes" },
      { name: "feature_on", feature: "anything" },
      { name: "dream_add", title: "the flood" },
      { name: "made_up" },
      "feature_on",
    ])
    sendPending()
    expect(gtag.mock.calls).toEqual([["event", "feature_on", { feature: "bedtimes" }]])
    stored[PENDING_KEY] = "{not json"
    expect(() => sendPending()).not.toThrow()
    expect(stored[PENDING_KEY]).toBeUndefined()
  })

  it("never throws when the tab's storage does (a blocked storage throws on access)", () => {
    // a stand-in for the browser's window
    globalThis.window = {
      location: { hostname: "dreamingsheep.net" },
      gtag,
      get sessionStorage(): never {
        throw new Error("SecurityError")
      },
    } as unknown as Window & typeof globalThis
    expect(() => trackOnNextPage({ name: "feature_on", feature: "bedtimes" })).not.toThrow()
    expect(() => sendPending()).not.toThrow()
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
