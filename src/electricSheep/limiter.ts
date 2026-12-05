type Env = Record<string, string | undefined>

export const DEFAULT_DAILY_LIMIT = 20

// In memory, per server process: a restart forgets the counts (acceptable for a spend guard).
const used = new Map<number, { day: string; used: number }>()

const dayOf = (now: Date) => now.toISOString().slice(0, 10)

export function dailyLimit(env: Env = process.env): number {
  const raw = env.ELECTRIC_SHEEP_DAILY_LIMIT
  return typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : DEFAULT_DAILY_LIMIT
}

/** Counts one reading for this user's UTC day if there is room. */
export function reserve(userId: number, now: Date = new Date(), env: Env = process.env): boolean {
  const day = dayOf(now)
  const entry = used.get(userId)
  const current = entry && entry.day === day ? entry.used : 0
  if (current >= dailyLimit(env)) return false
  used.set(userId, { day, used: current + 1 })
  return true
}

/** Uncounts one reading, only within the same UTC day and never below zero. */
export function refund(userId: number, now: Date = new Date()): void {
  const entry = used.get(userId)
  if (entry && entry.day === dayOf(now) && entry.used > 0) entry.used -= 1
}

export function resetLimiter(): void {
  used.clear()
}
