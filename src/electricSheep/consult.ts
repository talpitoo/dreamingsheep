import { refund, reserve, type Budget } from "./limiter"
import { askElectricSheep, cannedAnswer, type AskOptions, type SheepPrompt } from "./provider"

type Env = Record<string, string | undefined>

export type ConsultAnswer =
  | { ok: true; text: string; model: string }
  | { ok: false; reason: "limit" | "declined" | "unavailable" }

// Which of the day's two budgets an ask is counted on (a reading unless said otherwise), and
// what the provider is asked for beyond the prompt
export type ConsultOptions = AskOptions & { budget?: Budget }

/** Demo accounts never reach the model in production. */
export function isCanned(role: string, env: Env = process.env): boolean {
  return role === "DEMO" && env.NODE_ENV === "production"
}

// Not async on purpose: the canned check, the reservation and the call to `ask` all happen
// before the first await, so parallel consults cannot slip past the limit.
export function consult(
  who: { userId: number; role: string },
  prompt: SheepPrompt,
  deps: { ask?: typeof askElectricSheep; now?: () => Date; env?: Env } = {},
  options: ConsultOptions = {}
): Promise<ConsultAnswer> {
  const env = deps.env ?? process.env
  if (isCanned(who.role, env)) return Promise.resolve(cannedAnswer())
  const { budget = "reading", ...asked } = options
  const now = deps.now ?? (() => new Date())
  const reservedAt = now()
  if (!reserve(who.userId, reservedAt, env, budget)) {
    return Promise.resolve({ ok: false, reason: "limit" })
  }
  const ask = deps.ask ?? askElectricSheep
  return (async (): Promise<ConsultAnswer> => {
    try {
      const answer = await ask(prompt, undefined, asked)
      // a failed ask is not counted; its attempt stays spent (see limiter.ts)
      if (!answer.ok) refund(who.userId, reservedAt, budget)
      return answer
    } catch {
      refund(who.userId, reservedAt, budget)
      return { ok: false, reason: "unavailable" }
    }
  })()
}
