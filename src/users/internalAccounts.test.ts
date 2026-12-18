import { describe, expect, it } from "vitest"
import { isInternalAccount } from "./internalAccounts"

// The list is the server's GA_INTERNAL_ACCOUNTS, a comma-separated list of email addresses in the
// box's .env.local: the maintainer's own accounts, whose visits Google Analytics marks internal.
describe("an internal account", () => {
  const list = "owner@example.com, Second@Example.com ,third@example.org"

  it("is one whose email is on the list", () => {
    expect(isInternalAccount("owner@example.com", list)).toBe(true)
    expect(isInternalAccount("third@example.org", list)).toBe(true)
  })

  it("is found whatever the capitals and the blanks around a name", () => {
    expect(isInternalAccount("second@example.com", list)).toBe(true)
    expect(isInternalAccount("OWNER@example.com", list)).toBe(true)
  })

  it("is the whole address, never a part of one", () => {
    expect(isInternalAccount("wner@example.com", list)).toBe(false)
    expect(isInternalAccount("owner@example.co", list)).toBe(false)
    expect(isInternalAccount("owner@example.com.evil.net", list)).toBe(false)
  })

  it("is nobody without a list, or with an empty one", () => {
    expect(isInternalAccount("owner@example.com", undefined)).toBe(false)
    expect(isInternalAccount("owner@example.com", "")).toBe(false)
    expect(isInternalAccount("owner@example.com", " , ,")).toBe(false)
    expect(isInternalAccount("", " , ,")).toBe(false)
  })
})
