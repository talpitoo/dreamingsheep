import { describe, expect, it } from "vitest"
import { analyticsAllowed, GA_MEASUREMENT_ID } from "./analytics"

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
