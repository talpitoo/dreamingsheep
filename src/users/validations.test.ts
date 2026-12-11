import { describe, expect, it } from "vitest"
import { CONSENT_VERSION } from "src/electricSheep/copy"
import { UpdateUser, optInToStore } from "./validations"

const VALID = {
  id: 2,
  email: "zhuangzi@dreamingsheep.net",
  username: "zhuangzi",
}

describe("UpdateUser", () => {
  it("defaults the two feature flags to false when omitted", () => {
    const result = UpdateUser.parse(VALID)
    expect(result.trackSleepingTime).toBe(false)
    expect(result.advancedCharting).toBe(false)
  })

  it("the electric sheep opt-in is consent: omitted stays omitted, it never defaults", () => {
    // updateUser leaves the stored value alone when the field is missing, so only an explicit
    // true or false (the Electric sheep card in Settings) can change it
    expect("electricSheep" in UpdateUser.parse(VALID)).toBe(false)
    expect(UpdateUser.parse({ ...VALID, electricSheep: true }).electricSheep).toBe(true)
    expect(UpdateUser.parse({ ...VALID, electricSheep: false }).electricSheep).toBe(false)
    expect(UpdateUser.safeParse({ ...VALID, electricSheep: null }).success).toBe(false)
  })

  // The label says what ticking the box agrees to, and it changes with a release. A tab left
  // open through that release still shows the old one: its tick is not consent to the new one
  it("a tick counts only with the wording it was given under; unticking always counts", () => {
    const ticked = { ...VALID, electricSheep: true, electricSheepConsent: CONSENT_VERSION }
    expect(UpdateUser.parse(ticked).electricSheepConsent).toBe(CONSENT_VERSION)
    expect(UpdateUser.safeParse({ ...ticked, electricSheepConsent: "2" }).success).toBe(false)
    expect(optInToStore({ electricSheep: true, electricSheepConsent: CONSENT_VERSION })).toBe(true)
    // no wording named, or an older one: the tick is left out, and what is stored stays
    expect(optInToStore({ electricSheep: true })).toBeUndefined()
    expect(
      optInToStore({ electricSheep: true, electricSheepConsent: CONSENT_VERSION - 1 })
    ).toBeUndefined()
    // switching off is never held back
    expect(optInToStore({ electricSheep: false })).toBe(false)
    expect(optInToStore({ electricSheep: false, electricSheepConsent: 1 })).toBe(false)
    // another card's save says nothing about it
    expect(optInToStore({})).toBeUndefined()
  })

  it("rejects an empty username and malformed email", () => {
    expect(UpdateUser.safeParse({ ...VALID, username: "" }).success).toBe(false)
    expect(UpdateUser.safeParse({ ...VALID, email: "not-an-email" }).success).toBe(false)
  })

  it("accepts relatedSymbols as bare {id} objects and strips unknown fields", () => {
    const result = UpdateUser.parse({
      ...VALID,
      relatedSymbols: [{ id: 1, name: "smuggled extra field" }],
      role: "ADMIN", // not part of the schema -> must be stripped, not persisted
    })
    expect(result.relatedSymbols).toEqual([{ id: 1 }])
    expect("role" in result).toBe(false)
  })

  it("documents current behavior: the schema itself accepts an email change", () => {
    // the Settings UI disables the email field, but the mutation schema does not:
    // server-side that means an email update is schema-valid (no re-verification flow)
    expect(UpdateUser.safeParse({ ...VALID, email: "other@dreamingsheep.net" }).success).toBe(true)
  })
})
