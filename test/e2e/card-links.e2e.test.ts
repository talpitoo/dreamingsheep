import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, Page } from "puppeteer"
import {
  BASE,
  clickButtonWithText,
  launchBrowser,
  login,
  newPage,
  rpc,
  setCheckboxSetting,
  sleep,
  submitForm,
  waitForText,
} from "./helpers"
import { SETTINGS_HELP } from "src/electricSheep/copy"
import { tipText } from "src/electricSheep/tips"

// A link to a card is `?id=<card>`: the card is scrolled to and shown in the expanded state (as
// wide as a card in edit mode, still grey), never opened for editing. "… more" expands a card the
// same way, and only one card of a page is expanded at a time: in a list the one the electric
// sheep stands on, which a link or "… more" moves. "less" folds that card's text and nothing
// else: the sheep stays where it is, and so does the card's name in the address.
const EXPANDED = "[data-card-expanded]"
const MORE = "[data-card-more]"
const LONG = "a corridor of doors, each one ajar, and behind every door another corridor. ".repeat(
  8
)

function countOf(page: Page, selector: string): Promise<number> {
  return page.evaluate((selector) => document.querySelectorAll(selector).length, selector)
}

/** The card (its expanded wrapper included) whose text contains `text`, described. */
function cardWith(page: Page, text: string) {
  return page.evaluate((text) => {
    const card = [...document.querySelectorAll<HTMLElement>(".MuiCard-root")].find((candidate) =>
      candidate.textContent?.includes(text)
    )
    if (!card) return null
    const box = card.getBoundingClientRect()
    return {
      expanded: !!card.closest("[data-card-expanded]"),
      wide: card.className.includes("-mx-4"),
      grey: card.className.includes("bg-mui-secondary-light"),
      form: !!card.querySelector("form"),
      left: Math.round(box.left),
      width: Math.round(box.width),
      clamped: !!card.querySelector(".line-clamp"),
      inView: box.top >= 0 && box.top < window.innerHeight,
      text: card.textContent ?? "",
    }
  }, text)
}

/** The text of the card the electric sheep stands on (md up), or null when there is no sheep. */
function sheepCardText(page: Page): Promise<string | null> {
  return page.evaluate(
    () =>
      document.querySelector('[data-electric-sheep="standing"]')?.closest(".relative")
        ?.textContent ?? null
  )
}

const WHITE = "rgb(255, 255, 255)"
const STANDING = '[data-electric-sheep="standing"]'

/** A list's cards in order (the sheep's bubble is drawn as a card too: not one of them). */
function listCards(page: Page) {
  return page.evaluate(
    (white, standing) =>
      [...document.querySelectorAll<HTMLElement>("div.relative > .MuiCard-root")]
        .filter((card) => !card.closest("[data-sheep-bubble]"))
        .map((card) => ({
          wide: card.className.includes("-mx-4"),
          white: getComputedStyle(card).backgroundColor === white,
          form: !!card.querySelector("form"),
          sheep: !!card.parentElement?.querySelector(standing),
        })),
    WHITE,
    STANDING
  )
}

async function clickInCard(page: Page, text: string, selector: string) {
  const clicked = await page.evaluate(
    (text, selector) => {
      const card = [...document.querySelectorAll(".MuiCard-root")].find((candidate) =>
        candidate.textContent?.includes(text)
      )
      const target = card?.querySelector(selector) as HTMLElement | null
      target?.click()
      return !!target
    },
    text,
    selector
  )
  if (!clicked) throw new Error(`no ${selector} in a card containing "${text}"`)
}

describe("card links", () => {
  const run = `e2e-sheep-link-${Date.now()}`
  const FIRST = `${run} first`
  const SECOND = `${run} second`
  const SYMBOL = `${run}-symbol`
  let browser: Browser
  let page: Page
  let day: { noon: Date; param: string }
  let firstId: number
  let symbolId: number
  let builtInId: number
  const dreamIds: number[] = []
  const errors: string[] = []

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    page.on("pageerror", (error) => errors.push(String(error)))
    await login(page)
    // a day of its own, far from anyone's dreams
    for (let offset = 0; offset < 120 && !day; offset++) {
      const from = new Date(2018, 2, 10 + offset)
      const to = new Date(2018, 2, 11 + offset)
      const found = await rpc(page, "getDreams", {
        where: { dreamAt: { gte: from.toISOString(), lt: to.toISOString() } },
        skip: 0,
        take: 1,
      })
      if (found.status !== 200) throw new Error(`getDreams: ${found.status}`)
      if (found.result.count === 0) {
        const two = (n: number) => String(n).padStart(2, "0")
        day = {
          noon: new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12),
          param: `${from.getFullYear()}-${two(from.getMonth() + 1)}-${two(from.getDate())}`,
        }
      }
    }
    const symbol = await rpc(page, "createSymbol", {
      name: SYMBOL,
      code: SYMBOL,
      description: `a note about ${SYMBOL} that is long enough to be cut on one line. `.repeat(4),
    })
    if (symbol.status !== 200) throw new Error(`createSymbol: ${symbol.status}`)
    symbolId = symbol.result.id
    for (const [title, symbols] of [
      [FIRST, [{ id: symbolId, name: SYMBOL, code: SYMBOL }]],
      [SECOND, []],
    ] as const) {
      const dream = await rpc(page, "createDream", {
        dreamAt: day.noon.toISOString(),
        title,
        description: LONG,
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
        symbols,
      })
      if (dream.status !== 200) throw new Error(`createDream: ${dream.status}`)
      dreamIds.push(dream.result.id)
    }
    firstId = dreamIds[0]!
    const builtIn = await rpc(page, "getSymbols", { where: { builtIn: true }, take: 1 })
    builtInId = builtIn.result.symbols[0].id
  })
  afterAll(async () => {
    if (page) {
      for (const id of dreamIds) await rpc(page, "deleteDream", { id })
      if (symbolId) await rpc(page, "deleteSymbol", { id: symbolId })
    }
    await browser?.close()
  })

  it("a dream link arrives expanded, grey, and not in edit mode", async () => {
    await page.goto(`${BASE}/dreams?date=${day.param}&id=${firstId}`, { waitUntil: "networkidle2" })
    await waitForText(page, FIRST)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    const card = (await cardWith(page, FIRST))!
    expect(card.expanded).toBe(true)
    expect(card.wide).toBe(true)
    expect(card.grey).toBe(true)
    expect(card.form).toBe(false)
    // the other card of the day is as it always was
    const other = (await cardWith(page, SECOND))!
    expect(other.expanded).toBe(false)
    expect(other.wide).toBe(false)
    expect(await countOf(page, EXPANDED)).toBe(1)
  })

  it("the pencil then swaps the text for the form without moving the card", async () => {
    await sleep(600) // the margin transition has ended
    const before = (await cardWith(page, FIRST))!
    await clickInCard(page, FIRST, 'button[aria-label="edit dream"]')
    await page.waitForSelector(`form[id="update-dream_${firstId}"]`, { timeout: 10_000 })
    await sleep(600)
    const editing = await page.evaluate((formId) => {
      const card = document.getElementById(formId)!.closest<HTMLElement>(".MuiCard-root")!
      const box = card.getBoundingClientRect()
      return {
        left: Math.round(box.left),
        width: Math.round(box.width),
        grey: card.className.includes("bg-mui-secondary-light"),
      }
    }, `update-dream_${firstId}`)
    expect(editing.left).toBe(before.left)
    expect(editing.width).toBe(before.width)
    // white is for edit mode only
    expect(editing.grey).toBe(false)
  })

  it("a symbol link arrives expanded and lists its dreams, without its form", async () => {
    await page.goto(`${BASE}/symbols?id=${symbolId}`, { waitUntil: "networkidle2" })
    await waitForText(page, SYMBOL)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(500)
    const card = (await cardWith(page, SYMBOL))!
    expect(card.expanded).toBe(true)
    expect(card.wide).toBe(true)
    expect(card.grey).toBe(true)
    expect(card.form).toBe(false)
    expect(card.text).toContain("1 occurrence")
    expect(card.text).toContain(FIRST)
    expect(await countOf(page, `${EXPANDED} a[href*="/dreams?date=${day.param}"]`)).toBe(1)
    expect(await countOf(page, EXPANDED)).toBe(1)
  })

  it("a built-in symbol's link does the same", async () => {
    await page.goto(`${BASE}/symbols?id=${builtInId}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    expect(await countOf(page, EXPANDED)).toBe(1)
    expect(await countOf(page, `${EXPANDED} form`)).toBe(0)
    expect(await page.$eval(`${EXPANDED} .MuiCard-root`, (card) => card.textContent ?? "")).toMatch(
      /\d+ occurrences?/
    )
  })

  // "less" ends the text that "… more" brought, as "… more" ends the note's one line (maintainer,
  // 2026-12-10: "concatenated just like the more link, so not in the footer"): after the last
  // word of the whole note, in the note's colour; after the last of its dreams when the symbol
  // has no note. Never down in the row of the card's buttons.
  it("a symbol's less ends its note, or its dreams when it has no note, and is never in the footer row", async () => {
    const NOTE = `a note about ${run} that takes more than one line of its card to say. `.repeat(3)
    const made: { id: number; name: string; code: string }[] = []
    let dreamId: number | undefined
    // the "less" of the card a link names: that is the sheep's card, and it folds like any other
    async function lessOn(id: number) {
      await page.goto(`${BASE}/symbols?id=${id}`, { waitUntil: "networkidle2" })
      await page.waitForSelector(EXPANDED, { timeout: 10_000 })
      await sleep(500)
      return page.evaluate((expandedCard) => {
        const card = document.querySelector(`${expandedCard} .MuiCard-root`)
        const all = [...(card?.querySelectorAll<HTMLElement>("[data-card-more]") ?? [])]
        const less = all.find((button) => button.textContent === "less")
        if (!card || !less) return null
        const note = less.closest<HTMLElement>(".pre-wrap")
        const links = [...card.querySelectorAll('.MuiCardContent-root a[href*="/dreams?date="]')]
        const lastDream = links[links.length - 1]
        return {
          buttons: all.length,
          inFooter: !!less.closest(".MuiCardActions-root"),
          inNote: !!note,
          noteText: note?.textContent ?? null,
          sameColour: !!note && getComputedStyle(note).color === getComputedStyle(less).color,
          afterLastDream:
            !!lastDream &&
            !!(lastDream.compareDocumentPosition(less) & Node.DOCUMENT_POSITION_FOLLOWING) &&
            !!less.closest(".MuiCardContent-root"),
          // on the line of the dream it follows, not on one of its own
          onLastDreamsLine:
            !!lastDream &&
            Math.abs(
              lastDream.getBoundingClientRect().bottom - less.getBoundingClientRect().bottom
            ) < 8,
        }
      }, EXPANDED)
    }
    try {
      for (const [name, description] of [
        ["noted", NOTE],
        ["bare", undefined],
      ] as const) {
        const code = `${run}-${name}`
        const symbol = await rpc(page, "createSymbol", { name: code, code, description })
        if (symbol.status !== 200) throw new Error(`createSymbol: ${symbol.status}`)
        made.push({ id: symbol.result.id, name: code, code })
      }
      // one dream on both: a symbol without a note has a "more" only through its dreams
      const dream = await rpc(page, "createDream", {
        dreamAt: new Date(2017, 0, 15, 12).toISOString(),
        title: `${run} third`,
        description: LONG,
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
        symbols: made,
      })
      if (dream.status !== 200) throw new Error(`createDream: ${dream.status}`)
      dreamId = dream.result.id

      const noted = await lessOn(made[0]!.id)
      expect(noted).not.toBeNull()
      expect(noted!.inFooter).toBe(false)
      expect(noted!.inNote).toBe(true)
      // the last word of the whole note, then "less"
      expect(noted!.noteText).toBe(`${NOTE} less`)
      expect(noted!.sameColour).toBe(true)
      expect(noted!.buttons).toBe(1)
      // and it folds the card it is on, and nothing else: the address still names the card, and
      // the sheep that came with the link stays on it
      await page.evaluate((expandedCard) => {
        document.querySelector<HTMLElement>(`${expandedCard} [data-card-more]`)?.click()
      }, EXPANDED)
      await page.waitForFunction(
        (expandedCard) => !document.querySelector(expandedCard),
        { timeout: 10_000 },
        EXPANDED
      )
      await sleep(500)
      expect(new URL(page.url()).searchParams.get("id")).toBe(String(made[0]!.id))
      expect(await sheepCardText(page)).toContain(made[0]!.name)
      const folded = (await cardWith(page, made[0]!.name))!
      expect(folded.text).not.toContain(`${NOTE} less`)
      expect(folded.text).toContain("more")

      const bare = await lessOn(made[1]!.id)
      expect(bare).not.toBeNull()
      expect(bare!.inFooter).toBe(false)
      expect(bare!.afterLastDream).toBe(true)
      expect(bare!.onLastDreamsLine).toBe(true)
      expect(bare!.buttons).toBe(1)
    } finally {
      if (dreamId) await rpc(page, "deleteDream", { id: dreamId })
      for (const symbol of made) await rpc(page, "deleteSymbol", { id: symbol.id })
    }
  })

  // Both pages correct their own address on arrival (the page of the list a symbol is on, today's
  // date). In place: a correction that added a step to the history sent Back straight into it
  // again, and there was no way out of the page.
  it("the browser's Back leaves a symbol's card that a link opened", async () => {
    const from = `/dreams?date=${day.param}&id=${firstId}`
    await page.goto(`${BASE}${from}`, { waitUntil: "networkidle2" })
    await waitForText(page, FIRST)
    await clickInCard(page, FIRST, `a[href="/symbols?id=${symbolId}"]`)
    await page.waitForFunction(
      () => window.location.pathname === "/symbols" && window.location.search.includes("page="),
      { timeout: 30_000 }
    )
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await page.goBack()
    await sleep(2500)
    expect(await page.evaluate(() => window.location.pathname + window.location.search)).toBe(from)
  })

  it("the browser's Back leaves the dreams page that was opened without a date", async () => {
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await page.waitForSelector('a[href="/dreams"]', { timeout: 30_000 })
    await sleep(500)
    await page.evaluate(() => {
      const link = [...document.querySelectorAll<HTMLElement>('a[href="/dreams"]')].find(
        (candidate) => candidate.getBoundingClientRect().width > 0
      )
      link?.click()
    })
    await page.waitForFunction(
      () => window.location.pathname === "/dreams" && window.location.search.includes("date="),
      { timeout: 30_000 }
    )
    await sleep(1000)
    await page.goBack()
    await sleep(2500)
    expect(await page.evaluate(() => window.location.pathname)).toBe("/faq")
  })

  // In a list the sheep's card is the expanded one, so one card is expanded before anything is
  // clicked: the one the sheep rests on. "… more" on another card brings the sheep there, and
  // "less" folds a card's text without sending the sheep anywhere (maintainer, 2026-12-10: "the
  // sheep + bubble would stay attached to the card regardless if it is folded or not").
  it("more on a search result shows the whole dream and brings the sheep, the card it left folds, and less folds the text only", async () => {
    const lessIn = (text: string) =>
      page.evaluate(
        (text, more) => {
          const card = [...document.querySelectorAll(".MuiCard-root")].find((candidate) =>
            candidate.textContent?.includes(text)
          )
          return card?.querySelector(more)?.textContent ?? null
        },
        text,
        MORE
      )
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await waitForText(page, SECOND)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(500)
    expect(await countOf(page, EXPANDED)).toBe(1)
    const firstRests = (await cardWith(page, FIRST))!.expanded
    const [rests, other] = firstRests ? [FIRST, SECOND] : [SECOND, FIRST]
    const [restsId, otherId] = firstRests
      ? [dreamIds[0]!, dreamIds[1]!]
      : [dreamIds[1]!, dreamIds[0]!]
    const resting = (await cardWith(page, rests))!
    expect(resting.clamped).toBe(false)
    expect(resting.form).toBe(false)
    // a text longer than three lines can be folded where the sheep rests too
    expect(await lessIn(rests)).toBe("less")
    expect(page.url()).not.toContain("id=")
    expect((await cardWith(page, other))!.clamped).toBe(true)

    await clickInCard(page, other, MORE)
    await page.waitForFunction(() => window.location.search.includes("id="), { timeout: 10_000 })
    await sleep(500)
    let card = (await cardWith(page, other))!
    expect(card.expanded).toBe(true)
    expect(card.clamped).toBe(false)
    expect(card.form).toBe(false)
    // the address names it, without a step in the history
    expect(page.url()).toContain(`id=${otherId}`)
    // only one card is expanded: the one the sheep rested on is folded again
    card = (await cardWith(page, rests))!
    expect(card.expanded).toBe(false)
    expect(card.clamped).toBe(true)
    expect(await countOf(page, EXPANDED)).toBe(1)
    expect(await sheepCardText(page)).toContain(other)

    // more on the folded one brings the sheep back to it, by its name in the address
    await clickInCard(page, rests, MORE)
    await page.waitForFunction(
      (id) => new URL(location.href).searchParams.get("id") === id,
      { timeout: 10_000 },
      String(restsId)
    )
    await sleep(500)
    expect((await cardWith(page, rests))!.expanded).toBe(true)
    expect((await cardWith(page, other))!.expanded).toBe(false)
    expect(await lessIn(rests)).toBe("less")
    expect(await countOf(page, EXPANDED)).toBe(1)
    expect(await sheepCardText(page)).toContain(rests)

    // "less" folds the other one's text and nothing else: its name stays in the address, the
    // sheep stays on it, and no other card unfolds in its place
    await clickInCard(page, other, MORE)
    await sleep(500)
    expect((await cardWith(page, other))!.expanded).toBe(true)
    expect(await lessIn(other)).toBe("less")
    const wide = (await cardWith(page, other))!.width
    await clickInCard(page, other, MORE)
    await page.waitForFunction(
      (expandedCard) => !document.querySelector(expandedCard),
      { timeout: 10_000 },
      EXPANDED
    )
    await sleep(600)
    expect(page.url()).toContain(`id=${otherId}`)
    card = (await cardWith(page, other))!
    expect(card.expanded).toBe(false)
    expect(card.clamped).toBe(true)
    // folded, the sheep's card is as wide as it was: only its text is cut
    expect(card.width).toBe(wide)
    expect((await cardWith(page, rests))!.expanded).toBe(false)
    expect(await sheepCardText(page)).toContain(other)
    // and its "… more" unfolds it again, in place
    await clickInCard(page, other, MORE)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(500)
    expect((await cardWith(page, other))!.expanded).toBe(true)
    expect(page.url()).toContain(`id=${otherId}`)
    expect(await countOf(page, EXPANDED)).toBe(1)
  })

  // White is for edit mode only (maintainer, 2026-12-11): whatever makes a card wide (the sheep
  // resting on it, its speech bubble button, its "… more", a link) leaves it on the cards' grey.
  // And the pencil brings the sheep as those do: the card that was edited stays the wide one.
  it("a dream's pencil names it and brings the sheep: white while edited, grey and still wide after Cancel", async () => {
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await waitForText(page, SECOND)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(600)
    const resting = await listCards(page)
    expect(resting).toHaveLength(2)
    const rests = resting.findIndex((card) => card.sheep)
    const other = 1 - rests
    expect(resting[rests]).toEqual({ wide: true, white: false, form: false, sheep: true })
    expect(resting[other]).toEqual({ wide: false, white: false, form: false, sheep: false })
    expect(page.url()).not.toContain("id=")

    await page.evaluate((other) => {
      const cards = [...document.querySelectorAll("div.relative > .MuiCard-root")].filter(
        (card) => !card.closest("[data-sheep-bubble]")
      )
      cards[other]!.querySelector<HTMLElement>('button[aria-label="edit dream"]')!.click()
    }, other)
    await page.waitForFunction(() => new URL(location.href).searchParams.has("id"), {
      timeout: 10_000,
    })
    await sleep(700)
    let cards = await listCards(page)
    expect(cards[other]).toEqual({ wide: true, white: true, form: true, sheep: true })
    expect(cards[rests]).toEqual({ wide: false, white: false, form: false, sheep: false })
    // the card that is edited is the one the address names
    const named = new URL(page.url()).searchParams.get("id")
    expect(await page.$eval("div.relative form", (form) => form.id)).toBe(`update-dream_${named}`)

    await page.evaluate(() => {
      const cancel = [
        ...document.querySelectorAll<HTMLElement>("div.relative > .MuiCard-root button"),
      ].find((button) => button.textContent?.trim() === "Cancel")
      cancel?.click()
    })
    await sleep(700)
    cards = await listCards(page)
    expect(cards[other]).toEqual({ wide: true, white: false, form: false, sheep: true })
    expect(cards[rests]).toEqual({ wide: false, white: false, form: false, sheep: false })
    expect(new URL(page.url()).searchParams.get("id")).toBe(named)
    expect(errors).toEqual([])
  })

  it("a symbol's pencil does the same", async () => {
    // the page of the list the run's symbol is on, without a link: the sheep rests there
    await page.goto(`${BASE}/symbols?id=${symbolId}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    const listPage = new URL(page.url()).searchParams.get("page")
    await page.goto(`${BASE}/symbols${listPage ? `?page=${listPage}` : ""}`, {
      waitUntil: "networkidle2",
    })
    await waitForText(page, SYMBOL)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(600)
    const resting = await listCards(page)
    const rests = resting.findIndex((card) => card.sheep)
    expect(resting.filter((card) => card.wide)).toHaveLength(1)
    expect(resting[rests]).toEqual({ wide: true, white: false, form: false, sheep: true })
    // the pencil of a card the sheep does not rest on
    const other = await page.evaluate((standing) => {
      const cards = [...document.querySelectorAll("div.relative > .MuiCard-root")].filter(
        (card) => !card.closest("[data-sheep-bubble]")
      )
      const index = cards.findIndex(
        (card) =>
          !card.parentElement?.querySelector(standing) && !!card.querySelector(".lucidicon-pencil")
      )
      cards[index]?.querySelector(".lucidicon-pencil")?.closest<HTMLElement>("button")?.click()
      return index
    }, STANDING)
    expect(other).toBeGreaterThanOrEqual(0)
    await page.waitForFunction(() => new URL(location.href).searchParams.has("id"), {
      timeout: 10_000,
    })
    await sleep(700)
    let cards = await listCards(page)
    expect(cards[other]).toEqual({ wide: true, white: true, form: true, sheep: true })
    expect(cards[rests]).toEqual({ wide: false, white: false, form: false, sheep: false })
    await page.evaluate(() => {
      const cancel = [
        ...document.querySelectorAll<HTMLElement>("div.relative > .MuiCard-root button"),
      ].find((button) => button.textContent?.trim() === "Cancel")
      cancel?.click()
    })
    await sleep(700)
    cards = await listCards(page)
    expect(cards[other]).toEqual({ wide: true, white: false, form: false, sheep: true })
    expect(cards.filter((card) => card.wide)).toHaveLength(1)
    expect(errors).toEqual([])
  })

  // Each form by its own id: with bedtimes on, the day's bedtime form is the page's first form
  it("the new dream and the new symbol forms are wide and white", async () => {
    for (const [path, button, form] of [
      [`/dreams?date=${day.param}`, "New dream", "form#create-dream"],
      ["/symbols", "New symbol", "form#create-symbol"],
    ] as const) {
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
      await page.waitForSelector(EXPANDED, { timeout: 10_000 })
      await clickButtonWithText(page, button)
      await page.waitForSelector(form, { timeout: 10_000 })
      await sleep(600)
      const card = await page.evaluate(
        (form, white) => {
          const card = document.querySelector(form)!.closest<HTMLElement>(".MuiCard-root")!
          return {
            wide: card.className.includes("-mx-4"),
            white: getComputedStyle(card).backgroundColor === white,
          }
        },
        form,
        WHITE
      )
      expect(card, path).toEqual({ wide: true, white: true })
    }
  })

  // One card alone has nothing to stand out from: the card that says a list is empty keeps its
  // width with the sheep on it. Nor does anything expand on Stats (its own columns), on a blog
  // post (one card for the whole page) and on the logged-out home page.
  it("no card is wide where the page has one card, on Stats and on a blog post", async () => {
    for (const path of [
      "/dreams?date=1990-01-01",
      `/search?q=${encodeURIComponent(`${run} nothing like this`)}`,
      "/stats",
      "/blog/the-brainstorming",
    ]) {
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
      await page.waitForSelector("[data-sheep-tip]", { timeout: 30_000 })
      await sleep(600)
      expect(await countOf(page, EXPANDED), path).toBe(0)
      expect(await countOf(page, ".MuiCard-root.-mx-4, .MuiPaper-root.-mx-4"), path).toBe(0)
    }
  })

  // A link that names a card shows it whole. Also the card the sheep rested on, whose text
  // "less" folded before: the sheep keeps that card wide all along, so nothing but the link
  // itself says that it is to be read again.
  it("a link to the card the sheep rests on unfolds the text that less folded", async () => {
    const folded = () =>
      page.waitForFunction(
        (expandedCard) => !document.querySelector(expandedCard),
        { timeout: 10_000 },
        EXPANDED
      )
    const search = `/search?q=${encodeURIComponent(run)}`
    await page.goto(`${BASE}${search}`, { waitUntil: "networkidle2" })
    await waitForText(page, SECOND)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(500)
    const firstRests = (await cardWith(page, FIRST))!.expanded
    const [rests, restsId] = firstRests ? [FIRST, dreamIds[0]!] : [SECOND, dreamIds[1]!]
    // folded where the sheep rests: nothing names the card
    await clickInCard(page, rests, MORE)
    await folded()
    expect(page.url()).not.toContain("id=")
    expect((await cardWith(page, rests))!.clamped).toBe(true)
    // a link to it, without a load: the quick jump, a tip, an answer of the sheep's
    await page.evaluate((url) => (window as any).next.router.push(url), `${search}&id=${restsId}`)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(500)
    const card = (await cardWith(page, rests))!
    expect(card.expanded).toBe(true)
    expect(card.clamped).toBe(false)
    expect(await sheepCardText(page)).toContain(rests)
    // and its "less" still folds the text only: the link stays as it is, and so does the fold
    await clickInCard(page, rests, MORE)
    await folded()
    await sleep(500)
    expect(page.url()).toContain(`id=${restsId}`)
    expect((await cardWith(page, rests))!.clamped).toBe(true)
    expect(await sheepCardText(page)).toContain(rests)
  })

  // "… more" ends the text where the text ends (maintainer, 2026-12-10: "inline next to the last
  // word, just like less"): a third line that stops midway has it right after its last word, in
  // place of the cut's own ellipsis; only a third line that is full keeps it at the right edge.
  it("more follows the last word of a third line that ends midway, and a full line's right edge", async () => {
    const SHORT = `${run}-short`
    const made: number[] = []
    // where the folded cards' "… more" sit, against the text they end
    const mores = (text: string, lastWord: string | null) =>
      page.evaluate(
        (text, lastWord) =>
          [...document.querySelectorAll<HTMLElement>(".MuiCard-root")]
            .filter(
              (card) => card.textContent?.includes(text) && !card.closest("[data-card-expanded]")
            )
            .map((card) => {
              const more = card.querySelector<HTMLElement>("[data-card-more]")
              const paragraph = card.querySelector<HTMLElement>(".line-clamp")
              if (!more || !paragraph) return null
              const moreBox = more.getBoundingClientRect()
              const textBox = paragraph.getBoundingClientRect()
              // the last word of the third line, measured where it is drawn
              let word: DOMRect | null = null
              const node = paragraph.firstChild
              const at = lastWord ? node?.textContent?.indexOf(lastWord) ?? -1 : -1
              if (node && lastWord && at >= 0) {
                const range = document.createRange()
                range.setStart(node, at)
                range.setEnd(node, at + lastWord.length)
                word = range.getBoundingClientRect()
              }
              return {
                afterWord: word ? Math.round(moreBox.left - word.right) : null,
                onWordsLine: word ? Math.abs(moreBox.bottom - word.bottom) < 8 : null,
                toRightEdge: Math.round(textBox.right - moreBox.right),
                leftHalf: moreBox.left < textBox.left + textBox.width / 2,
              }
            }),
        text,
        lastWord
      )
    try {
      for (const title of ["one", "two", "three"]) {
        const dream = await rpc(page, "createDream", {
          dreamAt: new Date(2017, 0, 16, 12).toISOString(),
          title: `${SHORT} ${title}`,
          description: `${SHORT} walked in.\nthe room was quiet.\nthirdly\nand then the rest of it,\nwhich nobody sees before more.`,
          type: "REGULAR",
          time: "NIGHT",
          recall: "N_A",
          mood: 3,
          favorite: false,
          symbols: [],
        })
        if (dream.status !== 200) throw new Error(`createDream: ${dream.status}`)
        made.push(dream.result.id)
      }
      await page.goto(`${BASE}/search?q=${encodeURIComponent(SHORT)}`, {
        waitUntil: "networkidle2",
      })
      await waitForText(page, `${SHORT} three`)
      await page.waitForSelector(EXPANDED, { timeout: 10_000 })
      await sleep(800)
      // three results, the sheep's one expanded: two are folded
      const short = await mores(SHORT, "thirdly")
      expect(short).toHaveLength(2)
      for (const more of short) {
        expect(more).not.toBeNull()
        expect(more!.onWordsLine).toBe(true)
        // right after the word, where the cut's own ellipsis would be
        expect(more!.afterWord).toBeGreaterThanOrEqual(0)
        expect(more!.afterWord).toBeLessThan(8)
        expect(more!.leftHalf).toBe(true)
      }
    } finally {
      for (const id of made) await rpc(page, "deleteDream", { id })
    }
    // a text that fills its third line: "… more" is laid over that line's end, as before
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await waitForText(page, SECOND)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(800)
    const full = await mores(LONG.slice(0, 40), null)
    expect(full).toHaveLength(1)
    expect(Math.abs(full[0]!.toRightEdge)).toBeLessThan(3)
  })

  // Measured again when the card's width changes, "… more" needs its own width after the last
  // word: not the padding it carries at the right edge, where it fades in over a full line
  it("more comes back to the last word when a resize gives it room there again", async () => {
    const FIT = `${run}-fit`
    const THIRD = "thirdly it is so, it is so, it is so, end"
    const made: number[] = []
    const viewport = page.viewport()!
    // the folded card: its text's width, its third line, and where "… more" sits
    const folded = () =>
      page.evaluate(
        (text, third, more) => {
          const card = [...document.querySelectorAll<HTMLElement>(".MuiCard-root")].find(
            (candidate) =>
              candidate.textContent?.includes(text) && !candidate.closest("[data-card-expanded]")
          )
          const paragraph = card?.querySelector<HTMLElement>(".line-clamp")
          const button = card?.querySelector<HTMLElement>(more)
          const node = paragraph?.firstChild
          const at = node?.textContent?.indexOf(third) ?? -1
          if (!paragraph || !button || !node || at < 0) return null
          const line = document.createRange()
          line.setStart(node, at)
          line.setEnd(node, at + third.length)
          const word = document.createRange()
          word.setStart(node, at + third.length - 3)
          word.setEnd(node, at + third.length)
          const wordBox = word.getBoundingClientRect()
          const moreBox = button.getBoundingClientRect()
          const textBox = paragraph.getBoundingClientRect()
          return {
            room: paragraph.clientWidth,
            // the third line's own width, while it is on one line
            line: line.getClientRects().length === 1 ? line.getBoundingClientRect().width : null,
            // the words "… more" alone
            label: button.offsetWidth - parseFloat(getComputedStyle(button).paddingLeft),
            afterWord: Math.round(moreBox.left - wordBox.right),
            onWordsLine: Math.abs(moreBox.bottom - wordBox.bottom) < 8,
            toRightEdge: Math.round(textBox.right - moreBox.right),
          }
        },
        FIT,
        THIRD,
        MORE
      )
    // the window as wide as it takes for the folded card's text to be this wide
    const giveRoom = async (room: number) => {
      for (let step = 0; step < 5; step++) {
        const now = (await folded())!.room
        if (Math.abs(now - room) < 1) return
        await page.setViewport({
          ...page.viewport()!,
          width: Math.round(page.viewport()!.width + room - now),
        })
        await sleep(500)
      }
      throw new Error(`the card's text never got ${room}px wide`)
    }
    try {
      for (const title of ["one", "two"]) {
        const dream = await rpc(page, "createDream", {
          dreamAt: new Date(2017, 0, 18, 12).toISOString(),
          title: `${FIT} ${title}`,
          description: `it began.\nall quiet.\n${THIRD}\nand then the rest of it,\nwhich nobody sees before more.`,
          type: "REGULAR",
          time: "NIGHT",
          recall: "N_A",
          mood: 3,
          favorite: false,
          symbols: [],
        })
        if (dream.status !== 200) throw new Error(`createDream: ${dream.status}`)
        made.push(dream.result.id)
      }
      await page.goto(`${BASE}/search?q=${encodeURIComponent(FIT)}`, { waitUntil: "networkidle2" })
      await waitForText(page, `${FIT} two`)
      await page.waitForSelector(EXPANDED, { timeout: 10_000 })
      await sleep(800)
      const wide = (await folded())!
      expect(wide.line).not.toBeNull()
      expect(wide.afterWord).toBeLessThan(8)
      const line = Math.ceil(wide.line!)
      // too narrow for the third line: it wraps, the line that shows is full, and "… more" is
      // at the right edge
      await giveRoom(line - 30)
      const narrow = (await folded())!
      expect(narrow.line).toBeNull()
      expect(Math.abs(narrow.toRightEdge)).toBeLessThan(3)
      // room for the line and for "… more" after it, and not for the edge's padding as well
      await giveRoom(line + Math.ceil(wide.label) + 16)
      const again = (await folded())!
      expect(again.line).not.toBeNull()
      expect(again.onWordsLine).toBe(true)
      expect(again.afterWord).toBeGreaterThanOrEqual(0)
      expect(again.afterWord).toBeLessThan(8)
    } finally {
      await page.setViewport(viewport)
      for (const id of made) await rpc(page, "deleteDream", { id })
    }
  })

  // "less" is at the end of a text, and what it folds is above it: on a dream taller than the
  // window the page under the click would move up by all of it, the card and its sheep out of
  // sight. They stay where one can see them.
  it("less on a dream taller than the window leaves the folded card and its sheep in view", async () => {
    const TALL = `${run}-tall`
    let made: number | undefined
    const sheepsCard = () =>
      page.evaluate(() => {
        const item = document
          .querySelector('[data-electric-sheep="standing"]')
          ?.closest(".relative")?.parentElement
        if (!item) return null
        const box = item.getBoundingClientRect()
        return {
          taller: box.height > window.innerHeight,
          inView: box.top >= -1 && box.bottom <= window.innerHeight + 1,
        }
      })
    try {
      const dream = await rpc(page, "createDream", {
        dreamAt: new Date(2017, 0, 19, 12).toISOString(),
        title: `${TALL} one`,
        description: Array.from(
          { length: 150 },
          (_, line) => `${TALL} went on, and this is line ${line + 1} of it.`
        ).join("\n"),
        type: "REGULAR",
        time: "NIGHT",
        recall: "N_A",
        mood: 3,
        favorite: false,
        symbols: [],
      })
      if (dream.status !== 200) throw new Error(`createDream: ${dream.status}`)
      made = dream.result.id
      await page.goto(`${BASE}/search?q=${encodeURIComponent(TALL)}&id=${made}`, {
        waitUntil: "networkidle2",
      })
      await page.waitForSelector(EXPANDED, { timeout: 10_000 })
      await sleep(1200)
      expect((await sheepsCard())?.taller).toBe(true)
      // read down to the end of the text, where "less" is, as whoever clicks it has
      await page.evaluate(
        (more) =>
          document
            .querySelector(`[data-card-expanded] ${more}`)
            ?.scrollIntoView({ block: "center", behavior: "auto" }),
        MORE
      )
      await sleep(1200)
      await clickInCard(page, TALL, MORE)
      await sleep(1500)
      expect(page.url()).toContain(`id=${made}`)
      expect(await countOf(page, EXPANDED)).toBe(0)
      expect(await sheepsCard()).toEqual({ taller: false, inView: true })
    } finally {
      if (made) await rpc(page, "deleteDream", { id: made })
    }
  })

  it("a search result's title leads to the dream's day, where it is expanded and not edited", async () => {
    await page.goto(`${BASE}/search?q=${encodeURIComponent(run)}`, { waitUntil: "networkidle2" })
    await waitForText(page, SECOND)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(500)
    await clickInCard(page, FIRST, "a")
    await page.waitForFunction((day) => window.location.search.includes(day), {}, day.param)
    // the day's own cards, not the search results that are still there for a moment (one of
    // those is expanded too: the sheep's)
    await page.waitForFunction(
      (text) =>
        window.location.pathname === "/dreams" &&
        [...document.querySelectorAll(".MuiCard-root")].some(
          (card) => card.textContent?.includes(text) && !!card.closest("[data-card-expanded]")
        ),
      { timeout: 10_000 },
      FIRST
    )
    const card = (await cardWith(page, FIRST))!
    expect(card.expanded).toBe(true)
    expect(card.form).toBe(false)
    expect(await countOf(page, EXPANDED)).toBe(1)
  })

  it("an id that names nothing changes nothing", async () => {
    errors.length = 0
    // what the day looks like without a link: the sheep's resting card expanded, nothing else
    await page.goto(`${BASE}/dreams?date=${day.param}`, { waitUntil: "networkidle2" })
    await waitForText(page, SECOND)
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    const firstRests = (await cardWith(page, FIRST))!.expanded
    expect(await countOf(page, EXPANDED)).toBe(1)
    for (const id of ["999999999", "nonsense", "%3Cscript%3Ealert(1)%3C%2Fscript%3E", "1&id=2"]) {
      await page.goto(`${BASE}/dreams?date=${day.param}&id=${id}`, { waitUntil: "networkidle2" })
      await waitForText(page, SECOND)
      await page.waitForSelector(EXPANDED, { timeout: 10_000 })
      await sleep(300)
      expect(await countOf(page, EXPANDED)).toBe(1)
      expect((await cardWith(page, FIRST))!.expanded).toBe(firstRests)
      expect((await cardWith(page, FIRST))!.form).toBe(false)
    }
    await page.goto(`${BASE}/symbols?id=nonsense`, { waitUntil: "networkidle2" })
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    await sleep(500)
    expect(await countOf(page, EXPANDED)).toBe(1)
    expect(await countOf(page, `${EXPANDED} form`)).toBe(0)
    expect(errors).toEqual([])
  })
})

/** The linked card of a static page: is it expanded, wide, and scrolled into view. */
function linkedCard(page: Page, id: string) {
  return page.evaluate((id) => {
    const card = document.querySelector<HTMLElement>(`[data-card-id="${id}"]`)
    if (!card) return null
    const box = card.getBoundingClientRect()
    return {
      expanded: card.hasAttribute("data-card-expanded"),
      wide: card.className.includes("-mx-4"),
      // a pixel of slack: pictures scaled to the column have fractional heights, and the
      // scroll ends on a whole pixel, a fraction past the card's top (the FAQ's export card)
      inView: box.top >= -1 && box.top < window.innerHeight,
      text: card.textContent ?? "",
    }
  }, id)
}

describe("card links on the hand-written pages", () => {
  let browser: Browser
  let page: Page // logged in
  let visitor: Page // logged out

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await login(page)
    const incognito = await browser.createIncognitoBrowserContext()
    visitor = await incognito.newPage()
    await visitor.setViewport({ width: 1280, height: 900 })
  })
  afterAll(async () => {
    await browser?.close()
  })

  /** The cards of a hand-written page that are in the expanded state, by their slugs. */
  const expandedIds = (who: Page) =>
    who.evaluate(() =>
      [...document.querySelectorAll("[data-card-id][data-card-expanded]")].map(
        (card) => card.getAttribute("data-card-id")!
      )
    )
  /** The slug of the card right above the page's sheep, with the sheep's own look. */
  const sheepOn = (who: Page) =>
    who.evaluate(() => {
      const sheep = document.querySelector("[data-sheep-says]")
      const card = sheep?.previousElementSibling as HTMLElement | null
      if (!sheep || !card) return null
      return {
        id: card.getAttribute("data-card-id"),
        wide: card.className.includes("-mx-4"),
        grey: card.className.includes("bg-mui-secondary-light"),
        // the standing sheep is moved out by the 16px its card is wider
        shifted: !!sheep.querySelector('[data-electric-sheep="standing"].md\\:mr-4'),
      }
    })

  // The card the sheep stands under is the wide one on these pages too, as in a list (maintainer,
  // 2026-12-11): a sheep at rest under a card that is not expanded, and on the same card
  // expanded after a link, looked like two different things.
  it.each([
    ["/faq", "electric-sheep"],
    ["/privacy-policy", "contact"],
    ["/terms-of-service", "contact"],
  ])(
    "%s without a link: the card the sheep rests under (%s) is the one expanded card, logged in and logged out",
    async (path, id) => {
      for (const who of [page, visitor]) {
        await who.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
        await who.waitForSelector("[data-sheep-says]", { timeout: 10_000 })
        await sleep(800)
        expect(await expandedIds(who)).toEqual([id])
        expect(await sheepOn(who)).toEqual({ id, wide: true, grey: true, shifted: true })
      }
    }
  )

  it("the blog index: the card its sheep stands under is the one expanded card", async () => {
    await page.goto(`${BASE}/blog`, { waitUntil: "networkidle2" })
    await page.waitForSelector("[data-sheep-says]", { timeout: 10_000 })
    await sleep(800)
    const on = (await sheepOn(page))!
    expect(on).toMatchObject({ wide: true, grey: true, shifted: true })
    expect(await expandedIds(page)).toEqual([on.id])
    // a visitor has the blog's one sheep, under the Patreon post: on its page of the index that
    // card is the wide one, and a page without a sheep has no wide card
    let withSheep = 0
    for (const index of [1, 2, 3]) {
      await visitor.goto(`${BASE}/blog?page=${index}`, { waitUntil: "networkidle2" })
      await sleep(600)
      const there = await sheepOn(visitor)
      if (there) {
        withSheep++
        expect(there).toEqual({
          id: "support-us-on-patreon",
          wide: true,
          grey: true,
          shifted: true,
        })
        expect(await expandedIds(visitor)).toEqual(["support-us-on-patreon"])
      } else expect(await expandedIds(visitor)).toEqual([])
    }
    expect(withSheep).toBe(1)
  })

  it.each([
    ["/faq", "export", "Can i export my dream journal?", "electric-sheep"],
    ["/privacy-policy", "cookies", "Cookies", "contact"],
    ["/terms-of-service", "your-content", "4. Your Content", "contact"],
  ])(
    "%s?id=%s: scrolled to and expanded; the sheep comes along when logged in, and its usual card folds",
    async (path, id, title, usual) => {
      for (const who of [page, visitor]) {
        await who.goto(`${BASE}${path}?id=${id}`, { waitUntil: "networkidle2" })
        await who.waitForSelector(`[data-card-id="${id}"][data-card-expanded]`, { timeout: 10_000 })
        await sleep(1200) // the smooth scroll has arrived
        const card = (await linkedCard(who, id))!
        expect(card.expanded).toBe(true)
        expect(card.wide).toBe(true)
        expect(card.inView).toBe(true)
        expect(card.text).toContain(title)
        if (who === page) {
          // one sheep, one wide card
          expect(await expandedIds(who)).toEqual([id])
          expect((await sheepOn(who))!.id).toBe(id)
        } else {
          // a visitor's sheep never moves: the page stays as the server renders it
          expect((await expandedIds(who)).sort()).toEqual([id, usual].sort())
          expect((await sheepOn(who))!.id).toBe(usual)
        }
      }
    }
  )

  it("a slug of another page names nothing: the sheep stays, and only its card is expanded", async () => {
    await page.goto(`${BASE}/faq?id=cookies`, { waitUntil: "networkidle2" })
    await page.waitForSelector("[data-sheep-says]", { timeout: 10_000 })
    await sleep(800)
    expect(await expandedIds(page)).toEqual(["electric-sheep"])
    expect((await sheepOn(page))!.id).toBe("electric-sheep")
  })

  it("the logged-out home page has no wide card", async () => {
    await visitor.goto(BASE, { waitUntil: "networkidle2" })
    await visitor.waitForSelector("[data-sheep-says]", { timeout: 10_000 })
    await sleep(500)
    expect(await countOf(visitor, EXPANDED)).toBe(0)
    expect(await countOf(visitor, ".MuiCard-root.-mx-4")).toBe(0)
  })

  it("the blog index opens the page a post's card is on", async () => {
    await page.goto(`${BASE}/blog?page=2`, { waitUntil: "networkidle2" })
    const slug = await page.$eval("[data-card-id]", (card) => card.getAttribute("data-card-id")!)
    await page.goto(`${BASE}/blog?id=${slug}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    expect(page.url()).toContain("page=2")
    expect((await linkedCard(page, slug))!.expanded).toBe(true)
    expect(await countOf(page, EXPANDED)).toBe(1)
    // a post of the first page stays on the first page
    await page.goto(`${BASE}/blog`, { waitUntil: "networkidle2" })
    const first = await page.$eval("[data-card-id]", (card) => card.getAttribute("data-card-id")!)
    await page.goto(`${BASE}/blog?id=${first}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    expect(page.url()).not.toContain("page=")
  })

  // Each post is a card of its own, not a place in the list: from a post of one page of the
  // index to the post in the same place of another page, the card comes into view like any
  // linked one. The move is the electric sheep's own, in place (an answer whose one link is a
  // card of this page: shallow, no scroll), so nothing else scrolls the page
  it("the post in the same place of another page of the index comes into view when named", async () => {
    await page.goto(`${BASE}/blog?page=2`, { waitUntil: "networkidle2" })
    const second = await page.$eval("[data-card-id]", (card) => card.getAttribute("data-card-id")!)
    await page.goto(`${BASE}/blog`, { waitUntil: "networkidle2" })
    const first = await page.$eval("[data-card-id]", (card) => card.getAttribute("data-card-id")!)
    await page.goto(`${BASE}/blog?id=${second}`, { waitUntil: "networkidle2" })
    await page.waitForSelector(`[data-card-id="${second}"][data-card-expanded]`, {
      timeout: 10_000,
    })
    await sleep(1500)
    // further down the page, then the move
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await sleep(500)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    await page.evaluate(
      (url) =>
        (window as any).next.router.replace(url, undefined, { shallow: true, scroll: false }),
      `/blog?id=${first}`
    )
    const card = `[data-card-id="${first}"][data-card-expanded]`
    await page.waitForSelector(card, { timeout: 10_000 })
    await sleep(1500) // the smooth scroll has arrived
    const top = await page.$eval(card, (element) => element.getBoundingClientRect().top)
    expect(top).toBeGreaterThanOrEqual(0)
    expect(top).toBeLessThan(await page.evaluate(() => window.innerHeight))
  })

  // the Update button of a Settings card in edit mode
  const UPDATES = 'button[type="submit"][form]'

  it("a Settings link opens the card in edit mode, and not again after Update", async () => {
    await page.goto(`${BASE}/settings?id=advanced-charting`, { waitUntil: "networkidle2" })
    const update = 'button[type="submit"][form="advanced-charting"]'
    await page.waitForSelector(update, { timeout: 10_000 })
    // only that card is in edit mode (a card's Update names its form; the send button of the
    // sheep's chat box, there for those who opted in, is not one of them)
    expect(await countOf(page, UPDATES)).toBe(1)
    await page.evaluate(() => ((window as any).sameDocument = true))
    await submitForm(page, "advanced-charting")
    // saved in place (no reload since 2026-12-19): the card is at rest again, and stays so
    await page.waitForFunction(
      (update) => !document.querySelector(update),
      { timeout: 30_000 },
      update
    )
    await sleep(1500)
    expect(await countOf(page, UPDATES)).toBe(0)
    expect(await page.evaluate(() => (window as any).sameDocument)).toBe(true)
    // like after Cancel, the address still names the card and the sheep stays under it
    expect(new URL(page.url()).searchParams.get("id")).toBe("advanced-charting")
    expect((await settingsCard("advanced-charting")).says).not.toBeNull()
  })

  /** One of the Settings forms: its card's look, and what the sheep under it says (if any). */
  const settingsCard = (form: string) =>
    page.evaluate(
      (form, white) => {
        const card = document.querySelector<HTMLElement>(`form#${form} .MuiCard-root`)!
        const next = card.closest("form")!.nextElementSibling
        const sheep = next?.matches("[data-sheep-says]") ? next : null
        return {
          wide: card.className.includes("-mx-4"),
          white: getComputedStyle(card).backgroundColor === white,
          says: sheep ? sheep.querySelector("[data-sheep-bubble] p")?.textContent ?? "" : null,
        }
      },
      form,
      WHITE
    )
  const SETTINGS_FORMS = ["user", "change-password", "symbols", "bedtime", "advanced-charting"]

  // Settings: the card the sheep stands under is wide like everywhere else, and white only while
  // it is edited
  it("Settings at rest: the card the sheep stands under is the wide one, and grey", async () => {
    await page.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
    await page.waitForSelector("[data-sheep-says]", { timeout: 10_000 })
    await sleep(800)
    const sheeps = await settingsCard("electric-sheep")
    expect(sheeps.wide).toBe(true)
    expect(sheeps.white).toBe(false)
    expect(sheeps.says).not.toBeNull()
    for (const form of SETTINGS_FORMS)
      expect(await settingsCard(form), form).toEqual({ wide: false, white: false, says: null })
    expect(await countOf(page, EXPANDED)).toBe(0) // "Your data", the one LinkedCard here
  })

  it("a Settings pencil brings the sheep under its card, where the click was; Cancel leaves it there", async () => {
    await page.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
    await page.waitForSelector("[data-sheep-says]", { timeout: 10_000 })
    await sleep(800)
    // a click where the button is on screen (the page scrolls smoothly: wait for it to arrive)
    const pencil = async (form: string) => {
      await page.evaluate((form) => {
        document
          .querySelector(`form#${form} .lucidicon-pencil`)!
          .closest("button")!
          .scrollIntoView({ block: "center" })
      }, form)
      await sleep(1200)
      return page.evaluate((form) => {
        document
          .querySelector(`form#${form} .lucidicon-pencil`)!
          .closest<HTMLElement>("button")!
          .click()
        return window.scrollY
      }, form)
    }
    const scrolledTo = await pencil("bedtime")
    await page.waitForFunction(() => new URL(location.href).searchParams.get("id") === "bedtime", {
      timeout: 10_000,
    })
    await sleep(900)
    expect(await settingsCard("bedtime")).toEqual({
      wide: true,
      white: true,
      says: tipText(SETTINGS_HELP.bedtime),
    })
    expect(await settingsCard("electric-sheep")).toEqual({ wide: false, white: false, says: null })
    expect(await countOf(page, UPDATES)).toBe(1)
    expect(await countOf(page, "[data-sheep-says]")).toBe(1)
    // a link to the card scrolls to its top; its own pencil leaves the page where it is
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrolledTo)).toBeLessThan(40)

    // Cancel: no longer edited, so grey again, and still the sheep's card
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('button[type="reset"][form="bedtime"]')!.click()
    })
    await sleep(700)
    expect(await settingsCard("bedtime")).toEqual({
      wide: true,
      white: false,
      says: tipText(SETTINGS_HELP.bedtime),
    })
    expect(await countOf(page, UPDATES)).toBe(0)

    // another card's pencil takes it along
    await pencil("user")
    await page.waitForFunction(() => new URL(location.href).searchParams.get("id") === "user", {
      timeout: 10_000,
    })
    await sleep(900)
    expect(await settingsCard("user")).toEqual({
      wide: true,
      white: true,
      says: tipText(SETTINGS_HELP.user),
    })
    expect(await settingsCard("bedtime")).toEqual({ wide: false, white: false, says: null })
    expect(await countOf(page, UPDATES)).toBe(1)
  })

  // The pencil names its card in the address, which arrives a moment later: what is done to the
  // form in between must not be undone by it (the opt-in counts only when its box was clicked)
  it("a box ticked right after its pencil still counts", async () => {
    const before = await setCheckboxSetting(page, "electric-sheep", false)
    try {
      await page.goto(`${BASE}/settings`, { waitUntil: "networkidle2" })
      await page.waitForSelector("#electric-sheep input[type=checkbox]", { timeout: 30_000 })
      await sleep(1000)
      // the pencil of another card first, so that this one's has an address to change
      await page.evaluate(() => {
        document.querySelector("form#bedtime .lucidicon-pencil")!.closest("button")!.click()
      })
      await page.waitForFunction(() => location.search.includes("id=bedtime"), { timeout: 10_000 })
      await sleep(500)
      // the pencil, and the box as soon as it can be ticked: before the address has arrived
      const ticked = await page.evaluate(async () => {
        const form = document.getElementById("electric-sheep")!
        form.querySelector(".lucidicon-pencil")!.closest("button")!.click()
        const box = form.querySelector<HTMLInputElement>('input[type="checkbox"]')!
        for (let turn = 0; turn < 50 && box.disabled; turn++) await Promise.resolve()
        box.click()
        return box.checked
      })
      expect(ticked).toBe(true)
      await page.waitForFunction(() => location.search.includes("id=electric-sheep"), {
        timeout: 10_000,
      })
      await sleep(500)
      await submitForm(page, "electric-sheep")
      // saved in place: the card is at rest again
      await page.waitForFunction(
        () => !document.querySelector('button[type="submit"][form="electric-sheep"]'),
        { timeout: 60_000 }
      )
      await sleep(2000)
      expect(await setCheckboxSetting(page, "electric-sheep")).toBe(true)
    } finally {
      await setCheckboxSetting(page, "electric-sheep", before)
    }
  })

  // A link opened in a new tab loads in the background, and a tab that is not looked at does
  // not scroll smoothly when asked (maintainer, 2026-12-11, Firefox: on the page "but without
  // scrollto"; after a reload it scrolled). So a hidden tab is not asked: the card comes into
  // view when the tab is looked at. The browser of this suite shows every tab, so the page is
  // told it is hidden, and then that it is looked at.
  it.each([
    ["/faq", "export", false],
    ["/settings", "advanced-charting", true],
  ])(
    "%s?id=%s in a background tab: the card comes into view when the tab is looked at, not before",
    async (path, id, loggedIn) => {
      const tab = await (loggedIn ? page : visitor).browserContext().newPage()
      try {
        await tab.setViewport({ width: 1280, height: 900 })
        await tab.evaluateOnNewDocument(() => {
          let state = "hidden"
          Object.defineProperty(document, "visibilityState", {
            configurable: true,
            get: () => state,
          })
          Object.defineProperty(document, "hidden", {
            configurable: true,
            get: () => state === "hidden",
          })
          ;(window as unknown as { lookAt: () => void }).lookAt = () => {
            state = "visible"
            document.dispatchEvent(new Event("visibilitychange"))
          }
        })
        await tab.goto(`${BASE}${path}?id=${id}`, { waitUntil: "networkidle2" })
        const card =
          path === "/settings"
            ? `form#${id} .MuiCard-root.-mx-4`
            : `[data-card-id="${id}"][data-card-expanded]`
        await tab.waitForSelector(card, { timeout: 15_000 })
        await sleep(1500)
        const where = () =>
          tab.evaluate((card) => {
            const box = document.querySelector(card)!.getBoundingClientRect()
            return {
              scrollY: Math.round(window.scrollY),
              inView: box.top >= 0 && box.top < window.innerHeight,
            }
          }, card)
        // expanded already, and the page is where it was loaded
        expect(await where()).toEqual({ scrollY: 0, inView: false })
        await tab.evaluate(() => (window as unknown as { lookAt: () => void }).lookAt())
        await sleep(1500) // the smooth scroll has arrived
        const looked = await where()
        expect(looked.inView).toBe(true)
        expect(looked.scrollY).toBeGreaterThan(0)
      } finally {
        await tab.close()
      }
    }
  )

  it("the Settings card without a form is expanded", async () => {
    await page.goto(`${BASE}/settings?id=your-data`, { waitUntil: "networkidle2" })
    await page.waitForSelector(EXPANDED, { timeout: 10_000 })
    const card = (await linkedCard(page, "your-data"))!
    expect(card.expanded).toBe(true)
    expect(card.text).toContain("Your data")
    expect(await countOf(page, UPDATES)).toBe(0)
  })
})
