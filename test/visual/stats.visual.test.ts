import { expect, Page, test } from "@playwright/test"
import { prepare, shot } from "./helpers"

// Both opt-ins are on for the whole suite (global-setup.ts), so the stats page renders the advanced
// dashboard plus the sleep chart. The clock is frozen on the seed day and the range is forced to
// "all", so the same dreams feed the charts every run.
async function openStats(page: Page, { calendars = false } = {}) {
  await prepare(page)
  await page.addInitScript((calendars) => {
    window.sessionStorage.setItem("dreamingsheep.stats.range", "all")
    // each card's "calendar" checkbox, as the tab remembers it
    for (const chart of ["dream", "mood", "recall"])
      window.sessionStorage.setItem(`dreamingsheep.stats.calendar.${chart}`, String(calendars))
  }, calendars)
  await page.goto("/stats")
  await expect(page.locator(".chart-card svg").first()).toBeVisible({ timeout: 60_000 })
}

// the six-chart grid plus the from–to pickers of the "custom" range
test("stats-custom-range", async ({ page }) => {
  await openStats(page)
  await page.locator('.MuiToggleButtonGroup-root button[value="custom"]').click()
  await expect(page.locator(".MuiCollapse-entered").first()).toBeVisible()
  await shot(page, "stats-custom-range")
})

// the filter toggle is labelled "Filters" from sm up and shrinks to a bare Settings icon below it,
// so address it by what never changes
test("stats-filters-panel-open", async ({ page }) => {
  await openStats(page)
  await page.locator('button[aria-controls="advanced-stats-panel"]').click()
  await expect(page.locator("#advanced-stats-panel.MuiCollapse-entered")).toBeVisible()
  await shot(page, "stats-filters-panel-open")
})

// the dreams, mood and recall cards as calendars of squares: the demo journal as one row of weeks
// (it scrolls inside its card where it is wider, newest day in view)
test("stats-calendars", async ({ page }) => {
  await openStats(page, { calendars: true })
  for (const chart of ["dream", "mood", "recall"])
    await expect(page.locator(`[data-stat-calendar="${chart}"] [data-newest]`)).toBeVisible()
  await shot(page, "stats-calendars")
})
