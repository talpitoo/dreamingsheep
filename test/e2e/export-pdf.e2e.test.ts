import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, HTTPRequest, Page } from "puppeteer"
import { BASE, clickButtonWithText, launchBrowser, login, newPage, sleep } from "./helpers"

// Settings, "Your data": the link makes the PDF and downloads it, at the click. Until 2026-12-24
// it opened a dialog with the whole journal in it, and only that dialog's own Download asked for
// the PDF: the charts are drawn in the browser, and the server prints the markup it is sent, so
// the dialog was where they were drawn. Which also made the PDF depend on the window it was made
// in (charts as wide as the dialog, a phone's a few pixels each). Now the pages are drawn where
// nobody sees them, at one width, and the link waits with an hourglass meanwhile.
//
// The first test lets the real endpoint answer (it starts a browser on the server); the others
// answer for it.
const ENDPOINT = "/api/settings/html-to-image"
const SORRY = "Sorry, the PDF could not be generated. Please try again."

describe("the journal as a PDF (Settings, Your data)", () => {
  let browser: Browser
  let page: Page
  // what the page sent to the endpoint, and the request itself, held until a test lets it go
  let held: HTTPRequest | undefined
  let alerts: string[] = []
  // the chart sizes of the desktop's PDF, for the phone's to be compared with
  let desktopCharts: string[] = []

  const sent = () => JSON.parse(held!.postData()!).html as string
  // the width and height each chart was drawn with, in the order of the page
  const charts = (html: string) =>
    [...html.matchAll(/<svg[^>]*?\swidth="(\d+)"[^>]*?\sheight="(\d+)"/g)].map(
      (match) => `${match[1]}x${match[2]}`
    )
  const link = () =>
    page.evaluate(() => {
      const button = [...document.querySelectorAll("button")].find(
        (candidate) => candidate.textContent?.trim() === "dreamjournal.pdf"
      )
      return {
        there: !!button,
        disabled: !!button?.disabled,
        hourglass: !!button?.querySelector('[data-testid="HourglassTopIcon"]'),
      }
    })
  const downloads = () =>
    page.evaluate(() => (window as unknown as { downloads: string[] }).downloads)

  async function openSettings() {
    held = undefined
    alerts = []
    await page.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll("button")].some(
          (candidate) => candidate.textContent?.trim() === "dreamjournal.pdf"
        ),
      { timeout: 60_000 }
    )
    await sleep(500)
  }

  async function until(what: string, check: () => boolean | Promise<boolean>, ms = 30_000) {
    const end = Date.now() + ms
    while (Date.now() < end) {
      if (await check()) return
      await sleep(100)
    }
    throw new Error(`Timed out waiting for ${what}`)
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    // a download is a click on a link with a file name: kept as a note instead, so a headless
    // browser has nothing to save
    await page.evaluateOnNewDocument(() => {
      const notes: string[] = []
      ;(window as unknown as { downloads: string[] }).downloads = notes
      const click = HTMLAnchorElement.prototype.click
      HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
        if (this.hasAttribute("download")) notes.push(this.download)
        else click.call(this)
      }
    })
    page.on("dialog", (dialog) => {
      alerts.push(dialog.message())
      void dialog.accept()
    })
    await login(page)
    await page.setRequestInterception(true)
    page.on("request", (request) => {
      if (request.url().includes(ENDPOINT)) held = request
      else void request.continue().catch(() => undefined)
    })
  })

  afterAll(async () => {
    await browser?.close()
  })

  it("is made at the click: no dialog, the link waits with an hourglass, a PDF comes down", async () => {
    await openSettings()
    expect(await link()).toEqual({ there: true, disabled: false, hourglass: false })

    await clickButtonWithText(page, "dreamjournal.pdf")
    await until("the journal to be sent", () => !!held)

    // nothing to look at and nothing more to press
    expect(await page.evaluate(() => !!document.querySelector('[role="dialog"]'))).toBe(false)
    expect(await link()).toEqual({ there: true, disabled: true, hourglass: true })
    // the pages are drawn off the screen, and the page did not grow sideways for them
    const drawn = await page.evaluate(() => {
      const pages = document.getElementById("pdf")!.getBoundingClientRect()
      return {
        offScreen: pages.right < 0,
        width: Math.round(pages.width),
        sideways: document.documentElement.scrollWidth > window.innerWidth,
      }
    })
    expect(drawn).toEqual({ offScreen: true, width: 1152, sideways: false })

    // the whole journal, with its six charts drawn
    const html = sent()
    expect(html).toContain("zhuangzi's dream journal")
    expect(html).toContain("The Butterfly Dream")
    desktopCharts = charts(html)
    expect(desktopCharts).toHaveLength(6)
    expect(Number(desktopCharts[0]!.split("x")[0])).toBeGreaterThan(400)

    // let the server print it
    const answer = page.waitForResponse((response) => response.url().includes(ENDPOINT), {
      timeout: 90_000,
    })
    await held!.continue()
    const response = await answer
    expect(response.status()).toBe(200)
    expect((await response.buffer()).subarray(0, 5).toString()).toBe("%PDF-")

    await until("the link to be free again", async () => !(await link()).disabled, 60_000)
    expect(await link()).toEqual({ there: true, disabled: false, hourglass: false })
    expect(await downloads()).toEqual(["dreamjournal.pdf"])
    // and the pages are gone from the page
    expect(await page.evaluate(() => !!document.getElementById("pdf"))).toBe(false)
  })

  it("is the same PDF from a phone: drawn for the page, not for the window", async () => {
    await page.setViewport({ width: 375, height: 800 })
    try {
      await openSettings()
      await clickButtonWithText(page, "dreamjournal.pdf")
      await until("the journal to be sent", () => !!held)

      expect(charts(sent())).toEqual(desktopCharts)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      ).toBe(false)

      await held!.respond({ status: 200, contentType: "application/pdf", body: "%PDF-1.4" })
      await until("the link to be free again", async () => !(await link()).disabled)
      expect(await downloads()).toEqual(["dreamjournal.pdf"])
    } finally {
      await page.setViewport({ width: 1280, height: 900 })
    }
  })

  it("says so when the PDF could not be made, and can be asked again", async () => {
    await openSettings()
    await clickButtonWithText(page, "dreamjournal.pdf")
    await until("the journal to be sent", () => !!held)
    await held!.respond({ status: 500, contentType: "text/plain", body: "no" })

    await until("the link to be free again", async () => !(await link()).disabled)
    expect(alerts).toEqual([SORRY])
    expect(await downloads()).toEqual([])
    expect(await link()).toEqual({ there: true, disabled: false, hourglass: false })

    // the same link, once more
    held = undefined
    await clickButtonWithText(page, "dreamjournal.pdf")
    await until("the journal to be sent again", () => !!held)
    await held!.respond({ status: 200, contentType: "application/pdf", body: "%PDF-1.4" })
    await until("the link to be free again", async () => !(await link()).disabled)
    expect(await downloads()).toEqual(["dreamjournal.pdf"])
    expect(alerts).toEqual([SORRY])
  })

  it("says so when the connection is gone, too", async () => {
    await openSettings()
    await clickButtonWithText(page, "dreamjournal.pdf")
    await until("the journal to be sent", () => !!held)
    await held!.abort("internetdisconnected")

    await until("the link to be free again", async () => !(await link()).disabled)
    expect(alerts).toEqual([SORRY])
    expect(await downloads()).toEqual([])
  })
})
