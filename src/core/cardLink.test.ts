import { describe, expect, it } from "vitest"
import { isLinkedCard, linkedCardId, withCard } from "./cardLink"

describe("the id parameter", () => {
  it("reads one id, as a string", () => {
    expect(linkedCardId({ id: "42" })).toBe("42")
    expect(linkedCardId({ id: " your-data " })).toBe("your-data")
  })

  it("ignores a missing, an empty and a repeated id", () => {
    expect(linkedCardId({})).toBeNull()
    expect(linkedCardId({ id: "" })).toBeNull()
    expect(linkedCardId({ id: "   " })).toBeNull()
    expect(linkedCardId({ id: ["a", "b"] })).toBeNull()
  })

  it("matches numbers and slugs alike", () => {
    expect(isLinkedCard({ id: "42" }, 42)).toBe(true)
    expect(isLinkedCard({ id: "42" }, 4)).toBe(false)
    expect(isLinkedCard({ id: "cookies" }, "cookies")).toBe(true)
    expect(isLinkedCard({}, 42)).toBe(false)
  })

  it("sets and removes the id, keeping the rest", () => {
    expect(withCard({ page: "2", q: "x" }, 7)).toEqual({ page: "2", q: "x", id: "7" })
    expect(withCard({ page: "2", id: "7" }, null)).toEqual({ page: "2" })
    expect(withCard({ id: "7" }, "cookies")).toEqual({ id: "cookies" })
  })

  it("leaves the query it was given alone", () => {
    const query = { page: "2", id: "7" }
    withCard(query, null)
    expect(query).toEqual({ page: "2", id: "7" })
  })
})
