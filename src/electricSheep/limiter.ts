type Env = Record<string, string | undefined>

export const DEFAULT_DAILY_LIMIT = 20
// Every ask also takes one of `limit * ATTEMPTS_PER_READING` attempts a day, never given back:
// a failed ask can be billed (a cut-off answer, a refusal, a timeout) yet is not a reading.
export const ATTEMPTS_PER_READING = 3

// In memory, per server process: a restart forgets the counts (acceptable for a spend guard).
const used = new Map<number, { day: string; used: number; asked: number }>()

const dayOf = (now: Date) => now.toISOString().slice(0, 10)

export function dailyLimit(env: Env = process.env): number {
  const raw = env.ELECTRIC_SHEEP_DAILY_LIMIT
  return typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : DEFAULT_DAILY_LIMIT
}

/** Counts one reading and one attempt for this user's UTC day if there is room for both. */
export function reserve(userId: number, now: Date = new Date(), env: Env = process.env): boolean {
  const day = dayOf(now)
  const entry = used.get(userId)
  const today = entry && entry.day === day ? entry : { day, used: 0, asked: 0 }
  const limit = dailyLimit(env)
  if (today.used >= limit || today.asked >= limit * ATTEMPTS_PER_READING) return false
  used.set(userId, { day, used: today.used + 1, asked: today.asked + 1 })
  return true
}

/** Uncounts one reading (never the attempt), only within the same UTC day and never below zero. */
export function refund(userId: number, now: Date = new Date()): void {
  const entry = used.get(userId)
  if (entry && entry.day === dayOf(now) && entry.used > 0) entry.used -= 1
}

export function resetLimiter(): void {
  used.clear()
}
