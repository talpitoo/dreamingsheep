import { describe, expect, it } from "vitest"
import { CONSENT_VERSION } from "src/electricSheep/copy"
import { UpdateUser } from "./validations"
import { SETTINGS_FORMS, settingsPayload, type SettingsForm } from "./settingsPayload"

// the row as the server has it now
const STORED = { id: 2, username: "zhuangzi" }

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
  user: [],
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
      expect(Object.keys(payload).sort()).toEqual(["id", "username", ...OWN_FIELDS[form]].sort())
      // and it is a request `updateUser` takes
      expect(UpdateUser.safeParse(payload).success).toBe(true)
    }
  )

  it("the username is the stored one, except on the Account card, which sends its field", () => {
    expect(settingsPayload("bedtime", STORED, STALE_FORM).username).toBe("zhuangzi")
    expect(settingsPayload("symbols", STORED, STALE_FORM).username).toBe("zhuangzi")
    expect(settingsPayload("user", STORED, { ...STALE_FORM, username: "butterfly" }).username).toBe(
      "butterfly"
    )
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
      { ...STORED, trackSleepingTime: false }
    )
    expect(settingsPayload("bedtime", STORED, { trackSleepingTime: true }).trackSleepingTime).toBe(
      true
    )
    expect(
      settingsPayload("advanced-charting", STORED, { ...STALE_FORM, advancedCharting: false })
    ).toEqual({ ...STORED, advancedCharting: false })
    // a box that was never rendered ticked is off, not "whatever"
    expect(settingsPayload("advanced-charting", STORED, {}).advancedCharting).toBe(false)
  })

  it("the opt-in is consent: sent only when its box was clicked in this edit, with the wording", () => {
    // an untouched Update, from a tab that still shows the box ticked: nothing of it
    expect(settingsPayload("electric-sheep", STORED, STALE_FORM)).toEqual(STORED)
    expect(settingsPayload("electric-sheep", STORED, STALE_FORM, true)).toEqual({
      ...STORED,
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
