import { describe, expect, it } from "vitest"
import { CONSENT_VERSION } from "src/electricSheep/copy"
import { UpdateUser, optInToStore } from "./validations"

const VALID = {
  id: 2,
  username: "zhuangzi",
}

describe("UpdateUser", () => {
  // A Settings card sends its own fields only. Until 2026-12-19 the two switches defaulted to
  // false here, so a card that did not name them (a symbols save, say) would have switched
  // both off: every card had to send the whole row, and a card saved later undid the one before
  it("a switch that is left out stays left out: updateUser then keeps what is stored", () => {
    const result = UpdateUser.parse(VALID)
    expect("trackSleepingTime" in result).toBe(false)
    expect("advancedCharting" in result).toBe(false)
    expect("relatedSymbols" in result).toBe(false)
    expect(UpdateUser.parse({ ...VALID, trackSleepingTime: true }).trackSleepingTime).toBe(true)
    expect(UpdateUser.parse({ ...VALID, advancedCharting: false }).advancedCharting).toBe(false)
    expect(UpdateUser.safeParse({ ...VALID, trackSleepingTime: null }).success).toBe(false)
    expect(UpdateUser.safeParse({ ...VALID, advancedCharting: "on" }).success).toBe(false)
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

  it("rejects an empty username", () => {
    expect(UpdateUser.safeParse({ ...VALID, username: "" }).success).toBe(false)
  })

  // The username is the Account card's own field: the other cards send none (settingsPayload),
  // and updateUser keeps the stored one. A name that is sent is still checked
  it("a save that names no username is one: left out stays left out", () => {
    const result = UpdateUser.safeParse({ id: 2, trackSleepingTime: true })
    expect(result.success).toBe(true)
    expect(result.success && "username" in result.data).toBe(false)
    expect(UpdateUser.safeParse({ id: 2, username: null }).success).toBe(false)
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

  // The address is the account: confirmed by mail at signup, and shown in a disabled field in
  // Settings. Until 2026-12-19 the schema took one all the same and `updateUser` stored it. Now
  // there is none to take: an address in a request is dropped like any other unknown field
  it("takes no email: an address in a request is dropped, so there is none to store", () => {
    const result = UpdateUser.parse({ ...VALID, email: "other@dreamingsheep.net" })
    expect("email" in result).toBe(false)
    // a tab loaded before that day still sends its address with every save: still a request
    // `updateUser` takes, and what the address looks like no longer matters
    expect(UpdateUser.safeParse({ ...VALID, email: "zhuangzi@dreamingsheep.net" }).success).toBe(
      true
    )
    expect(UpdateUser.safeParse({ ...VALID, email: "not-an-email" }).success).toBe(true)
  })
})
