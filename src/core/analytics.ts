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
 * The steps counted in Google Analytics, and all a step may carry: its name and, for three of them,
 * one fixed value. Never what someone wrote, never who they are (maintainer, 2026-12-13; the
 * Privacy Policy's "Usage analytics" says so): a new step or value goes here and into that sentence.
 */
export type Feature = "bedtimes" | "advanced_charting" | "electric_sheep"
/** How a visitor came to the landing page's demo: its button, or the carousel moved by hand. */
export type DemoVia = "button" | "slides"
export type Step =
  | { name: "demo_look"; via: DemoVia }
  | { name: "sign_up" }
  | { name: "dream_add" }
  | { name: "symbol_add" }
  | { name: "feature_on"; feature: Feature }
  | { name: "sheep_ask"; kind: "interpret" | "message" }
  | { name: "app_install" }

/**
 * Counts a step on dreamingsheep.net; elsewhere, on the server or before GA loads, nothing. Says
 * whether the step was handed to GA.
 */
export function track(step: Step): boolean {
  if (typeof window === "undefined" || !analyticsAllowed(window.location.hostname)) return false
  const gtag = (window as { gtag?: (...args: unknown[]) => void }).gtag
  if (typeof gtag !== "function") return false
  const { name, ...value } = step
  gtag("event", name, value)
  return true
}

/**
 * A look at the landing page's demo (maintainer, 2026-12-24: whether a visitor looked at it says
 * more than sign-ups, which are rare), counted once for each way in for as long as the
 * returned function lives: one per page view, made when the page's component mounts. Ten slides
 * are one look. A look before GA has loaded is not sent, and does not use up the next one.
 */
export function demoLooks(): (via: DemoVia) => void {
  const counted = new Set<DemoVia>()
  return (via) => {
    if (counted.has(via)) return
    if (track({ name: "demo_look", via })) counted.add(via)
  }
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
