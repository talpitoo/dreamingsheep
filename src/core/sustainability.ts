// The sustainability bar under the footer (maintainer, 2026-12-22: "plain dollars, a plain
// progress bar"): what dreamingsheep costs to run a month, and how much of it its patrons give,
// in whole US dollars. These two numbers are the whole editing interface: change them here, and
// the next release shows them. The costs are the server, the mail, the AI provider's monthly
// limit and the domains, rounded; the patrons are Patreon's monthly total.
export const MONTHLY_COSTS_USD = 75
export const MONTHLY_PATRONS_USD = 5

/** The bar's sentence: what the patrons cover of the month's costs. */
export function sustainabilityLine(patrons: number, costs: number): string {
  return `Patrons cover $${patrons} of the $${costs} a month dreamingsheep costs to run.`
}
