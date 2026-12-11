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

export const UpdateUser = z.object({
  id: z.number(),
  email: z.string().email(),
  username: z.string().refine(Boolean, "Required"),
  relatedSymbols: z.array(Symbol).optional(),
  trackSleepingTime: z.boolean().default(false),
  advancedCharting: z.boolean().default(false),
  // consent, so it never defaults: left out means "keep what is stored" (see updateUser)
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
