import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import { bodyText, launchBrowser, login, newPage, setCheckboxSetting } from "./helpers"

// The dev server must run with BOTH ELECTRIC_SHEEP_STUB=1 (no real API call is made) and
// ELECTRIC_SHEEP_DAILY_LIMIT=1000 (placeholder readings still count against the 20-a-day
// limiter, and repeated e2e runs would exhaust it).
// Whatever state the local DB is in, the original settings are restored afterwards.
describe("electric sheep", () => {
  let browser: Browser
  let page: Page
  let sheepBefore: boolean | undefined
  let chartingBefore: boolean | undefined

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
  })
  afterAll(async () => {
    if (sheepBefore !== undefined) {
      await setCheckboxSetting(page, "electric-sheep", sheepBefore)
    }
    if (chartingBefore !== undefined) {
      await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    }
    await browser?.close()
  })

  it("the opt-in can be ticked and survives a reload", async () => {
    sheepBefore = await setCheckboxSetting(page, "electric-sheep", true)
    expect(await setCheckboxSetting(page, "electric-sheep")).toBe(true)
    expect(await bodyText(page)).toContain("Electric sheep")
  })

  it("saving another card leaves the opt-in ticked", async () => {
    // every card submits the whole user row: a form missing the field would switch it off
    await setCheckboxSetting(page, "electric-sheep", true)
    chartingBefore = await setCheckboxSetting(page, "advanced-charting")
    await setCheckboxSetting(page, "advanced-charting", !chartingBefore)
    await setCheckboxSetting(page, "advanced-charting", chartingBefore)
    expect(await setCheckboxSetting(page, "electric-sheep")).toBe(true)
  })
})
