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
// With DEVICE it takes a screenshot for the landing page's device frames instead: the page itself
// at the frame's size (tablet 1214 x 758, mobile 356 x 632), nothing zoomed, a touch screen,
// scrolled to the sheep's bubble, the navbar on top, only the page's own sheep picture hidden. The
// landing page's two last pairs, on the local demo data (2026-12-13; a dream's id is the one of
// its own day there):
//   the electric sheep: a dream, a tip with the offer to interpret it under it, the caption (on
//   the tablet only: on the phone it leaves no room for the card's footer) and the chat box
//     export PAGE="/dreams?date=2026-12-01&id=89" TIP="Psst: you can type to me" OFFER=1
//     DEVICE=tablet CAPTION=1 BUBBLE_AT=588 \
//       OUT=public/assets/screenshot-electric-sheep-tablet.png node scripts/sheep-shot.mjs
//     DEVICE=mobile BUBBLE_AT=575 \
//       OUT=public/assets/screenshot-electric-sheep-mobile.png node scripts/sheep-shot.mjs
//   the welcome of an empty journal, with bedtime tracking on (Robin, a persona of db/demo/)
//     unset TIP OFFER
//     export EMAIL=robin@example.com PASSWORD=sheep-robin PAGE="/dreams?date=2026-12-13"
//     DEVICE=tablet BUBBLE_AT=510 OUT=public/assets/screenshot-welcome-tablet.png \
//       node scripts/sheep-shot.mjs
//     DEVICE=mobile BUBBLE_AT=620 OUT=public/assets/screenshot-welcome-mobile.png \
//       node scripts/sheep-shot.mjs
//
// The FAQ's pictures (public/assets/faq/) are made by scripts/faq-pictures.mjs, which runs this
// one twice a picture: once to measure the card, once at the zoom that makes it 1472 wide.
//
// Every knob is an environment variable:
//   BASE          the site (default http://localhost:3000)
//   PAGE          an address on it; the sheep stands on the card it names (`?id=`) or on the
//                 page's first card (default: Search for FIND)
//   CARD          the card, a CSS selector, where the page ties none to the sheep (Stats: the
//                 sheep has a row of its own under the charts) or another one is wanted
//   DROP          what is taken out of the page before the picture, a CSS selector (its room
//                 goes too: what comes after moves up); `[data-stage="card"]` is the card. All
//                 but a few of Settings' built-in symbols, for example (scripts/ad-images.mjs):
//                 [data-stage="card"] .MuiToggleButtonGroup-root > button:not(:has(.lucidicon-…))
//   ALSO          more of the page in the picture, a CSS selector: shown as the card is and
//                 framed with it (the search field over its results, another card of the list,
//                 an open list of choices). Between them the rest keeps its room: DROP takes it
//                 out
//   SHEEP         "1" (default): the card with the sheep and its bubble; "0": the card alone
//   CLICK         what is clicked before the picture, a CSS selector (each one it finds, in
//                 order): a checkbox of the page, for example Stats' "custom only". Several
//                 steps, separated by ";", are clicked one after the other, each once the page
//                 has settled from the one before: a dream's pencil, then its form's "More", then
//                 its symbols box (its list opens)
//   TYPE          what is typed after the clicks, into what has the focus: a letter in the
//                 symbols box narrows its list
//   FILL          "<a CSS selector>=<words>", several separated by ";": after the clicks, a field
//                 gets the words as if typed (nothing is saved: no Update is pressed), anything
//                 else in place of its own first words (the icons next to them stay). A symbol
//                 renamed for the picture, for example:
//                 FILL='input[name="name"]=nessie; .MuiCardHeader-content=nessie'
//                 (the words have no "=" and no ";")
//   CSS           CSS rules added to the page for the picture: '[data-stage="card"] { background:
//                 white }' keeps the white of a form behind its toggle buttons, cut out of it
//   FIND          words that find the dream on Search (default "Joy of Fish"), when PAGE is unset
//   LOGIN         "1" (default): logged in as the demo account; "0": a logged-out visitor
//   EMAIL         who logs in (default the demo account, zhuangzi@dreamingsheep.net)
//   PASSWORD      their password (default the demo account's)
//   DEVICE        "tablet" or "mobile": a landing page screenshot (above); SIZE, ZOOM, VIEWPORT,
//                 BACKGROUND, CARD_AT, NARROW and CARD_WIDER have no say then
//   BUBBLE_AT     with DEVICE: where the bubble's bottom edge lands, in pixels from the
//                 picture's top (default 24 above its bottom); the navbar covers the top 80
//   HIDE          with DEVICE: what is left out of the picture, a CSS selector (default the page's
//                 own sheep picture, `img[alt$=" sheep"]`); its room stays
//   PICTURE       "<part of an address>=<a file>": every request whose address has that part is
//                 answered with the file, nothing else is asked. A symbol's picture from the
//                 bucket in the picture without an upload: PICTURE="<its file's name>=/tmp/x.png"
//                 (a part without a slash: next/image asks for the picture with its address
//                 encoded)
//   TIP           the first words of a tip of the tour: the sheep is clicked until it says that
//                 tip (the site's own, with its icons)
//   OFFER         "1": with TIP on a card the sheep was brought to (`?id=` in PAGE), the offer to
//                 interpret it stays, under the tip
//   CAPTION       "1": the caption an answer gets ("… is an AI and can be wrong"), above the chat
//                 box
//   SAYS          what the bubble says, as plain text (empty: what the site shows there, with its
//                 icons, links and footer). Two marks draw what an answer or a tip shows:
//                 "[flying|superhero]" a symbol the answer names (its words a link, the icon
//                 after them), "{c-3po}" an icon in the colour of the words, as in a tip, right
//                 after the word it is glued to; the name after the bar and in the braces is a
//                 lucidicon's (src/styles/fonts.css)
//   CHAT          "1": with SAYS, the bubble keeps its chat box under the words (empty, its
//                 placeholder showing); "0" (default): the words alone
//   OUT           where the PNG goes (default: sheep-shot.png in the system's temp folder)
//   BACKGROUND    the plain colour around the card (default #0097a7); "transparent": none, for a
//                 picture to be laid over another (scripts/ad-images.mjs does); Chromium takes
//                 it, Firefox cannot
//   BACKDROP      a picture laid behind the finished shot instead, cut to cover it: the blurred
//                 canvas of the blog's and the FAQ's pictures (public/assets/
//                 background-canvas-blur.jpg), so the page's own canvas is not drawn twice. The
//                 shot is taken on a transparent background (BACKGROUND has no say, Chromium);
//                 an OUT ending in .jpg is written as a JPEG (QUALITY, default 88)
//   SIZE          "800": 800 x 800 pixels; "1200x630": that wide and that high; "fit": as large
//                 as the card, the sheep and the bubble, PAD around them (CARD_AT has no say then)
//   PAD           with SIZE=fit: the room around them, in picture pixels (default 24)
//   WIDE          with BACKDROP: the picture is that wide (the FAQ's are 1472: twice the 736px of
//                 a card's content on a desktop), the shot in its middle, the backdrop at its
//                 sides. ZOOM then makes the shot that wide, or as tall as it is wide, PAD
//                 included: run it once at ZOOM=1 and take the card's size from what it prints
//                 (scripts/faq-pictures.mjs does)
//   ZOOM          how much larger than on a desktop screen (default 1.57)
//   CARD_AT       "x,y": where the card's top left corner lands in the picture, in picture
//                 pixels (default 230,125): the padding. The card runs out of the picture on the
//                 right when it is wider than what is left; the sheep stands in the card's left
//                 margin, about 160px before the zoom, so a smaller x cuts it
//   BUBBLE_WIDTH  the bubble's width in px before the zoom (default 275)
//   VIEWPORT      the window's width in px before the zoom (default 1179): where the text wraps
//   VIEWPORT_HEIGHT  the window's height in px before the zoom (default 1000): a list that
//                 opens (the symbols box's) opens downwards only where the window has room for it
//   FOLD          "1" (default): a dream folded to its three lines; "0": the whole dream
//   NARROW        "1": the card at its resting width (the card the sheep stands on is 16px wider
//                 on each side in the app; alone in a picture only the text's wrapping tells)
//   CARD_WIDER    px added to the card on its right, out of the picture: moves where its text
//                 wraps and nothing else
//   DATE          a dream card's date under its title, as the card writes it
//   TYPE_ICON     a dream card's icon of its type, a lucidicon class (lucidicon-zzz, ...)
//   BROWSER_TYPE  "firefox" (default; "chromium" with a transparent BACKGROUND) or "chromium"
import { chromium, firefox } from "@playwright/test"
import { readFileSync } from "fs"
import { tmpdir } from "os"
import { join } from "path"

const env = (name, fallback) => (process.env[name] === undefined ? fallback : process.env[name])
// the landing page's device frames take screenshots of exactly these sizes
const DEVICES = { tablet: [1214, 758], mobile: [356, 632] }
const DEVICE = env("DEVICE", "")
const BASE = env("BASE", "http://localhost:3000").replace(/\/$/, "")
const FIND = env("FIND", "Joy of Fish")
const PAGE = env("PAGE", `/search?q=${encodeURIComponent(FIND)}`)
const CARD = env("CARD", "")
const DROP = env("DROP", "")
const ALONE = env("SHEEP", "1") === "0"
// the steps of CLICK, one selector each
const CLICKS = env("CLICK", "")
  .split(";")
  .map((step) => step.trim())
  .filter(Boolean)
const ALSO = env("ALSO", "")
const TYPE = env("TYPE", "")
const FILLS = env("FILL", "")
  .split(";")
  .map((step) => step.trim())
  .filter(Boolean)
  .map((step) => [step.slice(0, step.lastIndexOf("=")), step.slice(step.lastIndexOf("=") + 1)])
const CSS = env("CSS", "")
const LOGIN = env("LOGIN", "1") === "1"
const EMAIL = env("EMAIL", "zhuangzi@dreamingsheep.net")
const PASSWORD = env("PASSWORD", "zhuangzi")
const SAYS = env("SAYS", "")
const CHAT = env("CHAT", "0") === "1"
const TIP = env("TIP", "")
const OFFER = env("OFFER", "0") === "1"
const CAPTION = env("CAPTION", "0") === "1"
const OUT = env("OUT", join(tmpdir(), "sheep-shot.png"))
const PICTURE = env("PICTURE", "")
const BACKDROP = DEVICE ? "" : env("BACKDROP", "")
const BACKGROUND = BACKDROP ? "transparent" : env("BACKGROUND", "#0097a7")
const QUALITY = Number(env("QUALITY", 88))
const FIT = !DEVICE && env("SIZE", "") === "fit"
const PAD = Number(env("PAD", 24))
const WIDE = BACKDROP ? Number(env("WIDE", 0)) : 0
const [WIDTH, HEIGHT = WIDTH] =
  DEVICES[DEVICE] ?? (FIT ? [0, 0] : env("SIZE", "800").split("x").map(Number))
const ZOOM = DEVICE ? 1 : Number(env("ZOOM", 1.57))
const CARD_AT = env("CARD_AT", "230,125").split(",").map(Number)
const BUBBLE_WIDTH = Number(env("BUBBLE_WIDTH", DEVICE ? 0 : 275))
const BUBBLE_AT = Number(env("BUBBLE_AT", HEIGHT - 24))
const HIDE = env("HIDE", 'img[alt$=" sheep"]')
const VIEWPORT = DEVICE ? WIDTH : Number(env("VIEWPORT", 1179))
const VIEWPORT_HEIGHT = DEVICE ? HEIGHT : Number(env("VIEWPORT_HEIGHT", 1000))
// the drawing has two poses and CSS shows one: standing from md (900px) up, hanging below
const POSE = VIEWPORT < 900 ? "hanging" : "standing"
const FOLD = env("FOLD", "1") === "1"
const NARROW = !DEVICE && env("NARROW", "0") === "1"
const CARD_WIDER = DEVICE ? 0 : Number(env("CARD_WIDER", 0))
const DATE = env("DATE", "")
const TYPE_ICON = env("TYPE_ICON", "")
const BROWSER_TYPE = { firefox, chromium }[
  env("BROWSER_TYPE", BACKGROUND === "transparent" ? "chromium" : "firefox")
]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
// the caption under an answer, the site's own words (src/electricSheep/copy.ts)
const COPY = readFileSync(new URL("../src/electricSheep/copy.ts", import.meta.url), "utf8")
const CAPTION_TEXT = COPY.match(/export const BUBBLE_CAPTION =\s*"([^"]*)"/)?.[1]

if (!BROWSER_TYPE) throw new Error('BROWSER_TYPE is "firefox" or "chromium"')
if (BROWSER_TYPE === firefox && BACKGROUND === "transparent")
  throw new Error("a transparent BACKGROUND needs BROWSER_TYPE=chromium")
if (DEVICE && !DEVICES[DEVICE]) throw new Error('DEVICE is "tablet" or "mobile"')
if (
  [WIDTH, HEIGHT, ZOOM, BUBBLE_AT, PAD, WIDE, VIEWPORT_HEIGHT, ...CARD_AT].some(
    (number) => !Number.isFinite(number)
  )
) {
  throw new Error(
    'SIZE is "800", "1200x630" or "fit"; ZOOM, BUBBLE_AT, PAD, WIDE, VIEWPORT_HEIGHT numbers; ' +
      'CARD_AT "x,y"'
  )
}
if (CAPTION && !CAPTION_TEXT) throw new Error("BUBBLE_CAPTION is not in copy.ts any more")
if (FILLS.some(([selector]) => !selector)) throw new Error('FILL is "<a CSS selector>=<words>"')

const browser = await BROWSER_TYPE.launch()
try {
  const context = await browser.newContext({
    viewport: { width: VIEWPORT, height: VIEWPORT_HEIGHT },
    deviceScaleFactor: ZOOM,
    // the device frames are touch screens: there the time pickers are their mobile kind
    hasTouch: !!DEVICE,
  })
  if (PICTURE) {
    const at = PICTURE.lastIndexOf("=")
    const [part, file] = [PICTURE.slice(0, at), PICTURE.slice(at + 1)]
    if (at < 1 || !file) throw new Error('PICTURE is "<part of an address>=<a file>"')
    await context.route(
      (url) => url.href.includes(part),
      (route) => route.fulfill({ path: file })
    )
  }
  const page = await context.newPage()
  if (LOGIN) {
    await page.goto(BASE, { waitUntil: "networkidle" })
    await page.fill('input[name="email"]', EMAIL)
    await page.fill('input[name="password"]', PASSWORD)
    await Promise.all([
      page.waitForURL((url) => url.pathname.startsWith("/dreams"), { timeout: 60000 }),
      page.keyboard.press("Enter"),
    ])
  }
  await page.goto(`${BASE}${PAGE}`, { waitUntil: "networkidle" })
  await page.waitForSelector(`[data-electric-sheep="${POSE}"]`, { timeout: 20000 })
  // a card link scrolls to its card first
  await sleep(1500)

  for (const step of CLICKS) {
    const targets = page.locator(step)
    const count = await targets.count()
    if (!count) throw new Error(`CLICK: nothing is "${step}"`)
    for (let one = 0; one < count; one++) await targets.nth(one).click()
    await page.waitForLoadState("networkidle")
    await sleep(1500)
  }
  if (TYPE) {
    await page.keyboard.type(TYPE)
    await sleep(1500)
  }

  // the tip asked for: the sheep is clicked until it says it (the tour picks the next tip at
  // random). A click sets the card's offer aside, so the offer is kept first, to go under the tip
  if (TIP) {
    const said = await page.evaluate(
      async ({ pose, tip }) => {
        const shown = (element) => element.getBoundingClientRect().width > 0
        const sheep = [...document.querySelectorAll(`[data-electric-sheep="${pose}"]`)].find(shown)
        const words = () =>
          [...document.querySelectorAll("[data-sheep-bubble] .MuiCardContent-root")].find(shown)
        const offer = document.querySelector('[data-sheep-bubble="hint"] .MuiCardContent-root')
        window.__sheepOffer = offer?.innerHTML ?? null
        for (let click = 0; click < 200; click++) {
          if (words()?.textContent.startsWith(tip)) return true
          sheep.click()
          await new Promise((resolve) => setTimeout(resolve, 60))
        }
        return false
      },
      { pose: POSE, tip: TIP }
    )
    if (!said) throw new Error(`the sheep never said a tip that starts "${TIP}" here`)
  }

  // the sheep, its card and its bubble: on a dream or a symbol the sheep and the card share a
  // wrapper (from md up; below md the sheep hangs over its bubble, after the card); on a
  // hand-written page (the FAQ, the legal pages, the blog index) the sheep and its bubble come
  // right after the card. A landing page screenshot needs no card.
  const found = await page.evaluate(
    ({ fold, pose, device, cardAt, drop, also }) => {
      const shown = (element) => element.getBoundingClientRect().width > 0
      const sheep = [...document.querySelectorAll(`[data-electric-sheep="${pose}"]`)].find(shown)
      if (!sheep) return "no sheep stands on a card of this page"
      const card = cardAt
        ? document.querySelector(cardAt)
        : sheep.closest("div.relative")?.querySelector(":scope > .MuiCard-root") ??
          sheep.closest("[data-sheep-says]")?.previousElementSibling ??
          document.querySelector("[data-card-expanded] > .MuiCard-root")
      if (cardAt && !card) return `CARD: nothing is "${cardAt}"`
      if (!card && !device) return "the sheep stands on no card here"
      const bubble = [...document.querySelectorAll("[data-sheep-bubble]")].find(
        (one) => shown(one) && sheep.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING
      )
      if (!bubble) return "the sheep has no bubble here"
      sheep.setAttribute("data-stage", "sheep")
      card?.setAttribute("data-stage", "card")
      bubble.setAttribute("data-stage", "bubble")
      // the sheep's card shows the whole dream: its own "less" folds it to three lines
      const less = card?.querySelector('[data-card-more][aria-expanded="true"]')
      if (fold && less) less.click()
      if (drop) {
        const dropped = document.querySelectorAll(drop)
        if (!dropped.length) return `DROP: nothing is "${drop}"`
        for (const element of dropped) element.style.setProperty("display", "none", "important")
        // what measures itself on a resize of the window (Settings' list of symbols) measures again
        window.dispatchEvent(new Event("resize"))
      }
      if (also) {
        const more = document.querySelectorAll(also)
        if (!more.length) return `ALSO: nothing is "${also}"`
        for (const element of more)
          if (!element.hasAttribute("data-stage")) element.setAttribute("data-stage", "also")
      }
      return null
    },
    { fold: FOLD, pose: POSE, device: !!DEVICE, cardAt: CARD, drop: DROP, also: ALSO }
  )
  if (found) throw new Error(`${found}: ${BASE}${PAGE}`)
  for (const [selector, words] of FILLS) {
    const targets = page.locator(selector)
    const count = await targets.count()
    if (!count) throw new Error(`FILL: nothing is "${selector}"`)
    for (let one = 0; one < count; one++) {
      const target = targets.nth(one)
      const field = await target.evaluate((element) => element.matches("input, textarea"))
      if (field) await target.fill(words)
      else
        await target.evaluate((element, words) => {
          const own = [...element.childNodes].find(
            (node) => node.nodeType === Node.TEXT_NODE && node.data.trim()
          )
          if (own) own.data = words
          else element.textContent = words
        }, words)
    }
  }
  // a field filled keeps the focus, and its focus ring would be in the picture
  if (FILLS.length) await page.evaluate(() => document.activeElement?.blur())
  if (CSS) await page.addStyleTag({ content: CSS })
  // the sheep's drawing loads lazily: far down a page (the FAQ's) it is not there until the
  // window comes near it. A landing page screenshot shows the page around it: all of its pictures
  await page.evaluate(async (device) => {
    const images = [...document.querySelectorAll(device ? "img" : "[data-stage] img")]
    for (const image of images) image.loading = "eager"
    if (!device) document.querySelector('[data-stage="card"]').scrollIntoView({ block: "center" })
    await Promise.all(images.map((image) => image.decode().catch(() => null)))
  }, !!DEVICE)
  await sleep(800)

  const was = await page.evaluate(
    ({
      says,
      chat,
      offer,
      caption,
      device,
      hide,
      background,
      bubbleWidth,
      date,
      typeIcon,
      narrow,
      wider,
      alone,
    }) => {
      const sheep = document.querySelector('[data-stage="sheep"]')
      const card = document.querySelector('[data-stage="card"]')
      const bubble = document.querySelector('[data-stage="bubble"]')
      const style = document.createElement("style")
      style.textContent = device
        ? // the page as it is, but for what is left out (its room stays), and the navbar on top
          // as in every device screenshot: it is sticky, in a box that clips it (overflow-x)
          `${hide} { visibility: hidden !important; }
          .MuiAppBar-root { position: fixed !important; top: 0; left: 0; right: 0; }`
        : // alone on a plain background
          `
        body * { visibility: hidden !important; }
        [data-stage], [data-stage] * { visibility: visible !important; }
        [data-electric-sheep]:not([data-stage]) { display: none !important; } /* the other pose */
      ${
        alone
          ? `[data-stage="sheep"], [data-stage="sheep"] *, [data-stage="bubble"],
            [data-stage="bubble"] * { visibility: hidden !important; }`
          : ""
      }`
      document.head.appendChild(style)
      // the page's own background is an !important rule inside a cascade layer, which outranks
      // any unlayered one: only a style of the element itself comes before it
      if (!device)
        for (const element of [
          document.documentElement,
          document.body,
          document.getElementById("__next"),
        ]) {
          element.style.setProperty("background", background, "important")
          element.style.setProperty("background-image", "none", "important")
        }
      const words = bubble.querySelector(".MuiCardContent-root")
      // a line of the bubble's own text style: MUI's classes of its first line
      const line = (text, extra) => {
        const one = document.createElement("p")
        const like = words.querySelector(".MuiTypography-body2") ?? words
        one.className = [
          ...[...like.classList].filter((name) => /^(Mui|css-)/.test(name)),
          ...extra,
        ].join(" ")
        if (text) one.textContent = text
        return one
      }
      if (says) {
        // the bubble's words alone (no chat box unless asked for, no other footer)
        const words = bubble.querySelector(".MuiCardContent-root")
        // the line keeps its own element: the bubble's text style is on it
        const line = words.querySelector(".MuiTypography-root") ?? words
        // the words, with a symbol's link and an icon where they are marked (see SAYS)
        const icon = (name) => {
          const glyph = document.createElement("span")
          glyph.className = `lucidicon-${name} ml-1`
          glyph.setAttribute("aria-hidden", "true")
          return glyph
        }
        line.textContent = ""
        let at = 0
        for (const mark of says.matchAll(/\[([^\]|]+)\|([a-z0-9-]+)\]|\{([a-z0-9-]+)\}/g)) {
          line.append(says.slice(at, mark.index))
          if (mark[1]) {
            const link = document.createElement("a")
            link.href = "#"
            link.dataset.mention = "symbol"
            link.append(mark[1], icon(mark[2]))
            line.append(link)
          } else line.append(icon(mark[3]))
          at = mark.index + mark[0].length
        }
        line.append(says.slice(at))
        for (const other of [...words.children])
          if (other !== line && !other.contains(line)) other.remove()
        // the card's padding is its last child's: 16px all around, like a bubble without a footer
        if (!chat) words.style.padding = "16px"
        for (const footer of bubble.querySelectorAll(".MuiCardActions-root"))
          if (!(chat && footer.querySelector("[data-chat-box]"))) footer.remove()
      }
      if (offer) {
        // the card's offer, kept before the tip came (`TIP`), under the tip: after `SAYS`,
        // which leaves the bubble its one line
        if (!window.__sheepOffer) return { error: "OFFER: the sheep offered nothing here" }
        const kept = document.createElement("div")
        kept.innerHTML = window.__sheepOffer
        for (const part of [...kept.children]) {
          part.style.marginTop = "12px"
          words.appendChild(part)
        }
      }
      if (caption) {
        // above the chat box, as under an answer (SheepThread's footer)
        const box = bubble.querySelector("[data-chat-box]")
        const said = line(caption, ["text-gray-600", "italic"])
        if (box) {
          box.before(said)
          box.style.marginTop = "12px"
        } else {
          said.style.marginTop = "12px"
          words.appendChild(said)
        }
      }
      if (bubbleWidth) bubble.style.width = `${bubbleWidth}px`
      // the caret is two borders meeting in the middle: at a zoom that is no whole number a
      // hairline shows between them. For the picture it is one shape of the same size and colour
      const caret = !device && bubble.querySelector("[data-bubble-caret]")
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
      const subheader = card?.querySelector(".MuiCardHeader-subheader")
      if (date && subheader) {
        was.date = subheader.textContent
        subheader.textContent = date
      }
      if (typeIcon) {
        // the type is the fourth of the row: time, mood, recall, type
        const type = card?.querySelectorAll(".MuiCardActions-root [class*='lucidicon-']")[3]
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
      offer: OFFER,
      caption: CAPTION ? CAPTION_TEXT : "",
      device: !!DEVICE,
      hide: HIDE,
      background: BACKGROUND,
      bubbleWidth: BUBBLE_WIDTH,
      date: DATE,
      typeIcon: TYPE_ICON,
      narrow: NARROW,
      wider: CARD_WIDER,
      alone: ALONE,
    }
  )
  if (was.error) throw new Error(was.error)
  // the card moves to its new width in a transition: measured once it rests. What DROP took out
  // can start another (a list measures its own height): rests means the same boxes twice in a row
  await sleep(800)
  for (let look = 0, last = ""; look < 20; look++) {
    const now = await page.evaluate(() =>
      JSON.stringify(
        [...document.querySelectorAll("[data-stage]")].map((one) => one.getBoundingClientRect())
      )
    )
    if (now === last) break
    last = now
    await sleep(250)
  }
  if (DEVICE) {
    // a landing page screenshot: the window itself, scrolled so the bubble's bottom edge is at
    // BUBBLE_AT; the navbar sticks to the top on its own
    const where = await page.evaluate((at) => {
      document.documentElement.style.scrollBehavior = "auto"
      const bubble = document.querySelector('[data-stage="bubble"]').getBoundingClientRect()
      window.scrollTo({ top: window.scrollY + bubble.bottom - at, behavior: "instant" })
      const now = document.querySelector('[data-stage="bubble"]').getBoundingClientRect()
      return {
        scrolled: Math.round(window.scrollY),
        bubble: [Math.round(now.top), Math.round(now.bottom)],
      }
    }, BUBBLE_AT)
    await sleep(800)
    await page.screenshot({ path: OUT })
    console.log(`written: ${OUT} (${WIDTH}x${HEIGHT})`)
    console.log(JSON.stringify({ ...where, was }))
  } else {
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
        also: [...document.querySelectorAll('[data-stage="also"]')].map(box),
      }
    })
    // the frame: the card's corner where asked, so the sheep and the bubble fall where they do in
    // the app; or around the three of them and whatever ALSO adds
    const parts = [
      ...(ALONE ? [frame.card] : [frame.card, frame.sheep, frame.bubble]),
      ...frame.also,
    ]
    // (not past the page's edges: a phone's card runs from its left edge to its right one)
    const left = Math.max(0, Math.min(...parts.map((part) => part.left)) - PAD / ZOOM)
    const top = Math.max(0, Math.min(...parts.map((part) => part.top)) - PAD / ZOOM)
    const clip = FIT
      ? {
          x: left,
          y: top,
          width:
            Math.min(VIEWPORT, Math.max(...parts.map((part) => part.right)) + PAD / ZOOM) - left,
          height: Math.max(...parts.map((part) => part.bottom)) + PAD / ZOOM - top,
        }
      : {
          x: frame.card.left - CARD_AT[0] / ZOOM,
          y: frame.card.top - CARD_AT[1] / ZOOM,
          width: WIDTH / ZOOM,
          height: HEIGHT / ZOOM,
        }
    const omitBackground = BACKGROUND === "transparent"
    const shot = await page.screenshot({
      path: BACKDROP ? undefined : OUT,
      clip,
      fullPage: true,
      omitBackground,
    })
    if (BACKDROP) await layOver(shot, BACKDROP)
    const size = `${WIDE || Math.round(clip.width * ZOOM)}x${Math.round(clip.height * ZOOM)}`
    console.log(`written: ${OUT} (${size})`)
    console.log(JSON.stringify({ ...frame, was }))
  }
} finally {
  await browser.close()
}

// BACKDROP: the transparent shot over the picture, which covers it (centred, cut where it is
// larger), in a page of the shot's own size at 1x (WIDE: that wide), so the pixels stay the shot's
async function layOver(shot, file) {
  const width = WIDE || shot.readUInt32BE(16) // a PNG's IHDR: its width, then its height
  const height = shot.readUInt32BE(20)
  const type = /\.png$/i.test(file) ? "png" : "jpeg"
  const behind = readFileSync(file).toString("base64")
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
    await page.setContent(
      `<style>html, body { margin: 0 } body { width: ${width}px; height: ${height}px;
        display: flex; justify-content: center; overflow: hidden;
        background: url(data:image/${type};base64,${behind}) center / cover no-repeat }</style>
      <img src="data:image/png;base64,${shot.toString("base64")}" style="flex: none">`
    )
    await page.evaluate(() => document.querySelector("img").decode())
    const jpeg = /\.jpe?g$/i.test(OUT)
    await page.screenshot({
      path: OUT,
      type: jpeg ? "jpeg" : "png",
      quality: jpeg ? QUALITY : undefined,
    })
  } finally {
    await browser.close()
  }
}
