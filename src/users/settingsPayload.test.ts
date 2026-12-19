import { describe, expect, it } from "vitest"
import { CONSENT_VERSION } from "src/electricSheep/copy"
import { UpdateUser } from "./validations"
import { SETTINGS_FORMS, settingsPayload, type SettingsForm } from "./settingsPayload"

// the row as the server has it now
const STORED = { id: 2, username: "zhuangzi" }
// who a save is about: all of that row a card sends besides its own field
const WHO = { id: 2 }

// A card's form as it is after a while on the page: filled from the row when the page loaded,
// and every other card's field has changed on the server since (they were saved, here or in
// another tab). Its own field is the only one that still means anything.
const STALE_FORM = {
  ...STORED,
  email: "zhuangzi@dreamingsheep.net",
  username: "an older name",
  hashedPassword: "never sent back",
  role: "USER",
  relatedSymbols: [
    { id: 1, name: "OBE/astral projection", icon: "lucidicon-obe", builtIn: true },
    { id: 7, name: "flying", icon: "lucidicon-flying", builtIn: true },
  ],
  trackSleepingTime: true,
  advancedCharting: true,
  electricSheep: true,
}

const OWN_FIELDS: Record<SettingsForm, string[]> = {
  user: ["username"],
  symbols: ["relatedSymbols"],
  bedtime: ["trackSleepingTime"],
  "advanced-charting": ["advancedCharting"],
  "electric-sheep": [],
}

describe("settingsPayload: what one Settings card sends", () => {
  it.each(SETTINGS_FORMS)(
    "the %s card sends who it is about and its own field, nothing of another card",
    (form) => {
      const payload = settingsPayload(form, STORED, STALE_FORM)
      // never the address: it is not Settings' to change (the form holds it, the field is disabled)
      expect(Object.keys(payload).sort()).toEqual(["id", ...OWN_FIELDS[form]].sort())
      // and it is a request `updateUser` takes
      expect(UpdateUser.safeParse(payload).success).toBe(true)
    }
  )

  // The username is the Account card's own field, like a switch is its card's. Until the review
  // of 2026-12-19 every card sent the stored one along (the schema asked for it), and a tab
  // that still had an older name put it back with a bedtime save
  it("only the Account card names a username; no other card sends one, stored or remembered", () => {
    for (const form of ["symbols", "bedtime", "advanced-charting", "electric-sheep"] as const) {
      expect("username" in settingsPayload(form, STORED, STALE_FORM), form).toBe(false)
      expect("username" in settingsPayload(form, STORED, STALE_FORM, true), form).toBe(false)
    }
    expect(settingsPayload("user", STORED, { ...STALE_FORM, username: "butterfly" })).toEqual({
      ...WHO,
      username: "butterfly",
    })
    // an emptied field is sent empty, for the server to refuse: never the old name instead
    expect(settingsPayload("user", STORED, { username: "" }).username).toBe("")
    expect(UpdateUser.safeParse(settingsPayload("user", STORED, { username: "" })).success).toBe(
      false
    )
  })

  it("the symbols card sends ids only, and an emptied picker as an empty list", () => {
    expect(settingsPayload("symbols", STORED, STALE_FORM).relatedSymbols).toEqual([
      { id: 1 },
      { id: 7 },
    ])
    expect(settingsPayload("symbols", STORED, { relatedSymbols: [] }).relatedSymbols).toEqual([])
    // no list at all is not "none of them": the stored one is kept
    expect("relatedSymbols" in settingsPayload("symbols", STORED, {})).toBe(false)
    expect("relatedSymbols" in settingsPayload("symbols", STORED, { relatedSymbols: null })).toBe(
      false
    )
  })

  it("a switch is sent as the box says, whatever else the form remembers", () => {
    expect(settingsPayload("bedtime", STORED, { ...STALE_FORM, trackSleepingTime: false })).toEqual(
      { ...WHO, trackSleepingTime: false }
    )
    expect(settingsPayload("bedtime", STORED, { trackSleepingTime: true }).trackSleepingTime).toBe(
      true
    )
    expect(
      settingsPayload("advanced-charting", STORED, { ...STALE_FORM, advancedCharting: false })
    ).toEqual({ ...WHO, advancedCharting: false })
    // a box that was never rendered ticked is off, not "whatever"
    expect(settingsPayload("advanced-charting", STORED, {}).advancedCharting).toBe(false)
  })

  it("the opt-in is consent: sent only when its box was clicked in this edit, with the wording", () => {
    // an untouched Update, from a tab that still shows the box ticked: nothing of it
    expect(settingsPayload("electric-sheep", STORED, STALE_FORM)).toEqual(WHO)
    expect(settingsPayload("electric-sheep", STORED, STALE_FORM, true)).toEqual({
      ...WHO,
      electricSheep: true,
      electricSheepConsent: CONSENT_VERSION,
    })
    expect(
      settingsPayload("electric-sheep", STORED, { ...STALE_FORM, electricSheep: false }, true)
    ).toMatchObject({ electricSheep: false })
    // and no other card ever carries it, clicked or not
    for (const form of ["user", "symbols", "bedtime", "advanced-charting"] as const) {
      const payload = settingsPayload(form, STORED, STALE_FORM, true)
      expect("electricSheep" in payload).toBe(false)
      expect("electricSheepConsent" in payload).toBe(false)
    }
  })

  it("nothing of the row but those fields leaves the page", () => {
    for (const form of SETTINGS_FORMS) {
      const sent = JSON.stringify(settingsPayload(form, STORED, STALE_FORM, true))
      expect(sent).not.toContain("hashedPassword")
      expect(sent).not.toContain("role")
      expect(sent).not.toContain("lucidicon")
    }
  })
})
