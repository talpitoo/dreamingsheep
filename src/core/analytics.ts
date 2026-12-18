// Google Analytics: the property the live site reports to, and where it may run.
export const GA_MEASUREMENT_ID = "G-Q5WD5QFH1P"

/**
 * Only the live site counts (maintainer, 2026-12-13): a dev server, a test run or a production
 * build on localhost sent page views to the live property. www redirects to the bare domain, so
 * one exact host is the whole list.
 */
export function analyticsAllowed(hostname: string): boolean {
  return hostname === "dreamingsheep.net"
}

/**
 * The steps counted in Google Analytics, and all a step may carry: its name and, for two of them,
 * one fixed value. Never what someone wrote, never who they are (maintainer, 2026-12-13; the
 * Privacy Policy's "Usage analytics" says so): a new step or value goes here and into that sentence.
 */
export type Feature = "bedtimes" | "advanced_charting" | "electric_sheep"
export type Step =
  | { name: "sign_up" }
  | { name: "dream_add" }
  | { name: "symbol_add" }
  | { name: "feature_on"; feature: Feature }
  | { name: "sheep_ask"; kind: "interpret" | "message" }
  | { name: "app_install" }

/** Counts a step on dreamingsheep.net; elsewhere, on the server or before GA loads, nothing. */
export function track(step: Step): void {
  if (typeof window === "undefined" || !analyticsAllowed(window.location.hostname)) return
  const gtag = (window as { gtag?: (...args: unknown[]) => void }).gtag
  if (typeof gtag !== "function") return
  const { name, ...value } = step
  gtag("event", name, value)
}

/**
 * The maintainer's own visits, marked so GA4's "Internal Traffic" data filter (it matches
 * `traffic_type` "internal") can tell them apart. The server says which account is one
 * (`getCurrentUser`'s `internal`, from GA_INTERNAL_ACCOUNTS: src/users/internalAccounts.ts);
 * nobody else's hits carry anything new.
 */
export function internalMark(internal: boolean | undefined): { traffic_type?: "internal" } {
  return internal === true ? { traffic_type: "internal" } : {}
}

/** Marks every hit that follows as internal, after a login on a page GA already started on. */
export function markInternal(internal: boolean | undefined): void {
  if (typeof window === "undefined" || !analyticsAllowed(window.location.hostname)) return
  const gtag = (window as { gtag?: (...args: unknown[]) => void }).gtag
  const mark = internalMark(internal)
  if (typeof gtag !== "function" || !mark.traffic_type) return
  gtag("set", mark)
}

// One value each step may carry, as `isStep` reads a stored one back
const VALUES: Record<Step["name"], [string, readonly string[]] | null> = {
  sign_up: null,
  dream_add: null,
  symbol_add: null,
  feature_on: ["feature", ["bedtimes", "advanced_charting", "electric_sheep"]],
  sheep_ask: ["kind", ["interpret", "message"]],
  app_install: null,
}

function isStep(value: unknown): value is Step {
  if (typeof value !== "object" || value === null) return false
  const { name, ...rest } = value as Record<string, unknown>
  if (typeof name !== "string" || !Object.prototype.hasOwnProperty.call(VALUES, name)) return false
  const allowed = VALUES[name as Step["name"]]
  const keys = Object.keys(rest)
  if (!allowed) return keys.length === 0
  return (
    keys.length === 1 && keys[0] === allowed[0] && allowed[1].includes(rest[allowed[0]] as string)
  )
}

/** Where a step waits for the next page: the tab's sessionStorage, and only for one page load. */
export const PENDING_KEY = "ds.analytics.pending"

function pendingSteps(storage: Storage): Step[] {
  try {
    const stored: unknown = JSON.parse(storage.getItem(PENDING_KEY) ?? "[]")
    return Array.isArray(stored) ? stored.filter(isStep) : []
  } catch {
    return []
  }
}

/**
 * Counts a step on the next page instead of this one, for a step the page leaves right after:
 * Settings reloads itself after a save. gtag holds a step about five seconds before sending it,
 * so sent here it would leave while the page unloads, which Chrome lets through and Firefox did
 * not (2026-12-13, feature_on). Kept in this tab only, on dreamingsheep.net only.
 */
export function trackOnNextPage(step: Step): void {
  if (typeof window === "undefined" || !analyticsAllowed(window.location.hostname)) return
  try {
    const storage = window.sessionStorage
    storage.setItem(PENDING_KEY, JSON.stringify([...pendingSteps(storage), step]))
  } catch {
    // a storage that cannot be used: the step is not counted, nothing else happens
  }
}

/** Sends the steps the page before left for this one (`trackOnNextPage`), once gtag is there. */
export function sendPending(): void {
  if (typeof window === "undefined" || !analyticsAllowed(window.location.hostname)) return
  if (typeof (window as { gtag?: unknown }).gtag !== "function") return
  try {
    const storage = window.sessionStorage
    const steps = pendingSteps(storage)
    storage.removeItem(PENDING_KEY)
    steps.forEach(track)
  } catch {
    // a storage that cannot be used holds nothing to send
  }
}

type Switches = { trackSleepingTime?: boolean; advancedCharting?: boolean; electricSheep?: boolean }
const FEATURES: [keyof Switches, Feature][] = [
  ["trackSleepingTime", "bedtimes"],
  ["advancedCharting", "advanced_charting"],
  ["electricSheep", "electric_sheep"],
]

/** The features a Settings save turned on: off (or never set) before, `true` in what was sent. */
export function featuresSwitchedOn(before: Switches | null | undefined, sent: Switches): Feature[] {
  return FEATURES.filter(([key]) => sent[key] === true && !before?.[key]).map(([, f]) => f)
}
