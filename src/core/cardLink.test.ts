import { describe, expect, it } from "vitest"
import { isLinkedCard, leadsHere, linkedCardId, withCard } from "./cardLink"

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

// A link in the sheep's bubble that leads to where its reader already is says nothing
// (maintainer, 2026-12-11): a tip shows it as plain words, an answer leaves it out
describe("leadsHere", () => {
  it("a link to the page as a whole leads here on that page, with a card named or not", () => {
    expect(leadsHere({ pathname: "/stats" }, "/stats", {})).toBe(true)
    expect(leadsHere({ pathname: "/faq" }, "/faq", { id: "who" })).toBe(true)
    expect(leadsHere({ pathname: "/stats" }, "/dreams", {})).toBe(false)
  })

  it("a link to a card leads here only while the address names that very card", () => {
    const card = { pathname: "/settings", query: { id: "change-password" } }
    expect(leadsHere(card, "/settings", { id: "change-password" })).toBe(true)
    expect(leadsHere(card, "/settings", {})).toBe(false)
    expect(leadsHere(card, "/settings", { id: "bedtime" })).toBe(false)
    expect(leadsHere(card, "/faq", { id: "change-password" })).toBe(false)
    // a row's id is a number in the link and text in the address
    expect(leadsHere({ pathname: "/symbols", query: { id: 14 } }, "/symbols", { id: "14" })).toBe(
      true
    )
    expect(
      leadsHere({ pathname: "/symbols", query: { id: 14 } }, "/symbols", { id: "14", page: "2" })
    ).toBe(true)
  })

  it("a blog post's card on the index leads here on the post's own page", () => {
    const card = { pathname: "/blog", query: { id: "use-case-four-dreaming-offline" } }
    expect(leadsHere(card, "/blog/use-case-four-dreaming-offline", {})).toBe(true)
    expect(leadsHere(card, "/blog/use-case-two-add-to-home-screen", {})).toBe(false)
    expect(leadsHere(card, "/blog", {})).toBe(false)
  })

  it("a link that says more than a card leads here once the address says all of it", () => {
    const week = { pathname: "/stats", query: { range: "week" } }
    expect(leadsHere(week, "/stats", {})).toBe(false)
    expect(leadsHere(week, "/stats", { range: "month" })).toBe(false)
    expect(leadsHere(week, "/stats", { range: "week" })).toBe(true)
    expect(leadsHere(week, "/search", { range: "week" })).toBe(false)
    const day = { pathname: "/dreams", query: { date: "2026-12-08" } }
    expect(leadsHere(day, "/dreams", {})).toBe(false)
    expect(leadsHere(day, "/dreams", { date: "2026-12-08", id: "7" })).toBe(true)
    const search = { pathname: "/search", query: { q: "owl", mood: 2 } }
    expect(leadsHere(search, "/search", { q: "owl" })).toBe(false)
    expect(leadsHere(search, "/search", { q: "owl", mood: "2", page: "2" })).toBe(true)
    // a parameter the address repeats is not one value
    expect(leadsHere(search, "/search", { q: ["owl", "fox"], mood: "2" })).toBe(false)
    // with a card named too, the address has to name that card as well
    const dayCard = { pathname: "/dreams", query: { date: "2026-12-08", id: 7 } }
    expect(leadsHere(dayCard, "/dreams", { date: "2026-12-08" })).toBe(false)
    expect(leadsHere(dayCard, "/dreams", { date: "2026-12-08", id: "7" })).toBe(true)
    // a parameter that is not set is not a parameter
    expect(leadsHere({ pathname: "/stats", query: { range: undefined } }, "/stats", {})).toBe(true)
  })
})
