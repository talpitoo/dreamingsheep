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
