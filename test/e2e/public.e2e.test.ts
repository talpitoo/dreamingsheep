import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Browser, HTTPRequest, Page } from "puppeteer"
import { BASE, bodyText, launchBrowser, login, newPage, sleep } from "./helpers"

// public pages: no login required
describe("public pages", () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
  })
  afterAll(async () => {
    await browser?.close()
  })

  it("landing page offers the login form to visitors", async () => {
    await page.goto(BASE, { waitUntil: "networkidle2" })
    expect(await page.$('input[name="email"]')).toBeTruthy()
    expect(await page.$('input[name="password"]')).toBeTruthy()
  })

  it("blog lists articles, newest first", async () => {
    await page.goto(`${BASE}/blog`, { waitUntil: "networkidle2" })
    await sleep(1500)
    expect(await bodyText(page)).toContain("Use case four: Dreaming offline")
    // 12 posts per page (ITEMS_PER_PAGE): the oldest one has moved on to page 2
    await page.goto(`${BASE}/blog?page=2`, { waitUntil: "networkidle2" })
    await sleep(1500)
    expect(await bodyText(page)).toContain("Backstory - the beginnings")
  })

  it("a blog article renders with its footnotes", async () => {
    const response = await page.goto(`${BASE}/blog/use-case-three-off-the-charts`, {
      waitUntil: "networkidle2",
    })
    expect(response?.status()).toBe(200)
    await sleep(1000)
    expect(await bodyText(page)).toContain("vampires are fully supported")
  })

  it("faq, privacy policy and terms load", async () => {
    for (const path of ["/faq", "/privacy-policy", "/terms-of-service"]) {
      const response = await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" })
      expect(response?.status(), path).toBe(200)
    }
  })

  // The electric sheep, your dream copilot (issue #49): every text that describes what it sends
  // (not the blog post, below) says that anything in the journal can be sent (the consent is all
  // or nothing), when it is (the "interpret" link in the sheep's bubble, and what is typed: the
  // two things that send, and nothing else is listed; maintainer, 2026-12-11: a button that sends
  // nothing only confused there), that nothing it says is stored, and why it is for 18 or older.
  const WHY_18 =
    /18 or older[,(: ]+(because )?(its|our|the) AI provider's terms ask for extra safeguards for anyone younger/
  const ALL_OR_NOTHING = "anything in your dream journal can be sent"
  // a page's date moves whenever its text does
  const POLICY_UPDATED = "24 December 2026"
  const TERMS_UPDATED = "24 December 2026"

  it("the privacy policy names typed messages and says nothing the sheep says is stored", async () => {
    await page.goto(`${BASE}/privacy-policy`, { waitUntil: "networkidle2" })
    const text = await bodyText(page)
    expect(text).toContain(`Last updated: ${POLICY_UPDATED}`)
    expect(text).toContain("your dream copilot")
    expect(text).toContain("Anthropic (Claude)")
    // when something is sent: the bubble's "interpret" link, and typing; nothing else is listed
    expect(text).toContain("it is sent only when you do one of two things. Clicking")
    expect(text).not.toContain("sends nothing")
    expect(text).toContain('Clicking "interpret this dream" or "interpret this symbol"')
    // 18 with its reason, both times it is said
    expect(text.match(new RegExp(WHY_18, "g"))).toHaveLength(2)
    expect(text).not.toContain("Clicking the speech bubble button")
    expect(text).not.toContain("whose button started the conversation")
    expect(text).not.toContain("start a new one with a speech bubble")
    expect(text).toContain("what you typed")
    expect(text).toContain("the conversation so far")
    // the consent is all or nothing, and what goes with a message is listed with its budgets
    expect(text).toContain(ALL_OR_NOTHING)
    expect(text).toContain("all or nothing")
    // the numbers themselves are policyNumbers.test.ts's
    expect(text).toContain("your most recent dreams, as many as fit into")
    expect(text).toContain("What the page shows")
    expect(text).toContain("The card the sheep stands on")
    expect(text).not.toContain("never sent by typing alone")
    expect(text).toContain(
      "Never sent: your email, username, password or any account identifier, and your pictures"
    )
    // where the conversation lives, and that the server keeps none of it
    expect(text).toMatch(/not stored on our server/)
    expect(text).toContain("ds.chat.")
    // the stored interpretations of v6.1 are gone, and so are their sentences
    expect(text).not.toContain("saved next to")
    expect(text).not.toContain("trash can")
    expect(text).not.toContain("interpretation saved on them")
  })

  it("the terms of service cover typed messages too, with a new date", async () => {
    await page.goto(`${BASE}/terms-of-service`, { waitUntil: "networkidle2" })
    const text = await bodyText(page)
    expect(text).toContain(`Last updated: ${TERMS_UPDATED}`)
    expect(text).toContain("your dream copilot")
    expect(text).toContain(ALL_OR_NOTHING)
    expect(text).toContain(
      'It is sent only when you click "interpret this dream" or "interpret this symbol" in the electric sheep\'s bubble'
    )
    expect(text).not.toContain("speech bubble button")
    expect(text).toMatch(/or type to it \(what you type, the conversation so far/)
    expect(text).toContain("your bedtimes and wake-up times (with bedtime tracking switched on)")
    expect(text).toMatch(/interpretations and answers are written by an AI/)
    expect(text).toMatch(/typed messages per day/)
    expect(text).toMatch(WHY_18)
    expect(text).toContain("and answers your questions)")
    expect(text).not.toContain("answers what you type to it")
  })

  // since 2026-12-22 four cards say it, each short: what it is, how to ask it, what it sends,
  // whether it remembers
  it("the FAQ says what the electric sheep is now: a copilot that stores nothing", async () => {
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    const cards = await page.evaluate(() =>
      Object.fromEntries(
        [
          "electric-sheep",
          "electric-sheep-ask",
          "electric-sheep-sends",
          "electric-sheep-memory",
        ].map((id) => {
          const card = document.querySelector(`[data-card-id="${id}"]`)
          return [
            id,
            {
              text: card?.textContent ?? "",
              links: [...(card?.querySelectorAll("a") ?? [])].map((a) => a.getAttribute("href")),
            },
          ]
        })
      )
    )
    const what = cards["electric-sheep"]!
    expect(what.text).toContain("Your dream copilot, not an oracle")
    expect(what.text).toMatch(/\bAI\b/)
    expect(what.text).toContain("and answers your questions")
    expect(what.text).toMatch(WHY_18)
    expect(cards["electric-sheep-memory"]!.text).toContain(
      "Nothing of the conversation is stored on our server"
    )
    const all = Object.values(cards)
      .map((card) => card.text)
      .join(" ")
    expect(all).not.toContain("saved next to")
    // a public page names Settings in plain text
    expect(Object.values(cards).flatMap((card) => card.links)).toEqual([
      "/blog/use-case-five-dream-interpretation",
      "/privacy-policy",
    ])
    // the FAQ says it short, like the Settings label (maintainer, 2026-12-12): the whole journal
    // when you ask the sheep something, never the email or username; the details of which click
    // sends what are in the Privacy Policy
    const sends = cards["electric-sheep-sends"]!.text
    expect(sends).toContain(
      "When you ask it something, anything in your dream journal can be sent to our AI provider"
    )
    expect(sends).toContain("so it has no idea whose journal it is reading")
    // the two things that send: the bubble's interpret link and a typed question (2026-12-22),
    // the link's words in bold like every control the FAQ names (2026-12-23)
    expect(cards["electric-sheep-ask"]!.text).toContain("interpret this dream asks")
    expect(await page.$eval('[data-card-id="electric-sheep-ask"] b', (b) => b.textContent)).toBe(
      "interpret this dream"
    )
    expect(cards["electric-sheep-ask"]!.text).toContain("the only things that send anything")
    const text = await bodyText(page)
    expect(text).toContain(
      "you agree that anything in your dream journal can be sent to our AI provider when you ask the sheep something"
    )
    // the provider is named in the Privacy Policy only (maintainer, 2026-12-12)
    expect(text).not.toContain("Anthropic")
    expect(text).toContain("Never your email or username")
    // what goes to the AI goes without a name (maintainer, 2026-12-13: blunt, funny, short)
    expect(text).toContain("no one, plus an AI that has no idea whose dreams it is reading")
    expect(text).toContain("The AI reads them, and has no idea whose they are.")
    expect(text).not.toContain("Type to the sheep")
    expect(text).not.toContain("speech bubble button")
  })

  // the FAQ's box hides the cards without the words typed (maintainer, 2026-12-22), and the
  // sheep under its card goes with it; the words are marked where they stand in the cards left
  // (the CSS Custom Highlight API: the marks are ranges, the page's text stays as it is)
  it("the FAQ's box hides the cards without every word typed", async () => {
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await sleep(1000)
    const shown = () =>
      page.evaluate(() => ({
        cards: [...document.querySelectorAll<HTMLElement>("[data-card-id]")]
          .filter((card) => card.getBoundingClientRect().height > 0)
          .map((card) => card.dataset.cardId),
        all: document.querySelectorAll("[data-card-id]").length,
        count: document.querySelector("[data-card-filter] p")?.textContent ?? "",
        empty: document.querySelector("[data-card-filter-empty]")?.textContent ?? null,
        sheep: [...document.querySelectorAll("[data-electric-sheep]")].filter(
          (sheep) => sheep.getBoundingClientRect().width > 0
        ).length,
        // undefined where the browser has no such API (this suite's Chrome 105): no marks there
        marked: (() => {
          const registry = (CSS as unknown as { highlights?: Map<string, Iterable<Range>> })
            .highlights
          if (!registry) return undefined
          const marks = registry.get("card-filter")
          return marks ? [...marks].map((range) => range.toString()) : null
        })(),
      }))
    const expectMarked = (marked: string[] | null | undefined, words: string[] | null) => {
      if (marked !== undefined) expect(marked).toEqual(words)
    }
    const type = async (words: string) => {
      await page.click('input[aria-label="find a question"]', { clickCount: 3 })
      await page.keyboard.press("Backspace")
      if (words) await page.type('input[aria-label="find a question"]', words)
      await sleep(300)
    }

    const before = await shown()
    expect(before.cards).toHaveLength(before.all)
    expect(before.count).toBe("")
    expect(before.sheep).toBe(1)
    expectMarked(before.marked, null)

    // the start of a word, any capitals: the card shows while its word is being typed
    await type("EXPO")
    let now = await shown()
    expect(now.cards).toEqual(["export", "delete-account"])
    expect(now.count).toBe(`2 of ${before.all}`)
    expect(now.sheep).toBe(0)

    // every word, in any order, accents or not
    await type("deja vu")
    now = await shown()
    expect(now.cards).toEqual(["missing-symbol-or-type"])
    // marked as written, accents and all
    expectMarked(now.marked, ["déjà", "vu"])
    // inside a link too
    await type("patreon")
    expectMarked((await shown()).marked, ["Patreon"])
    await type("sheep journal")
    now = await shown()
    expect(now.cards).toContain("electric-sheep")
    expect(now.cards).not.toContain("export")
    expect(now.sheep).toBe(1)

    await type("xyzzy")
    now = await shown()
    expect(now.cards).toEqual([])
    expect(now.empty).toContain("“xyzzy”")
    expectMarked(now.marked, null)

    // Escape empties the box: every card is back, and the sheep with them
    await page.keyboard.press("Escape")
    await sleep(300)
    now = await shown()
    expect(now.cards).toHaveLength(before.all)
    expect(now.empty).toBeNull()
    expect(now.sheep).toBe(1)
    expectMarked(now.marked, null)
  })

  // The FAQ names the journal's pages (maintainer, 2026-12-23): plain words for a visitor, since a
  // public page never links a visitor into the app (Settings least of all), and the same words as
  // links for someone logged in, Settings to the card the answer is about (`LinkWhenLoggedIn`).
  // The controls it names are bold
  const APP_PAGES = ["/dreams", "/symbols", "/search", "/stats", "/settings"]
  const faqLinks = (on: Page) =>
    on.$$eval("[data-card-id] .MuiCardContent-root a", (as) =>
      as.map((a) => ({ href: a.getAttribute("href") ?? "", words: a.textContent ?? "" }))
    )
  it("the FAQ names the journal's pages as words for a visitor", async () => {
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await sleep(1000)
    const links = await faqLinks(page)
    expect(
      links.filter(({ href }) => APP_PAGES.some((path) => href.split("?")[0] === path))
    ).toEqual([])
    const newDream = await page.$eval('[data-card-id="new-dream"]', (card) => ({
      text: card.textContent ?? "",
      bold: [...card.querySelectorAll("b")].map((b) => b.textContent),
    }))
    expect(newDream.text).toContain("On the Dreams page press New dream")
    expect(newDream.bold).toEqual(["New dream", "Add", "More"])
  })
  it("the FAQ links the journal's pages for someone logged in", async () => {
    const context = await browser.createIncognitoBrowserContext()
    try {
      const own = await newPage(context as unknown as Browser)
      await login(own)
      await own.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
      await own.waitForSelector('[data-card-id="new-dream"] a[href="/dreams"]', {
        timeout: 10_000,
      })
      const links = await faqLinks(own)
      expect(links).toContainEqual({ href: "/dreams", words: "Dreams" })
      expect(links).toContainEqual({ href: "/settings?id=user", words: "Settings" })
      expect(links).toContainEqual({ href: "/settings?id=electric-sheep", words: "Settings" })
      // the same words, one of them a link
      expect(
        await own.$eval('[data-card-id="delete-account"]', (card) => card.textContent ?? "")
      ).toContain("Settings, Account, Delete account.")
    } finally {
      await context.close()
    }
  })

  // a link to a card the words hide (the electric sheep's, on the page itself) empties the box:
  // the card is shown, expanded and in view, every other card with it
  it("the FAQ's box empties when a link names a card its words hide", async () => {
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await sleep(1000)
    const box = 'input[aria-label="find a question"]'
    const shownCards = () =>
      page.$$eval("[data-card-id]", (cards) =>
        cards
          .filter((card) => card.getBoundingClientRect().height > 0)
          .map((card) => (card as HTMLElement).dataset.cardId)
      )
    await page.type(box, "export")
    await sleep(300)
    expect(await shownCards()).toEqual(["export", "delete-account"])

    // a card the words keep showing: they stay
    await page.evaluate(
      (url) =>
        (window as any).next.router.replace(url, undefined, { shallow: true, scroll: false }),
      "/faq?id=delete-account"
    )
    await page.waitForSelector('[data-card-id="delete-account"][data-card-expanded]', {
      timeout: 10_000,
    })
    await sleep(300)
    expect(await page.$eval(box, (input) => (input as HTMLInputElement).value)).toBe("export")
    expect(await shownCards()).toEqual(["export", "delete-account"])

    // a card they hide, at the far end of the page from where the reader is
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.evaluate(
      (url) =>
        (window as any).next.router.replace(url, undefined, { shallow: true, scroll: false }),
      "/faq?id=use-cases"
    )
    const card = '[data-card-id="use-cases"][data-card-expanded]'
    await page.waitForSelector(card, { timeout: 10_000 })
    await sleep(1500) // the smooth scroll has arrived
    expect(await page.$eval(box, (input) => (input as HTMLInputElement).value)).toBe("")
    expect((await shownCards()).length).toBe(
      await page.$$eval("[data-card-id]", (cards) => cards.length)
    )
    const top = await page.$eval(card, (element) => element.getBoundingClientRect().top)
    expect(top).toBeGreaterThanOrEqual(0)
    expect(top).toBeLessThan(await page.evaluate(() => window.innerHeight))
  })

  // "Open source" is that post's title, a buzzword that stays; what it says below the title is
  // what is true: the code is public, under a source-available license (maintainer, 2026-12-11)
  it("the open source post keeps its title, and its text says the code is public, source available", async () => {
    await page.goto(`${BASE}/blog/dreamingsheep-is-now-open-source`, { waitUntil: "networkidle2" })
    expect(await page.title()).toContain("dreamingsheep is now open source")
    const text = await bodyText(page)
    expect(text).toContain("made its source code public")
    expect(text).toContain("source available")
    expect(text).not.toMatch(/(gone|went) open source/)
    // and says what its title means, right under it (maintainer, 2026-12-30)
    const means = "Although the title says “open source,” technically it is “source available”"
    expect(text).toContain(means)
    const description = await page.$eval('meta[name="description"]', (meta) =>
      meta.getAttribute("content")
    )
    expect(description).toContain("made its source code public")
    expect(description).not.toContain("open source")
    // its card on the blog index: the title, and the same words
    await page.goto(`${BASE}/blog?id=dreamingsheep-is-now-open-source`, {
      waitUntil: "networkidle2",
    })
    const card = await page.$eval(
      '[data-card-id="dreamingsheep-is-now-open-source"]',
      (card) => card.textContent ?? ""
    )
    expect(card).toContain("dreamingsheep is now open source")
    expect(card).toContain("made its source code public")
    expect(card).toContain(means)
    expect(card).not.toMatch(/(gone|went) open source/)
  })

  // The blog post says what the sheep is for, in the maintainer's own voice, and leaves the small
  // print to the Privacy Policy, which it links (maintainer, 2026-12-15: "remove the more dry stuff
  // which can just stay in the privacy policy or user would see anyway after signing up end opting
  // in"). What is sent, what never is and nothing stored are said where the user acts; 18 is said
  // here, with its reason.
  const COPILOT_POST = `${BASE}/blog/use-case-five-dream-interpretation`
  it("the blog post on the electric sheep leaves the small print to the Privacy Policy", async () => {
    await page.goto(COPILOT_POST, { waitUntil: "networkidle2" })
    const text = await bodyText(page)
    expect(text).toContain("Meet the electric sheep, your dream copilot.")
    expect(text).toContain("interpret your dreams and symbols")
    expect(text).toContain("how many flying dreams you had last month")
    expect(text).toContain("It only points the way: it cannot change or delete anything.")
    expect(text).toMatch(WHY_18)
    expect(text).toContain("The small print lives in the Privacy policy.")
    expect(text).toContain("Fri Dec 11 2026")
    // the flying symbol's own icon after "flying", as in the sheep's tip: decoration, no words
    const icon = await page.$eval(".MuiCardContent-root .lucidicon-superhero", (span) => ({
      hidden: span.getAttribute("aria-hidden"),
      before: span.previousSibling?.textContent?.trimEnd().split(" ").pop(),
    }))
    expect(icon).toEqual({ hidden: "true", before: "flying" })
    const links = await page.$$eval(".MuiCardContent-root a", (as) =>
      as.map((a) => a.getAttribute("href"))
    )
    expect(links).toContain("/privacy-policy")
    // a public page never links to Settings for a visitor: the word stays a word
    expect(links.filter((href) => href?.startsWith("/settings"))).toEqual([])
    // the small print it had, and its mechanics: in Settings and the legal pages now
    expect(text).not.toContain(ALL_OR_NOTHING)
    expect(text).not.toContain("never sent")
    expect(text).not.toContain("a box to type in appears")
    expect(text).not.toContain("interpret this dream")
    expect(text).not.toContain("unticked for everyone")
    // it does not call itself an oracle any more
    expect(text).not.toContain("call itself a dream oracle")
    // the provider is named in the Privacy Policy, not here
    expect(text).not.toContain("Anthropic")
  })

  // ...while someone logged in gets "Settings" as a link to the electric sheep's card (a private
  // context of its own, so the other tests here stay logged out)
  it("the blog post on the electric sheep links Settings for someone logged in", async () => {
    const context = await browser.createIncognitoBrowserContext()
    try {
      const own = await newPage(context as unknown as Browser)
      await login(own)
      await own.goto(COPILOT_POST, { waitUntil: "networkidle2" })
      const link = await own.waitForSelector(
        '.MuiCardContent-root a[href="/settings?id=electric-sheep"]',
        { timeout: 10_000 }
      )
      expect(await link!.evaluate((a) => a.textContent)).toBe("Settings")
      const text = await bodyText(own)
      expect(text).toMatch(WHY_18) // the same words, one of them a link
    } finally {
      await context.close()
    }
  })

  it("the home page's sheep signs as a dream copilot, and the page never says AI", async () => {
    await page.goto(BASE, { waitUntil: "networkidle2" })
    const text = await bodyText(page)
    expect(text).toContain("your dream copilot, not an oracle")
    expect(text).not.toContain("a dream oracle")
    expect(text).not.toMatch(/\bAI\b/)
  })

  it("a page title writes itself as text when its image cannot load (issue #44)", async () => {
    // the handwritten FAQ title is a static import: block it, and the words must take its place
    await page.setRequestInterception(true)
    const block = (request: HTTPRequest) => {
      if (/\/title-[^/]*\.png/.test(request.url())) void request.abort()
      else void request.continue()
    }
    page.on("request", block)
    try {
      await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
      await sleep(1000)
      const heading = await page.$eval("h1.heading", (h1) => ({
        img: !!h1.querySelector("img"),
        spanVisible: !h1.querySelector("span")?.classList.contains("sr-only"),
        text: (h1 as HTMLElement).innerText.trim(),
      }))
      expect(heading).toEqual({ img: false, spanVisible: true, text: "FAQ" })
    } finally {
      page.off("request", block)
      await page.setRequestInterception(false)
    }
    // with the image reachable, the words stay for screen readers only, as before
    await page.goto(`${BASE}/faq`, { waitUntil: "networkidle2" })
    await sleep(1000)
    const heading = await page.$eval("h1.heading", (h1) => ({
      img: !!h1.querySelector("img"),
      spanVisible: !h1.querySelector("span")?.classList.contains("sr-only"),
    }))
    expect(heading).toEqual({ img: true, spanVisible: false })
  })

  it("protected pages don't leak content to anonymous visitors", async () => {
    await page.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
    await sleep(2500)
    const text = await bodyText(page)
    // no dream data, no charts — the visitor is bounced/asked to log in
    expect(text).not.toContain("matching dream")
  })

  it("homepage stats are aggregates only — no dream rows in the HTML (issue #11)", async () => {
    await page.goto(BASE, { waitUntil: "networkidle2" })
    await sleep(1500)
    // regression: raw dreams used to be serialized into __NEXT_DATA__;
    // seeded dream content must never appear in the public page source
    const html = await page.content()
    expect(html).not.toContain("flitting and fluttering")
    expect(html).not.toContain("Zhuang Zhou")
    // ...while the aggregate sentence still renders
    const text = await bodyText(page)
    expect(
      text.includes("Last month we've collected") || text.includes("No dreams last month")
    ).toBe(true)
  })

  it("anonymous visitors cannot call the getDreams RPC (issue #11 sibling)", async () => {
    await page.goto(BASE, { waitUntil: "networkidle2" })
    // regression: getDreams had no authorize() and returned ALL users' dreams
    // to anonymous sessions — even with a valid anti-csrf token this must 401
    const result = await page.evaluate(async () => {
      const antiCsrf = document.cookie
        .split("; ")
        .find((cookie) => cookie.includes("AntiCsrfToken"))
        ?.split("=")[1]
      const response = await fetch("/api/rpc/getDreams", {
        method: "POST",
        headers: { "Content-Type": "application/json", "anti-csrf": antiCsrf ?? "" },
        body: JSON.stringify({ params: {} }),
      })
      const json = await response.json().catch(() => null)
      return { status: response.status, json }
    })
    expect(result.json?.result ?? null).toBeNull()
    expect(result.json?.error || result.status >= 401).toBeTruthy()
  })
})

// What a crawler reads: the server's own HTML, before any script runs (no browser needed)
describe("what search engines read", () => {
  const html = async (path: string) => {
    const response = await fetch(`${BASE}${path}`, { redirect: "manual" })
    return { status: response.status, text: await response.text() }
  }
  // every <meta> of the page as its attributes
  const metas = (text: string) =>
    [...text.matchAll(/<meta\s([^>]*?)\/?>/g)].map(([, attributes]) =>
      Object.fromEntries(
        [...attributes!.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value])
      )
    )
  const named = (text: string, key: string) =>
    metas(text)
      .filter((meta) => meta.name === key || meta.property === key)
      .map((meta) => meta.content)
  const jsonLd = (text: string) =>
    [...text.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/g)].map(
      ([, json]) => JSON.parse(json!)
    )

  it("the home page has a description of its own and says what the site is in its title", async () => {
    const { text } = await html("/")
    expect(text).toMatch(
      /<title[^>]*>An online journal for your dreams and beyond \| dreamingsheep<\/title>/
    )
    const [description] = named(text, "description")
    expect(description).not.toBe("dreamingsheep, an online journal for your dreams and beyond")
    expect(description!.length).toBeGreaterThan(70)
    expect(description!.length).toBeLessThanOrEqual(160)
    expect(jsonLd(text)[0]?.description).toBe(description)
  })

  it("keeps the private pages and the account helpers out of search results", async () => {
    for (const path of [
      "/forgot-password",
      "/reset-password",
      "/verify-user",
      "/dreams",
      "/symbols",
      "/stats",
      "/search",
      "/settings",
    ]) {
      const { status, text } = await html(path)
      if (status !== 200) continue // a redirect says nothing to index
      expect(named(text, "robots"), path).toEqual(["noindex"])
    }
    for (const path of ["/", "/faq", "/blog", "/signup", "/privacy-policy", "/terms-of-service"]) {
      expect(named((await html(path)).text, "robots"), path).toEqual([])
    }
  })

  it("a post is an article, with its day and structured data", async () => {
    const { text } = await html("/blog/use-case-four-dreaming-offline")
    expect(named(text, "og:type")).toEqual(["article"])
    expect(named(text, "article:published_time")).toEqual(["2026-10-09"])
    expect(named(text, "robots")).toEqual([])
    const [posting] = jsonLd(text)
    expect(posting).toMatchObject({
      "@type": "BlogPosting",
      headline: "Use case four: Dreaming offline",
      datePublished: "2026-10-09",
      url: "https://dreamingsheep.net/blog/use-case-four-dreaming-offline",
      author: { name: "dreamingsheep" },
    })
    expect(named((await html("/")).text, "og:type")).toEqual(["website"])
  })

  it("tells a picture's real size, and no size for a picture it only has the address of", async () => {
    const dna = (await html("/blog/dreamingsheep-v1-0-1-released")).text
    expect(named(dna, "og:image:width")[0]).toBe("181")
    expect(named(dna, "og:image:height")[0]).toBe("313")
    const home = (await html("/")).text
    expect(named(home, "og:image:width")).toEqual(["1200"])
    expect(named(home, "og:image:height")).toEqual(["630"])
    // a picture on another site: its address only, and the next picture (the blog's own cover,
    // 1200 wide) comes with its size
    const backstory = metas((await html("/blog/backstory-the-beginnings")).text).filter((meta) =>
      meta.property?.startsWith("og:image")
    )
    expect(backstory[0]?.content).toMatch(/^https:\/\/images\.pexels\.com\//)
    expect(backstory.map((meta) => meta.property)).toEqual([
      "og:image",
      "og:image",
      "og:image:width",
      "og:image:height",
    ])
    // X reads its card's picture by name
    expect(metas(home).filter((meta) => meta.name === "twitter:image")).toHaveLength(1)
  })

  it("the Terms of Service share a cover of their own, with its size", async () => {
    const terms = (await html("/terms-of-service")).text
    expect(named(terms, "og:image")).toEqual([
      expect.stringMatching(/\/cover1200x630-terms-of-service\.[^/]*jpg$/),
    ])
    expect(named(terms, "og:image:width")).toEqual(["1200"])
    expect(named(terms, "og:image:height")).toEqual(["630"])
  })

  it("the 404 page says page not found, once, with the site's name in its tab only", async () => {
    const { status, text } = await html("/no-such-page-here")
    expect(status).toBe(404)
    expect(text).toMatch(/<title[^>]*>Page not found \| dreamingsheep<\/title>/)
    // the number is the page's heading, the words are its card's (2026-12-19: the layout of
    // every other page, where "404 page not found" used to be one centered line)
    expect(text).toMatch(/<h1[^>]*>(?:<[^>]*>)*404</)
    // handwritten, like every other page's title (the words are still there, for a screen
    // reader and for a picture that does not load)
    expect(text).toMatch(/<h1[^>]*><img[^>]*alt="404"/)
    // once, as the card's own title: without the site's name, which is for the tab
    expect(text.split(">Page not found<")).toHaveLength(2)
    // nothing a search engine should keep
    expect(named(text, "robots")).toEqual(["noindex"])
  })
})

// The error pages have the layout of every other page (maintainer, 2026-12-19): the sheep and
// the site's name, the number as the page's title, a card, and a sheep under it that shows the
// way back. It is the one hardcoded sheep that has links for a visitor who is not logged in: a
// lost visitor has nowhere else to go (the top bar is for logged-in users).
describe("the page that is not there", () => {
  let browser: Browser
  let page: Page
  const lost = async (width = 1280, height = 900) => {
    await page.setViewport({ width, height })
    await page.goto(`${BASE}/no-such-page-here`, { waitUntil: "networkidle2" })
    await page.waitForSelector("[data-sheep-bubble]", { timeout: 30_000 })
    await sleep(500)
    return page.evaluate(() => {
      const top = (selector: string) =>
        Math.round(document.querySelector(selector)!.getBoundingClientRect().top)
      const bubble = document.querySelector("[data-sheep-bubble]")!
      const header = document.querySelector("header")
      return {
        heading: document.querySelector("h1")?.textContent,
        card: document.querySelector(".MuiCardHeader-title")?.textContent,
        says: bubble.textContent ?? "",
        links: [...bubble.querySelectorAll("a")].map((link) => link.getAttribute("href")),
        // the room above the first thing on the page, under the top bar where there is one
        above:
          top('img[alt="error sheep"]') -
          (header ? Math.round(header.getBoundingClientRect().bottom) : 0),
        // and the room between the last thing and the footer's line
        below: Math.round(
          document.querySelector(".footer-stripe")!.getBoundingClientRect().top -
            bubble.getBoundingClientRect().bottom
        ),
        order: [
          top('img[alt="error sheep"]'),
          top("h1"),
          top(".MuiCard-root"),
          top("[data-sheep-bubble]"),
        ],
      }
    })
  }

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
  })
  afterAll(async () => {
    await browser?.close()
  })

  it("logged out: 404, the card, and a sheep that links home, to the FAQ and to the blog", async () => {
    const shown = await lost()
    expect(shown.heading).toBe("404")
    expect(shown.card).toBe("Page not found")
    expect(shown.links).toEqual(["/", "/faq", "/blog"])
    // ordinary English, like every line of the sheep, and no word of AI on a public page
    expect(shown.says).toMatch(/^[A-Z].*\.$/)
    expect(shown.says).not.toMatch(/\bAI\b/)
    // top to bottom: sheep, number, card, the sheep's line
    expect(shown.order).toEqual([...shown.order].sort((a, b) => a - b))
    // there is no top bar for a visitor: the page brings its own room at the top
    expect(shown.above).toBeGreaterThanOrEqual(40)
    // and one of the links leads where it says, in the same tab
    await page.evaluate(() =>
      (document.querySelector('[data-sheep-bubble] a[href="/faq"]') as HTMLElement).click()
    )
    await page.waitForFunction(() => window.location.pathname === "/faq", { timeout: 15_000 })
  })

  it("is centered between the top and the footer when the window has room to spare", async () => {
    const tall = await lost(1280, 1500)
    expect(tall.above).toBeGreaterThan(150)
    // the quote above the footer's line takes its share below: the two are of one order
    expect(Math.abs(tall.above - tall.below)).toBeLessThan(160)
    // and on a short window nothing is pushed off the top
    const short = await lost(1280, 600)
    expect(short.above).toBeGreaterThanOrEqual(40)
  })

  it("on a phone the card and the sheep's bubble stay inside the window", async () => {
    await lost(320, 700)
    const overflow = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      window: window.innerWidth,
      bubbleRight: Math.round(
        document.querySelector("[data-sheep-bubble]")!.getBoundingClientRect().right
      ),
    }))
    expect(overflow.page).toBeLessThanOrEqual(overflow.window)
    expect(overflow.bubbleRight).toBeLessThanOrEqual(overflow.window)
  })

  it("logged in: the same page under the top bar, and the way back is the journal or Search", async () => {
    await page.setViewport({ width: 1280, height: 900 })
    await login(page)
    const shown = await lost()
    expect(shown.heading).toBe("404")
    expect(shown.card).toBe("Page not found")
    expect(shown.links).toEqual(["/dreams", "/search"])
    expect(shown.says).toMatch(/^[A-Z].*\.$/)
    expect(shown.above).toBeGreaterThanOrEqual(40)
    const tall = await lost(1280, 1500)
    expect(tall.above).toBeGreaterThan(150)
  })
})

// A page that crashed is shown by the app's error boundary, in the layout of the page that is
// not there and with the same sheep. The boundary keeps what it caught until it is told to let
// go, and a link is not a reload: until the review of 2026-12-19 a click on the sheep's way back
// (or on the top bar, or the footer) changed the address and left the error page where it was.
describe("a page that could not be shown", () => {
  let browser: Browser
  let page: Page
  // while this is on, the journal cannot be asked for its dreams: the server "fails"
  let failing = false
  const shown = () =>
    page.evaluate(() => ({
      path: window.location.pathname,
      heading: document.querySelector("h1")?.textContent ?? null,
      card: document.querySelector(".MuiCardHeader-title")?.textContent ?? null,
      errorSheep: !!document.querySelector('img[alt="error sheep"]'),
      // the boundary's own login says so above its form (a public page has a login box too)
      expired: document.body.innerText.includes("Your session expired"),
      cards: document.querySelectorAll("[data-card-id]").length,
      rangeButtons: !!document.querySelector("[data-range-toggle]"),
      sheepLinks: [...document.querySelectorAll("[data-sheep-bubble] a")].map((link) =>
        link.getAttribute("href")
      ),
      sameDocument: (window as unknown as { sameDocument?: boolean }).sameDocument === true,
    }))
  const click = (selector: string) =>
    page.evaluate((selector) => {
      const link = document.querySelector(selector) as HTMLElement | null
      if (!link) throw new Error(`nothing to click at ${selector}`)
      link.click()
    }, selector)
  // whatever replaces this document takes the mark with it
  const mark = () =>
    page.evaluate(() => {
      ;(window as unknown as { sameDocument?: boolean }).sameDocument = true
    })

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
    await page.setViewport({ width: 1280, height: 900 })
    await page.setRequestInterception(true)
    page.on("request", (request: HTTPRequest) => {
      if (failing && request.url().endsWith("/api/rpc/getDreams")) {
        void request.respond({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            json: { error: { name: "Error", message: "staged by the test", statusCode: 500 } },
          }),
        })
      } else void request.continue()
    })
  })
  afterAll(async () => {
    await browser?.close()
  })

  it("the login a private page shows a visitor lets go when a link is followed", async () => {
    await page.goto(`${BASE}/dreams`, { waitUntil: "networkidle2" })
    await page.waitForFunction(() => document.body.innerText.includes("Your session expired"), {
      timeout: 30_000,
    })
    await mark()
    await click('.footer-stripe a[href="/faq"]')
    await page.waitForFunction(() => window.location.pathname === "/faq", { timeout: 15_000 })
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => undefined)
    await sleep(1000)
    // the FAQ itself, not the "log in" of the page left behind under the FAQ's address
    const faq = await shown()
    expect(faq.expired).toBe(false)
    expect(faq.heading).toBe("FAQ")
    expect(faq.cards).toBeGreaterThan(5)
    expect(faq.sameDocument).toBe(true)
  })

  it("the way back out of a crashed page leads somewhere, and the page can be tried again", async () => {
    await login(page)
    failing = true
    await page.goto(`${BASE}/stats`, { waitUntil: "networkidle2" })
    // the request is tried a few times before the page gives up
    await page.waitForFunction(
      () => document.querySelector(".MuiCardHeader-title")?.textContent === "Something went wrong",
      { timeout: 60_000 }
    )
    await page.waitForSelector("[data-sheep-bubble] a", { timeout: 15_000 })
    const crashed = await shown()
    expect(crashed.heading).toBe("500")
    expect(crashed.errorSheep).toBe(true)
    expect(crashed.sheepLinks).toEqual(["/dreams", "/search"])
    await mark()

    // the server is well again; the sheep's link to the journal shows the journal
    failing = false
    await click('[data-sheep-bubble] a[href="/dreams"]')
    await page.waitForFunction(() => window.location.pathname === "/dreams", { timeout: 15_000 })
    await page.waitForFunction(
      () =>
        !document.querySelector('img[alt="error sheep"]') &&
        [...document.querySelectorAll("button")].some((button) =>
          button.textContent?.includes("New dream")
        ),
      { timeout: 30_000 }
    )

    // and the top bar leads back to the page that crashed: asked again, it shows its charts,
    // not the error it remembers
    await click('header a[href="/stats"]')
    await page.waitForFunction(() => window.location.pathname === "/stats", { timeout: 15_000 })
    await page.waitForFunction(() => !!document.querySelector("[data-range-toggle]"), {
      timeout: 30_000,
    })
    // the charts had their say by now: an error remembered from before would be back on the page
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 30_000 }).catch(() => undefined)
    await sleep(1500)
    const back = await shown()
    expect(back.errorSheep).toBe(false)
    expect(back.card).not.toBe("Something went wrong")
    expect(back.rangeButtons).toBe(true)
    // all of it without a reload
    expect(back.sameDocument).toBe(true)
  })
})

// The site's two videos (the FAQ's, a blog post's) ask YouTube for nothing until their play button
// is pressed: the Privacy Policy names no YouTube, and the click is the visitor's own choice, like
// following a link there. Then the privacy-enhanced player comes, and starts.
describe("videos from YouTube", () => {
  let browser: Browser

  beforeAll(async () => {
    browser = await launchBrowser()
  })

  afterAll(async () => {
    await browser.close()
  })

  for (const path of ["/faq", "/blog/the-explainer-video-is-still-in-the-works"]) {
    it(`${path} asks YouTube for nothing until play is pressed`, async () => {
      const toYouTube: string[] = []
      const listener = (request: HTTPRequest) => {
        if (/youtube|ytimg|googlevideo/.test(new URL(request.url()).hostname)) {
          toYouTube.push(request.url())
        }
      }
      // a tab of its own: a player of the test before keeps sending as its page goes away
      const page = await newPage(browser)
      page.on("request", listener)
      try {
        await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" })
        await sleep(1000)
        expect(toYouTube).toEqual([])
        await page.click("[data-youtube-video] button")
        const frame = await page.waitForSelector("[data-youtube-video] iframe")
        const src = await frame!.evaluate((element) => (element as HTMLIFrameElement).src)
        expect(src).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?autoplay=1/)
        expect(src).not.toContain("si=")
      } finally {
        await page.close()
      }
    })
  }
})

describe("Google Analytics", () => {
  let browser: Browser
  let page: Page

  beforeAll(async () => {
    browser = await launchBrowser()
    page = await newPage(browser)
  })

  afterAll(async () => {
    await browser.close()
  })

  it("sends nothing from a host that is not dreamingsheep.net", async () => {
    const toGoogle: string[] = []
    page.on("request", (request) => {
      if (/googletagmanager\.com|google-analytics\.com/.test(request.url())) {
        toGoogle.push(request.url())
      }
    })
    await page.goto(`${BASE}/`, { waitUntil: "networkidle2" })
    await sleep(1500)
    expect(toGoogle).toEqual([])
    expect(await page.evaluate(() => "dataLayer" in window)).toBe(false)
  })
})
