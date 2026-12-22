// The FAQ's pictures (public/assets/faq/, maintainer 2026-12-22), most of them taken by
// scripts/sheep-shot.mjs on the local demo data (the ids below are its rows) in a desktop window
// (1200: the largest layout) and made as large as a retina screen shows them: 1472px wide, twice
// the 736px of a card's content on a desktop. Two passes a picture: the first, at ZOOM=1, says how
// large the card is in the page; the second takes it at the zoom that makes it fill the picture
// (a zoom changes the resolution, never the layout).
//
//   node scripts/faq-pictures.mjs                     every picture
//   ONLY=faq-sleep,faq-export node scripts/faq-pictures.mjs
//
// Three kinds:
//   a card on the blurred canvas (most of them): 1472 wide, at most as tall, the card at least
//     48px (24 on a desktop) from the edges, the canvas at its sides when it is taller than wide;
//     a JPEG, shown as wide as the card's content
//   a cut-out ("cut": the dream form's toggle buttons, Settings' symbols): the buttons on their
//     white with 24px of nothing around them, a transparent PNG as wide as 1472 allows, shown at
//     its size on a desktop (the width it prints after "display"), centred. "zoomOf": at the zoom
//     of another cut-out, so their buttons are as large as each other's (the symbols' as the dream
//     form's: maintainer, 2026-12-22)
//   a scatter ("scatter"): pictures of public/assets laid over the blurred canvas where the recipe
//     puts them, a little turned, a sheep in the middle; no site needed
//
// Some of the FAQ's pictures are no recipe of this file: the logo, two slides of the landing
// page's phone carousel (public/assets/landing/) and the pages' sheep are shown as they are.
//
// It needs a running site of your own (BASE, default http://localhost:3000) with the demo data,
// and for faq-images NESSIE: the picture of the loch ness monster, a public-domain engraving of a
// dragon (its caption and the next dragon's wing covered with blank paper by hand). Without it
// that picture is skipped.
import { execFileSync } from "child_process"
import { readFileSync } from "fs"
import { chromium } from "@playwright/test"

const FULL = 1472
const PAD = 48
const COMMON = { VIEWPORT: "1200", SIZE: "fit", SHEEP: "0" }
const OUT = "public/assets/faq"
const CANVAS = "public/assets/background-canvas-blur.jpg"
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null

const NEW_DREAM = "button:has-text('New dream'); form#create-dream button:has-text('More')"
const CUT_OUT = "{ background: white; width: fit-content !important }"
const CALENDAR = 'input[aria-label="dreams chart as a calendar"]'
const SLEEP = "div.mb-6 > .MuiCard-root"
const C = '[data-stage="card"]'
const ROW = (icon) => `form#create-dream .MuiToggleButtonGroup-root:has(.${icon})`
// twelve of the built-in symbols, the rest of Settings' list dropped
const TWELVE =
  `${C} .MuiToggleButtonGroup-root > button:not(:has(` +
  ".lucidicon-scream, .lucidicon-superhero, .lucidicon-unicorn, .lucidicon-zombie, " +
  ".lucidicon-dracula, .lucidicon-falling, .lucidicon-mermaid, .lucidicon-care, " +
  ".lucidicon-alien, .lucidicon-dragon, .lucidicon-geometry, .lucidicon-music))"
// a dialog over the card instead of the middle of the window, the page darkened behind it as in
// the app (a fixed element: CSS anchor positioning, Chromium's)
const OVER_CARD = `${C} { anchor-name: --card }
  .MuiDialog-root { position-anchor: --card; top: anchor(top); bottom: anchor(bottom);
    left: anchor(left); right: anchor(right) }
  .MuiBackdrop-root { visibility: visible !important }`
const LANDING = "public/assets/landing"

const PICTURES = {
  // What?: the dream form's four rows of buttons, a dream of the night, happy, clear and lucid
  // (night is a new dream's own; a click into its text at the end takes the pointer, and its
  // tint, off the last button)
  "faq-what": {
    cut: true,
    PAGE: "/dreams?date=2026-12-22",
    CLICK:
      `${NEW_DREAM}; form#create-dream button:has(.lucidicon-smiley-smiley); ` +
      "form#create-dream button:has(.lucidicon-batteryfull); " +
      'form#create-dream button:has(.lucidicon-eye); form#create-dream [name="description"]',
    CARD: ROW("lucidicon-sun"),
    ALSO: [
      ROW("lucidicon-smiley-neutral"),
      ROW("lucidicon-batteryhalf"),
      ROW("lucidicon-zzz"),
    ].join(", "),
    CSS: `${C}, [data-stage="also"] ${CUT_OUT}`,
  },
  // the New dream button under the dream's card, as on the page, the sheep left out
  "faq-new-dream": {
    PAGE: "/dreams?date=2026-12-05&id=92",
    NARROW: "1",
    VIEWPORT_HEIGHT: "2600",
    CARD: ".MuiCard-root:has(input#tags-filled)",
    CLICK:
      `[data-card-expanded] button[aria-label="edit dream"]:visible; ` +
      "form button:has-text('More')",
    ALSO: "p.mt-4.text-right:has(> button.MuiButton-contained)",
    DROP: '[data-stage="sheep"], [data-stage="bubble"]',
  },
  // What are symbols?: the twelve of faq-built-in-symbols, the buttons alone and as large as the
  // dream form's (their row's own scale, which makes up for the card's margins, left out)
  "faq-symbols": {
    cut: true,
    zoomOf: "faq-what",
    PAGE: "/settings?id=symbols",
    CARD: "form#symbols .MuiBox-root:has(> .MuiToggleButtonGroup-root)",
    DROP: TWELVE,
    CSS:
      `${C} { transform: none !important; margin-bottom: 0 !important; width: 480px; ` +
      "box-shadow: none !important }",
  },
  "faq-built-in-symbols": {
    PAGE: "/settings?id=symbols",
    NARROW: "1",
    CARD: "form#symbols > .MuiCard-root",
    DROP: TWELVE,
  },
  // a symbol of the demo account renamed for the picture (nothing is saved), its picture NESSIE
  "faq-images": {
    needs: "NESSIE",
    PAGE: "/symbols?id=63",
    NARROW: "1",
    VIEWPORT_HEIGHT: "2600",
    PICTURE: `a88c2ab9=${process.env.NESSIE}`,
    CLICK: `[data-card-expanded] button[aria-label="edit symbol"]:visible`,
    CARD: ".MuiCard-root:has(form)",
    DROP: `${C} .MuiTypography-body1:has(+ ul.MuiList-root), ${C} ul.MuiList-root`,
    FILL:
      `${C} input[name="name"]=loch ness monster; ` +
      `${C} [name="description"]=only ever seen at the edge of sleep, and never when anyone ` +
      `has a camera; ${C} .MuiCardHeader-content=loch ness monster`,
  },
  // What if a symbol or dream type is missing?: one made on the fly from a new dream's symbols
  // box, "Create a new symbol?" over the form (nothing is saved: its Add is not pressed). A tall
  // window: the page darkened behind the dialog is the window's
  "faq-missing-symbol": {
    PAGE: "/dreams?date=2026-12-22",
    VIEWPORT_HEIGHT: "2600",
    CLICK: `${NEW_DREAM}; form#create-dream input#tags-filled`,
    TYPE: "float-tank\n",
    CARD: ".MuiCard-root:has(> .MuiCardContent-root > form#create-dream)",
    ALSO: ".MuiDialog-paper",
    // its field has the focus, and its focus ring would be in the picture
    FILL: ".MuiDialog-paper input=float-tank",
    CSS: OVER_CARD,
  },
  "faq-search": {
    PAGE: "/search?q=snow&type=LUCID&mood=4,5",
    VIEWPORT_HEIGHT: "2600",
    CARD: "form#search-dream",
    CLICK: 'form#search-dream button[aria-label="filters"]',
    ALSO: "form#search-dream ~ p.MuiTypography-h4",
  },
  // How do i analyze my dream patterns?: four of the landing page's Stats cards around the
  // precognition sheep (its 1300px drawing: the landing page's small one is 480)
  "faq-patterns": {
    scatter: {
      height: 1104,
      cards: [
        { file: `${LANDING}/card-stats-custom.png`, x: 36, y: 40, width: 620, turn: -4 },
        { file: `${LANDING}/card-stats-calendar.png`, x: 820, y: 56, width: 620, turn: 3 },
        { file: `${LANDING}/card-stats-type.png`, x: 60, y: 680, width: 580, turn: 2.5 },
        { file: `${LANDING}/card-stats-sleep-smooth.png`, x: 880, y: 630, width: 560, turn: -3 },
      ],
      middle: { file: "public/assets/sheep-precognition.png", width: 480 },
    },
  },
  // a linked Settings card opens in edit mode: its box ticked, its buttons under it
  "faq-advanced-charting": {
    PAGE: "/settings?id=advanced-charting",
    NARROW: "1",
    CARD: "form#advanced-charting > .MuiCard-root",
  },
  // smooth, and a month without a missing night
  "faq-sleep": {
    PAGE: "/stats?range=custom&from=2026-11-02&to=2026-11-30",
    CARD: SLEEP,
    CLICK: `${SLEEP} input[type="checkbox"]; ${SLEEP} .MuiTypography-subtitle1`,
  },
  "faq-export": {
    PAGE: "/settings?id=your-data",
    NARROW: "1",
    CARD: '[data-card-id="your-data"]',
  },
  // the Account card, linked, in edit mode: Delete account can be pressed
  "faq-delete-account": {
    PAGE: "/settings?id=user",
    NARROW: "1",
    CARD: "form#user > .MuiCard-root",
  },
  // the sheep and its offer, on a server started with ELECTRIC_SHEEP_STUB=1
  "faq-electric-sheep-ask": {
    PAGE: "/search?q=Zhuang%20Zhou%20dreams&id=89",
    SHEEP: "1",
    NARROW: "1",
    BUBBLE_WIDTH: "0",
  },
}

const shoot = (env) =>
  execFileSync("node", ["scripts/sheep-shot.mjs"], {
    env: { ...process.env, ...COMMON, ...env },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  })

// the first pass: a picture's card in the page, in CSS pixels (once a run)
const measured = {}
const measure = (name) => {
  if (!measured[name]) {
    const { cut, needs, zoomOf, ...env } = PICTURES[name]
    const said = shoot({ ...env, ZOOM: "1", PAD: "0", BROWSER_TYPE: "chromium" })
    const [width, height] = /written: .* \((\d+)x(\d+)\)/.exec(said).slice(1).map(Number)
    measured[name] = { width, height }
  }
  return measured[name]
}

const dataUrl = (file) =>
  `data:image/${/\.png$/i.test(file) ? "png" : "jpeg"};base64,${readFileSync(file).toString(
    "base64"
  )}`

// a scatter: the canvas, the cards where the recipe puts them (each with a shadow under it, as on
// the landing page's slide), the middle picture over them, centred
async function scatter(name, { height, cards, middle }) {
  const shadow = `drop-shadow(0 ${0.006 * FULL}px ${0.012 * FULL}px rgba(0, 0, 0, 0.4))`
  const html = `<style>html, body { margin: 0 } body { width: ${FULL}px; height: ${height}px;
    position: relative; overflow: hidden; background: url(${dataUrl(CANVAS)}) center / cover }
    img { position: absolute; display: block; height: auto }</style>
    ${cards
      .map(
        ({ file, x, y, width, turn }) =>
          `<img src="${dataUrl(file)}" style="left: ${x}px; top: ${y}px; width: ${width}px;
          transform: rotate(${turn}deg); filter: ${shadow}">`
      )
      .join("")}
    <img src="${dataUrl(middle.file)}" style="width: ${middle.width}px;
      left: ${(FULL - middle.width) / 2}px; top: 50%; transform: translateY(-50%)">`
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      viewport: { width: FULL, height },
      deviceScaleFactor: 1,
    })
    await page.setContent(html)
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 86 })
  } finally {
    await browser.close()
  }
  console.log(`${name}: ${FULL}x${height}, ${cards.length} cards`)
}

for (const [name, { cut, needs, zoomOf, scatter: scattered, ...env }] of Object.entries(PICTURES)) {
  if (ONLY && !ONLY.includes(name)) continue
  if (needs && !process.env[needs]) {
    console.log(`${name}: skipped, ${needs} is not set`)
    continue
  }
  if (scattered) {
    await scatter(name, scattered)
    continue
  }
  const { width, height } = measure(name)
  if (cut) {
    const zoom = (FULL - 2 * PAD) / measure(zoomOf ?? name).width
    shoot({
      ...env,
      ZOOM: String(zoom),
      PAD: String(Math.round(24 * zoom)),
      BACKGROUND: "transparent",
      OUT: `${OUT}/${name}.png`,
    })
    console.log(`${name}: ${width}x${height}, zoom ${zoom.toFixed(3)}, display ${width + 48}`)
  } else {
    const zoom = Math.min((FULL - 2 * PAD) / width, (FULL - 2 * PAD) / height)
    shoot({
      ...env,
      ZOOM: String(zoom),
      PAD: String(PAD),
      WIDE: String(FULL),
      QUALITY: "86",
      BACKDROP: CANVAS,
      OUT: `${OUT}/${name}.jpg`,
    })
    console.log(`${name}: ${width}x${height}, zoom ${zoom.toFixed(3)}`)
  }
}
