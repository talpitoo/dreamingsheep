import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import { BASE, launchBrowser, newPage, sleep } from "./helpers"

// The pictures that float over the landing page's carousel (SwiperFloaters): decoration that
// follows its prev / next, over the devices from 900px up and over the phone's slides below 600px.
// The lists themselves (which pictures, where, how large) are src/core/components/floaters.ts and
// are free to change: nothing here names a picture.

// the pictures on screen, each with where it is
const onScreen = (tab: Page) =>
  tab.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-floater]")]
      .filter((frame) => getComputedStyle(frame).visibility === "visible")
      .map((frame) => `${frame.dataset.floater}@${frame.style.transform}`)
  )
// once they have come to rest: two looks, a moment apart, that see the same
const atRest = async (tab: Page) => {
  let before = await onScreen(tab)
  for (let attempt = 0; attempt < 40; attempt++) {
    await sleep(250)
    const now = await onScreen(tab)
    if (now.join() === before.join()) return now
    before = now
  }
  throw new Error("the floating pictures never came to rest")
}
const groupsOnScreen = (tab: Page) =>
  tab.evaluate(() => [
    ...new Set(
      [...document.querySelectorAll<HTMLElement>("[data-floater]")]
        .filter((frame) => getComputedStyle(frame).visibility === "visible")
        .map((frame) => frame.dataset.floaterGroup)
    ),
  ])

// the groups whose pictures are in the page: a picture is fetched once it is there
const groupsFetched = (tab: Page) =>
  tab.evaluate(() =>
    [
      ...new Set(
        [...document.querySelectorAll<HTMLElement>("[data-floater]")]
          .filter((frame) => frame.querySelector("img"))
          .map((frame) => frame.dataset.floaterGroup)
      ),
    ].sort()
  )

describe("the landing page's floating pictures", () => {
  let browser: Browser
  let page: Page
  // every picture's file that was asked for, by any page of this suite
  const fetched: string[] = []
  const watch = (tab: Page) =>
    tab.on("request", (request) => {
      if (request.resourceType() === "image") fetched.push(request.url())
    })
  // the cards without the sheep and the small sheep are the floating pictures' own: no other
  // part of the page has one
  const cards = () => fetched.filter((url) => /\/(card|small-sheep)-[a-z-]+\.[^/]*png/.test(url))

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser) // 1280 x 900
    watch(page)
    await page.goto(BASE, { waitUntil: "networkidle2" })
    await page.waitForSelector("[data-floaters]", { timeout: 30_000 })
  })
  afterAll(async () => {
    await browser?.close()
  })

  it("float in a band as wide as the window, and the page does not scroll sideways", async () => {
    const measured = await page.evaluate(() => {
      const band = document.querySelector("[data-floaters]")!.getBoundingClientRect()
      const devices = document.querySelector("[data-floaters]")!.parentElement!
      return {
        left: band.left,
        right: band.right,
        window: document.documentElement.clientWidth,
        devices: devices.getBoundingClientRect().width,
        scroll: document.documentElement.scrollWidth,
      }
    })
    expect(measured.left).toBeLessThanOrEqual(0.5)
    expect(measured.right).toBeGreaterThanOrEqual(measured.window - 0.5)
    // wider than the devices it lies over: the container does not hold it
    expect(measured.right - measured.left).toBeGreaterThan(measured.devices)
    expect(measured.scroll).toBeLessThanOrEqual(measured.window)
    expect(cards().length).toBeGreaterThan(0)
  })

  it("show the first group at rest, and only that one", async () => {
    expect((await atRest(page)).length).toBeGreaterThan(0)
    expect(await groupsOnScreen(page)).toEqual(["0"])
  })

  it("fetch only what is on screen: the first group's pictures, then the next one's on a click", async () => {
    await atRest(page)
    expect(await groupsFetched(page)).toEqual(["0"])
    await page.click(".swiper-button-next-custom")
    await atRest(page)
    expect(await groupsFetched(page)).toEqual(["0", "1"])
    // and they are kept: back to the first group, nothing new
    await page.click(".swiper-button-prev-custom")
    await atRest(page)
    expect(await groupsFetched(page)).toEqual(["0", "1"])
  })

  it("are decoration: hidden from screen readers, and a click goes through them", async () => {
    const band = await page.$eval("[data-floaters]", (element) => ({
      hidden: element.getAttribute("aria-hidden"),
      pointer: getComputedStyle(element).pointerEvents,
      alts: [...element.querySelectorAll("img")].map((image) => image.getAttribute("alt")),
    }))
    expect(band.hidden).toBe("true")
    expect(band.pointer).toBe("none")
    expect(band.alts.every((alt) => alt === "")).toBe(true)
  })

  it("follow the carousel: next brings the next group in, prev the first one back", async () => {
    const first = await atRest(page)
    await page.click(".swiper-button-next-custom")
    // on their way at once, not when the devices have arrived
    await sleep(150)
    expect((await onScreen(page)).join()).not.toBe(first.join())
    const second = await atRest(page)
    expect(await groupsOnScreen(page)).toEqual(["1"])
    expect(second.join()).not.toBe(first.join())

    await page.click(".swiper-button-prev-custom")
    expect((await atRest(page)).join()).toBe(first.join())
    expect(await groupsOnScreen(page)).toEqual(["0"])
  })

  it("go round: after as many clicks as there are groups, they are where they started", async () => {
    const first = await atRest(page)
    const groups = await page.evaluate(
      () =>
        new Set(
          [...document.querySelectorAll<HTMLElement>("[data-floater]")].map(
            (frame) => frame.dataset.floaterGroup
          )
        ).size
    )
    expect(groups).toBeGreaterThan(1)
    // backwards from the first group: the step that goes round comes first
    for (let click = 0; click < groups; click++) {
      await page.click(".swiper-button-prev-custom")
      await atRest(page)
      if (click === 0) expect(await groupsOnScreen(page)).toEqual([String(groups - 1)])
    }
    expect((await atRest(page)).join()).toBe(first.join())
  })

  it("jump instead of gliding for someone who asked for less motion", async () => {
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }])
    try {
      await atRest(page)
      await page.click(".swiper-button-next-custom")
      const atOnce = await onScreen(page)
      expect(await groupsOnScreen(page)).toEqual(["1"])
      await sleep(600)
      expect((await onScreen(page)).join()).toBe(atOnce.join())
      await page.click(".swiper-button-prev-custom")
      await sleep(600)
    } finally {
      await page.emulateMediaFeatures([])
    }
  })

  it("are not in the page between 600 and 899px, and none of their pictures is fetched there", async () => {
    const narrow = await browser.newPage()
    await narrow.setViewport({ width: 899, height: 900 })
    const before = cards().length
    watch(narrow)
    await narrow.goto(BASE, { waitUntil: "networkidle2" })
    await sleep(1500)
    // neither layer: the devices' starts at 900px, the phone carousel's ends at 599
    expect(await narrow.$("[data-floaters]")).toBeNull()
    expect(cards().length).toBe(before)

    // and they come when the window grows
    await narrow.setViewport({ width: 900, height: 900 })
    await narrow.waitForSelector("[data-floaters]", { timeout: 10_000 })
    await narrow.close()
  })
})

describe("the sheep floating over the phone's carousel", () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await page.setViewport({ width: 375, height: 812 })
    await page.goto(BASE, { waitUntil: "networkidle2" })
    await page.waitForSelector('[data-floaters="slides"]', { timeout: 30_000 })
    // the carousel near the middle of the window: the band is looked at from there
    await page.evaluate(() =>
      document.querySelector('[data-floaters="slides"]')!.scrollIntoView({ block: "center" })
    )
  })
  afterAll(async () => {
    await browser?.close()
  })

  it("float in a band as wide as the window, and the page does not scroll sideways", async () => {
    const measured = await page.evaluate(() => {
      const band = document.querySelector('[data-floaters="slides"]')!.getBoundingClientRect()
      return {
        left: band.left,
        right: band.right,
        window: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
        devices: document.querySelectorAll('[data-floaters="devices"]').length,
      }
    })
    expect(measured.left).toBeLessThanOrEqual(0.5)
    expect(measured.right).toBeGreaterThanOrEqual(measured.window - 0.5)
    expect(measured.scroll).toBeLessThanOrEqual(measured.window)
    // the devices' layer is not there on a phone
    expect(measured.devices).toBe(0)
  })

  it("show the first group at rest, only that one, and fetch only its pictures", async () => {
    expect((await atRest(page)).length).toBeGreaterThan(0)
    expect(await groupsOnScreen(page)).toEqual(["0"])
    expect(await groupsFetched(page)).toEqual(["0"])
  })

  it("follow the carousel: next brings the next group in, prev the first one back", async () => {
    const first = await atRest(page)
    await page.click(".swiper-button-next-slides")
    await sleep(150)
    expect((await onScreen(page)).join()).not.toBe(first.join())
    await atRest(page)
    expect(await groupsOnScreen(page)).toEqual(["1"])
    expect(await groupsFetched(page)).toEqual(["0", "1"])

    await page.click(".swiper-button-prev-slides")
    expect((await atRest(page)).join()).toBe(first.join())
    expect(await groupsOnScreen(page)).toEqual(["0"])
  })
})
