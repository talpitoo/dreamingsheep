import { useEffect, useState } from "react"

// The year the site was built, the same on the server and in the browser: next.config.js writes it
// into every page at build time, so a page rendered on the server hydrates without a mismatch.
// Outside a Next build (the unit tests) it is this year.
export const BUILD_YEAR = Number(process.env.BUILD_YEAR) || new Date().getFullYear()

export const copyrightLine = (year: number) => `© 2023-${year} dreamingsheep™`

/** The later of the two: the browser's clock moves the line on, a clock behind never moves it back. */
export const latestYear = (built: number, now: number) => Math.max(built, now)

/**
 * The year for the copyright line: the build's while the page hydrates, then the browser's when it
 * is later. On 1 January the footer of a page built the year before says the new year without a
 * release (maintainer, 2026-12-13: "we want it on the static SSR pages").
 */
export function useCopyrightYear(): number {
  const [year, setYear] = useState(BUILD_YEAR)
  useEffect(() => setYear(latestYear(BUILD_YEAR, new Date().getFullYear())), [])
  return year
}
