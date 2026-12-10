type Env = Record<string, string | undefined>

// Two budgets a day, counted apart: readings (a dream or a symbol sent by its speech bubble
// button) and typed messages. Running out of one leaves the other alone.
export type Budget = "reading" | "message"

export const DEFAULT_DAILY_LIMIT = 20
export const DEFAULT_DAILY_MESSAGES = 50
// Every ask also takes one of `limit * ATTEMPTS_PER_READING` attempts a day, never given back:
// a failed ask can be billed (a cut-off answer, a refusal, a timeout) yet is not a reading.
// The same factor holds for typed messages.
export const ATTEMPTS_PER_READING = 3

const BUDGETS: Record<Budget, { variable: string; fallback: number }> = {
  reading: { variable: "ELECTRIC_SHEEP_DAILY_LIMIT", fallback: DEFAULT_DAILY_LIMIT },
  message: { variable: "ELECTRIC_SHEEP_DAILY_MESSAGES", fallback: DEFAULT_DAILY_MESSAGES },
}

// In memory, per server process: a restart forgets the counts (acceptable for a spend guard).
type Count = { day: string; used: number; asked: number }
const used: Record<Budget, Map<number, Count>> = { reading: new Map(), message: new Map() }

const dayOf = (now: Date) => now.toISOString().slice(0, 10)

export function dailyLimit(env: Env = process.env, budget: Budget = "reading"): number {
  const { variable, fallback } = BUDGETS[budget]
  const raw = env[variable]
  return typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : fallback
}

/** Counts one ask and one attempt on this user's UTC day if that budget has room for both. */
export function reserve(
  userId: number,
  now: Date = new Date(),
  env: Env = process.env,
  budget: Budget = "reading"
): boolean {
  const day = dayOf(now)
  const entry = used[budget].get(userId)
  const today = entry && entry.day === day ? entry : { day, used: 0, asked: 0 }
  const limit = dailyLimit(env, budget)
  if (today.used >= limit || today.asked >= limit * ATTEMPTS_PER_READING) return false
  used[budget].set(userId, { day, used: today.used + 1, asked: today.asked + 1 })
  return true
}

/** Uncounts one ask (never the attempt), only within the same UTC day and never below zero. */
export function refund(userId: number, now: Date = new Date(), budget: Budget = "reading"): void {
  const entry = used[budget].get(userId)
  if (entry && entry.day === dayOf(now) && entry.used > 0) entry.used -= 1
}

export function resetLimiter(): void {
  used.reading.clear()
  used.message.clear()
}
