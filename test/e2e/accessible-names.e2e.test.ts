import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import { BASE, launchBrowser, login, newPage, rpc, sleep } from "./helpers"

// Every button and link says what it does. An icon alone needs a name of its own: an icon button
// is a `LabeledIconButton` (aria-label + tooltip), an icon-only toggle gets a `title` in its icon
// list (`MOOD_ICONS`). Visible text, aria-label(ledby), an image's alt or a title all count.
function namelessControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const nameOf = (el: Element) => {
      const label = el.getAttribute("aria-label")
      if (label) return label
      const by = el.getAttribute("aria-labelledby")
      if (by)
        return by
          .split(" ")
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" ")
          .trim()
      const text = ((el as HTMLElement).innerText || el.textContent || "").trim()
      if (text) return text
      return (
        el.querySelector("img[alt]:not([alt=''])")?.getAttribute("alt") ||
        el.getAttribute("title") ||
        ""
      )
    }
    return [...document.querySelectorAll("button, [role=button], a[href]")]
      .filter((el) => !el.closest("nextjs-portal") && el.getClientRects().length > 0)
      .filter((el) => !nameOf(el))
      .map((el) => el.outerHTML.replace(/\s+/g, " ").slice(0, 160))
  })
}

describe("accessible names", () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
  })
  afterAll(async () => {
    await browser?.close()
  })

  async function expectAllNamed(path: string) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
    await sleep(1500)
    expect(await namelessControls(page)).toEqual([])
  }

  it("the dreams page, on a day with a dream", async () => {
    const { result } = await rpc(page, "getDreams", { take: 1, orderBy: { dreamAt: "desc" } })
    const dreamAt = result?.dreams?.[0]?.dreamAt
    const day = dreamAt ? new Date(dreamAt).toISOString().slice(0, 10) : ""
    await expectAllNamed(day ? `/dreams?date=${day}` : "/dreams")
  })

  // the mood toggles sit in the collapsed filters, mounted all along
  it("the search page, with its results and filters", () => expectAllNamed("/search"))

  it("the symbols page", () => expectAllNamed("/symbols"))

  it("the stats page", () => expectAllNamed("/stats"))

  it("the settings page", () => expectAllNamed("/settings"))
})
