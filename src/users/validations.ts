import { z } from "zod"
import { CONSENT_VERSION } from "src/electricSheep/copy"

const Symbol = z.object({
  id: z.number(),
  // code: z.string(),
  // name: z.string(),
  // description: z.string(),
  // picture: z.string().nullable(),
  // icon: z.string().nullable(),
  // builtIn: z.boolean(),
})

// No email: the address is the account (confirmed by mail at signup, a disabled field in
// Settings), and `updateUser` has none to write. One in a request is dropped like any other
// unknown field: a tab loaded before 2026-12-19 still sends its address with every save.
export const UpdateUser = z.object({
  id: z.number(),
  // A Settings card sends its own fields only (settingsPayload.ts): whatever a request leaves
  // out, of the five below, keeps what is stored. The two switches defaulted to false until
  // 2026-12-19, so a save that did not name them switched them off; the username was asked of
  // every save, so every card sent the one its tab knew. A name that is sent cannot be empty.
  username: z.string().refine(Boolean, "Required").optional(),
  relatedSymbols: z.array(Symbol).optional(),
  trackSleepingTime: z.boolean().optional(),
  advancedCharting: z.boolean().optional(),
  // consent, so it never defaulted: left out means "keep what is stored" (see updateUser)
  electricSheep: z.boolean().optional(),
  // the wording a tick was given under (CONSENT_VERSION, as the tab that sends it knows it)
  electricSheepConsent: z.number().int().optional(),
})

// The opt-in as `updateUser` stores it. A tick counts only with the wording it was given under:
// a tab left open through a release still shows the old label (and a build before this rule
// names none), so its tick is left out and what is stored stays. Switching off always counts,
// and a save that does not carry the field keeps what is stored.
export function optInToStore(input: {
  electricSheep?: boolean
  electricSheepConsent?: number
}): boolean | undefined {
  if (input.electricSheep !== true) return input.electricSheep
  return input.electricSheepConsent === CONSENT_VERSION ? true : undefined
}
