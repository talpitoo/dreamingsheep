import { refund, reserve } from "./limiter"
import { askElectricSheep, cannedAnswer, type SheepPrompt } from "./provider"

type Env = Record<string, string | undefined>

export type ConsultAnswer =
  | { ok: true; text: string; model: string }
  | { ok: false; reason: "limit" | "declined" | "unavailable" }

/** Demo accounts never reach the model in production. */
export function isCanned(role: string, env: Env = process.env): boolean {
  return role === "DEMO" && env.NODE_ENV === "production"
}

// Not async on purpose: the canned check, the reservation and the call to `ask` all happen
// before the first await, so parallel consults cannot slip past the limit.
export function consult(
  who: { userId: number; role: string },
  prompt: SheepPrompt,
  deps: { ask?: typeof askElectricSheep; now?: () => Date; env?: Env } = {}
): Promise<ConsultAnswer> {
  const env = deps.env ?? process.env
  if (isCanned(who.role, env)) return Promise.resolve(cannedAnswer())
  const now = deps.now ?? (() => new Date())
  const reservedAt = now()
  if (!reserve(who.userId, reservedAt, env)) return Promise.resolve({ ok: false, reason: "limit" })
  const ask = deps.ask ?? askElectricSheep
  return (async (): Promise<ConsultAnswer> => {
    try {
      const answer = await ask(prompt)
      // a failed ask is not a reading; its attempt stays spent (see limiter.ts)
      if (!answer.ok) refund(who.userId, reservedAt)
      return answer
    } catch {
      refund(who.userId, reservedAt)
      return { ok: false, reason: "unavailable" }
    }
  })()
}
