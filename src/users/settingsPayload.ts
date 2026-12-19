import { CONSENT_VERSION } from "src/electricSheep/copy"

// What one card of the Settings page sends to `updateUser`: who the save is about, and that
// card's own fields. Never the rest of the row, and never the email address: the Account card
// shows it in a disabled field, and no save changes it.
//
// Until 2026-12-19 every card sent the whole user row as its form had it since the page loaded,
// which is why a save ended in a full reload: without one, a card saved later carried its old
// copy of the other cards' fields and put them back (the built-in symbols switched off a moment
// ago were on again after a bedtime save). `updateUser` keeps what is stored for whatever a
// request leaves out, so a card cannot undo another one, in this tab or from a stale one.

// the cards that save through `updateUser` (Change password has a mutation of its own)
export const SETTINGS_FORMS = [
  "user",
  "symbols",
  "bedtime",
  "advanced-charting",
  "electric-sheep",
] as const
export type SettingsForm = typeof SETTINGS_FORMS[number]

// the row as the server has it now (the page's latest `getUser` answer): the two fields
// `updateUser` asks for with every save
type Stored = { id: number; username: string | null }

// what a card's form holds: the row it was filled from, with the card's own field as edited
type Edited = {
  username?: string | null
  relatedSymbols?: { id: number }[] | null
  trackSleepingTime?: boolean | null
  advancedCharting?: boolean | null
  electricSheep?: boolean | null
}

export type SettingsPayload = {
  id: number
  username: string
  relatedSymbols?: { id: number }[]
  trackSleepingTime?: boolean
  advancedCharting?: boolean
  electricSheep?: boolean
  electricSheepConsent?: number
}

/**
 * `consentClicked`: whether the electric sheep card's box was clicked in this edit. The opt-in is
 * consent: an untouched Update sends nothing of it (a tab that still shows the box ticked after
 * it was unticked elsewhere must not tick it again), and a click sends it with the wording the
 * box was shown under.
 */
export function settingsPayload(
  form: SettingsForm,
  stored: Stored,
  edited: Edited,
  consentClicked = false
): SettingsPayload {
  const who = { id: stored.id, username: stored.username ?? "" }
  switch (form) {
    case "user":
      return { ...who, username: edited.username ?? "" }
    case "symbols":
      // ids only: the picker holds whole symbol rows. A form without the list (it never is)
      // sends none, which keeps the stored one: an empty list would switch every symbol off
      return Array.isArray(edited.relatedSymbols)
        ? { ...who, relatedSymbols: edited.relatedSymbols.map(({ id }) => ({ id })) }
        : who
    case "bedtime":
      return { ...who, trackSleepingTime: edited.trackSleepingTime === true }
    case "advanced-charting":
      return { ...who, advancedCharting: edited.advancedCharting === true }
    case "electric-sheep":
      return consentClicked
        ? {
            ...who,
            electricSheep: edited.electricSheep === true,
            electricSheepConsent: CONSENT_VERSION,
          }
        : who
  }
}
