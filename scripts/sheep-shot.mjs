// A studio for pictures of the electric sheep (the blog's, a social card, a slide): one card of
// the site with the sheep on it and its bubble, alone on a plain background, zoomed, framed where
// you want it, the bubble saying what you want. Nothing is sent anywhere: the words are put into
// the page, the sheep is never asked.
//
//   node scripts/sheep-shot.mjs                      the defaults: a dream found on Search
//   FIND="Joy of Fish" SAYS="Hello." node scripts/sheep-shot.mjs
//   PAGE="/symbols?id=12" SIZE=1200x630 ZOOM=2 node scripts/sheep-shot.mjs
//   LOGIN=0 PAGE="/faq?id=<a card's slug>" node scripts/sheep-shot.mjs
//
// It needs a running site (`npm run dev`, or a production build: `npm run build && npm start`),
// and logs in as the seeded demo account (zhuangzi, localhost only). On a database where that
// account holds dreams of your own, the picture can show them: look before you share it.
// Firefox is the default browser: `npx playwright install firefox` once if it is missing.
//
// The blog post use-case-five-dream-interpretation's picture, for example (its bubble with the
// chat box, as wide as leaves the sheep's margin on the right too, centred top to bottom):
//   FIND="Debate on the Joy of Fish" \
//   SAYS="I'm the electric sheep, your dream copilot, not an oracle." \
//   NARROW=1 CARD_WIDER=6 DATE="Thu Feb 05 2026" TYPE_ICON=lucidicon-zzz \
//   CHAT=1 BUBBLE_WIDTH=430 CARD_AT=230,100 node scripts/sheep-shot.mjs
//
// Every knob is an environment variable:
//   BASE          the site (default http://localhost:3000)
//   PAGE          an address on it; the sheep stands on the card it names (`?id=`) or on the
//                 page's first card (default: Search for FIND)
//   FIND          words that find the dream on Search (default "Joy of Fish"), when PAGE is unset
//   LOGIN         "1" (default): logged in as the demo account; "0": a logged-out visitor
//   SAYS          what the bubble says, as plain text (empty: what the site shows there, with its
//                 icons, links and footer)
//   CHAT          "1": with SAYS, the bubble keeps its chat box under the words (empty, its
//                 placeholder showing); "0" (default): the words alone
//   OUT           where the PNG goes (default: sheep-shot.png in the system's temp folder)
//   BACKGROUND    the plain colour around the card (default #0097a7)
//   SIZE          "800": 800 x 800 pixels; "1200x630": that wide and that high
//   ZOOM          how much larger than on a desktop screen (default 1.57)
//   CARD_AT       "x,y": where the card's top left corner lands in the picture, in picture
//                 pixels (default 230,125): the padding. The card runs out of the picture on the
//                 right when it is wider than what is left; the sheep stands in the card's left
//                 margin, about 160px before the zoom, so a smaller x cuts it
//   BUBBLE_WIDTH  the bubble's width in px before the zoom (default 275)
//   VIEWPORT      the window's width in px before the zoom (default 1179): where the text wraps
//   FOLD          "1" (default): a dream folded to its three lines; "0": the whole dream
//   NARROW        "1": the card at its resting width (the card the sheep stands on is 16px wider
//                 on each side in the app; alone in a picture only the text's wrapping tells)
//   CARD_WIDER    px added to the card on its right, out of the picture: moves where its text
//                 wraps and nothing else
//   DATE          a dream card's date under its title, as the card writes it
//   TYPE_ICON     a dream card's icon of its type, a lucidicon class (lucidicon-zzz, ...)
//   BROWSER_TYPE  "firefox" (default) or "chromium"
import { chromium, firefox } from "@playwright/test"
import { tmpdir } from "os"
import { join } from "path"

const env = (name, fallback) => (process.env[name] === undefined ? fallback : process.env[name])
const BASE = env("BASE", "http://localhost:3000").replace(/\/$/, "")
const FIND = env("FIND", "Joy of Fish")
const PAGE = env("PAGE", `/search?q=${encodeURIComponent(FIND)}`)
const LOGIN = env("LOGIN", "1") === "1"
const SAYS = env("SAYS", "")
const CHAT = env("CHAT", "0") === "1"
const OUT = env("OUT", join(tmpdir(), "sheep-shot.png"))
const BACKGROUND = env("BACKGROUND", "#0097a7")
const [WIDTH, HEIGHT = WIDTH] = env("SIZE", "800").split("x").map(Number)
const ZOOM = Number(env("ZOOM", 1.57))
const CARD_AT = env("CARD_AT", "230,125").split(",").map(Number)
const BUBBLE_WIDTH = Number(env("BUBBLE_WIDTH", 275))
const VIEWPORT = Number(env("VIEWPORT", 1179))
const FOLD = env("FOLD", "1") === "1"
const NARROW = env("NARROW", "0") === "1"
const CARD_WIDER = Number(env("CARD_WIDER", 0))
const DATE = env("DATE", "")
const TYPE_ICON = env("TYPE_ICON", "")
const BROWSER_TYPE = { firefox, chromium }[env("BROWSER_TYPE", "firefox")]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

if (!BROWSER_TYPE) throw new Error('BROWSER_TYPE is "firefox" or "chromium"')
if ([WIDTH, HEIGHT, ZOOM, ...CARD_AT].some((number) => !Number.isFinite(number))) {
  throw new Error('SIZE is "800" or "1200x630", ZOOM a number, CARD_AT "x,y"')
}

const browser = await BROWSER_TYPE.launch()
try {
  const context = await browser.newContext({
    viewport: { width: VIEWPORT, height: 1000 },
    deviceScaleFactor: ZOOM,
  })
  const page = await context.newPage()
  if (LOGIN) {
    await page.goto(BASE, { waitUntil: "networkidle" })
    await page.fill('input[name="email"]', "zhuangzi@dreamingsheep.net")
    await page.fill('input[name="password"]', "zhuangzi")
    await Promise.all([
      page.waitForURL((url) => url.pathname.startsWith("/dreams"), { timeout: 60000 }),
      page.keyboard.press("Enter"),
    ])
  }
  await page.goto(`${BASE}${PAGE}`, { waitUntil: "networkidle" })
  await page.waitForSelector('[data-electric-sheep="standing"]', { timeout: 20000 })
  // a card link scrolls to its card first
  await sleep(1500)

  // the sheep, its card and its bubble: on a dream or a symbol the sheep and the card share a
  // wrapper; on a hand-written page (the FAQ, the legal pages, the blog index) the sheep and its
  // bubble come right after the card
  const found = await page.evaluate((fold) => {
    const shown = (element) => element.getBoundingClientRect().width > 0
    const sheep = [...document.querySelectorAll('[data-electric-sheep="standing"]')].find(shown)
    if (!sheep) return "no sheep stands on a card of this page"
    const card =
      sheep.closest("div.relative")?.querySelector(":scope > .MuiCard-root") ??
      sheep.closest("[data-sheep-says]")?.previousElementSibling
    if (!card) return "the sheep stands on no card here"
    const bubble = [...document.querySelectorAll("[data-sheep-bubble]")].find(
      (one) => shown(one) && sheep.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING
    )
    if (!bubble) return "the sheep has no bubble here"
    sheep.setAttribute("data-stage", "sheep")
    card.setAttribute("data-stage", "card")
    bubble.setAttribute("data-stage", "bubble")
    // the sheep's card shows the whole dream: its own "less" folds it to three lines
    const less = card.querySelector('[data-card-more][aria-expanded="true"]')
    if (fold && less) less.click()
    return null
  }, FOLD)
  if (found) throw new Error(`${found}: ${BASE}${PAGE}`)
  // the sheep's drawing loads lazily: far down a page (the FAQ's) it is not there until the
  // window comes near it
  await page.evaluate(async () => {
    const images = [...document.querySelectorAll("[data-stage] img")]
    for (const image of images) image.loading = "eager"
    document.querySelector('[data-stage="card"]').scrollIntoView({ block: "center" })
    await Promise.all(images.map((image) => image.decode().catch(() => null)))
  })
  await sleep(800)

  const was = await page.evaluate(
    ({ says, chat, background, bubbleWidth, date, typeIcon, narrow, wider }) => {
      const sheep = document.querySelector('[data-stage="sheep"]')
      const card = document.querySelector('[data-stage="card"]')
      const bubble = document.querySelector('[data-stage="bubble"]')
      // alone on a plain background
      const style = document.createElement("style")
      style.textContent = `
        html, body, #__next { background: ${background} !important; background-image: none !important; }
        body * { visibility: hidden !important; }
        [data-stage], [data-stage] * { visibility: visible !important; }
        [data-electric-sheep="hanging"] { display: none !important; }
      `
      document.head.appendChild(style)
      if (says) {
        // the bubble's words alone (no chat box unless asked for, no other footer)
        const words = bubble.querySelector(".MuiCardContent-root")
        // the line keeps its own element: the bubble's text style is on it
        const line = words.querySelector(".MuiTypography-root") ?? words
        line.textContent = says
        for (const other of [...words.children])
          if (other !== line && !other.contains(line)) other.remove()
        // the card's padding is its last child's: 16px all around, like a bubble without a footer
        if (!chat) words.style.padding = "16px"
        for (const footer of bubble.querySelectorAll(".MuiCardActions-root"))
          if (!(chat && footer.querySelector("[data-chat-box]"))) footer.remove()
      }
      bubble.style.width = `${bubbleWidth}px`
      // the caret is two borders meeting in the middle: at a zoom that is no whole number a
      // hairline shows between them. For the picture it is one shape of the same size and colour
      const caret = bubble.querySelector("[data-bubble-caret]")
      if (caret) {
        const colour = getComputedStyle(caret).borderBottomColor
        const { width, height } = caret.getBoundingClientRect()
        Object.assign(caret.style, {
          border: "0",
          width: `${width}px`,
          height: `${height + 1}px`,
          marginBottom: "-1px",
          background: colour,
          clipPath: "polygon(50% 0, 100% 100%, 0 100%)",
        })
      }
      if (wider) card.style.marginRight = `${-wider}px`
      if (narrow) {
        card.classList.remove("-mx-4")
        sheep.classList.remove("md:mr-4")
      }
      // a dream's date under its title, and the icon of its type
      const was = {}
      const subheader = card.querySelector(".MuiCardHeader-subheader")
      if (date && subheader) {
        was.date = subheader.textContent
        subheader.textContent = date
      }
      if (typeIcon) {
        // the type is the fourth of the row: time, mood, recall, type
        const type = card.querySelectorAll(".MuiCardActions-root [class*='lucidicon-']")[3]
        const now = type && [...type.classList].find((name) => name.startsWith("lucidicon-"))
        if (now) {
          was.typeIcon = now
          type.classList.replace(now, typeIcon)
        }
      }
      window.scrollTo(0, 0)
      return was
    },
    {
      says: SAYS,
      chat: CHAT,
      background: BACKGROUND,
      bubbleWidth: BUBBLE_WIDTH,
      date: DATE,
      typeIcon: TYPE_ICON,
      narrow: NARROW,
      wider: CARD_WIDER,
    }
  )
  // the card moves to its new width in a transition: measured once it rests
  await sleep(800)
  const frame = await page.evaluate(() => {
    const box = (element) => {
      const rect = element.getBoundingClientRect()
      return {
        left: Math.round(rect.left + scrollX),
        top: Math.round(rect.top + scrollY),
        right: Math.round(rect.right + scrollX),
        bottom: Math.round(rect.bottom + scrollY),
      }
    }
    // where the card text's first lines start, in characters (numbers only: the text may be a
    // dream of your own)
    const text = document.querySelector(
      '[data-stage="card"] .MuiCardContent-root .MuiTypography-root'
    )
    const node = text && [...text.childNodes].find((one) => one.nodeType === Node.TEXT_NODE)
    const lines = []
    if (node) {
      const range = document.createRange()
      let top = null
      for (const word of node.data.matchAll(/\S+/g)) {
        range.setStart(node, word.index)
        range.setEnd(node, word.index + 1)
        const rect = range.getClientRects()[0]
        if (!rect || rect.height === 0) continue
        if (top === null || rect.top > top + 4) lines.push(word.index)
        top = rect.top
        if (lines.length === 3) break
      }
    }
    return {
      lines,
      card: box(document.querySelector('[data-stage="card"]')),
      sheep: box(document.querySelector('[data-stage="sheep"]')),
      bubble: box(document.querySelector('[data-stage="bubble"]')),
    }
  })
  // the frame: the card's corner where asked, so the sheep and the bubble fall where they do in
  // the app
  const clip = {
    x: frame.card.left - CARD_AT[0] / ZOOM,
    y: frame.card.top - CARD_AT[1] / ZOOM,
    width: WIDTH / ZOOM,
    height: HEIGHT / ZOOM,
  }
  await page.screenshot({ path: OUT, clip, fullPage: true })
  console.log(`written: ${OUT} (${WIDTH}x${HEIGHT})`)
  console.log(JSON.stringify({ ...frame, was }))
} finally {
  await browser.close()
}
