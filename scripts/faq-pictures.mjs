// The FAQ's pictures (public/assets/faq/, maintainer 2026-12-22), most of them taken by
// scripts/sheep-shot.mjs on the local demo data (the ids below are its rows) in a desktop window
// (1200: the largest layout) and made as large as a retina screen shows them: 1472px wide, twice
// the 736px of a card's content on a desktop. Two passes a picture: the first, at ZOOM=1, says how
// large the card is in the page; the second takes it at the zoom that makes it fill the picture
// (a zoom changes the resolution, never the layout).
//
//   node scripts/faq-pictures.mjs                     every picture
//   ONLY=faq-sleep,faq-export node scripts/faq-pictures.mjs
//   STRAIGHT=1 node scripts/faq-pictures.mjs          the straight ones of the tilted ones too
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
// Most of them are tilted ("tilt", maintainer 2026-12-22: a straight card with the same room all
// around it looked like a card inside the FAQ's card): the card a few degrees turned, the page's
// own sheep sitting on its top edge, towards the right, a fifth of the card wide (half of it over
// the card, half over the room left above it); the card runs out of the picture at the bottom
// when it is taller than the picture is wide, and the canvas fills the rest. A cut-out is tilted
// on nothing, at its own zoom. The straight picture of each, before the tilt, is kept as
// <name>-straight for use elsewhere, and made again only with STRAIGHT=1.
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
import { tmpdir } from "os"
import { join } from "path"
import { chromium } from "@playwright/test"
import sharp from "sharp"

const FULL = 1472
const PAD = 48
const COMMON = { VIEWPORT: "1200", SIZE: "fit", SHEEP: "0" }
const OUT = "public/assets/faq"
const CANVAS = "public/assets/background-canvas-blur.jpg"
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null
const STRAIGHT = process.env.STRAIGHT === "1"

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
    // narrower than the others: the button stays in the picture
    tilt: { turn: -2, sheep: "dreamingsheep", share: 0.76 },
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
    tilt: { turn: -3, sheep: "symbols" },
  },
  "faq-built-in-symbols": {
    PAGE: "/settings?id=symbols",
    NARROW: "1",
    CARD: "form#symbols > .MuiCard-root",
    DROP: TWELVE,
    tilt: { turn: 2, sheep: "settings" },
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
    // no sheep: the symbols sheep sits on faq-symbols two cards above
    tilt: { turn: -2 },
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
    // no sheep: the dialog has the symbols sheep. The darkened page fills the card's corners too
    tilt: { turn: 2, radius: 4 },
  },
  "faq-search": {
    PAGE: "/search?q=snow&type=LUCID&mood=4,5",
    VIEWPORT_HEIGHT: "2600",
    CARD: "form#search-dream",
    CLICK: 'form#search-dream button[aria-label="filters"]',
    ALSO: "form#search-dream ~ p.MuiTypography-h4",
    // the sheep on the empty end of the search box, not on the "symbols" select
    tilt: { turn: -2.5, sheep: "search", share: 0.8, at: 0.6 },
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
    tilt: { turn: 2.5, sheep: "settings" },
  },
  // smooth, and a month without a missing night
  "faq-sleep": {
    PAGE: "/stats?range=custom&from=2026-11-02&to=2026-11-30",
    CARD: SLEEP,
    CLICK: `${SLEEP} input[type="checkbox"]; ${SLEEP} .MuiTypography-subtitle1`,
    tilt: { turn: -2, sheep: "stats" },
  },
  "faq-export": {
    PAGE: "/settings?id=your-data",
    NARROW: "1",
    CARD: '[data-card-id="your-data"]',
    tilt: { turn: 2, sheep: "settings" },
  },
  // the Account card, linked, in edit mode: Delete account can be pressed. Its sheep is the one
  // of the dialog that button opens, the broom's
  "faq-delete-account": {
    PAGE: "/settings?id=user",
    NARROW: "1",
    CARD: "form#user > .MuiCard-root",
    tilt: { turn: -2.5, sheep: "delete" },
  },
  // the sheep and its offer, on a server started with ELECTRIC_SHEEP_STUB=1
  "faq-electric-sheep-ask": {
    PAGE: "/search?q=Zhuang%20Zhou%20dreams&id=89",
    SHEEP: "1",
    NARROW: "1",
    BUBBLE_WIDTH: "0",
    // no other sheep: the electric one is on the card
    tilt: { turn: 1.5, share: 0.9 },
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
    const { cut, needs, zoomOf, tilt, ...env } = PICTURES[name]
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

// a page's sheep, its drawing alone (the file's transparent margins cut off), so wide
async function drawing(sheep, width) {
  const file = `public/assets/sheep-${sheep}.png`
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer({ resolveWithObject: true })
  let [left, top, right, bottom] = [info.width, info.height, 0, 0]
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (data[y * info.width + x] > 64) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
  const box = { left, top, width: right - left + 1, height: bottom - top + 1 }
  const png = await sharp(file).extract(box).png().toBuffer()
  return {
    url: `data:image/png;base64,${png.toString("base64")}`,
    w: width,
    h: (width * box.height) / box.width,
  }
}

// a tilted picture: the card alone, on nothing, as wide as it is going to be, then turned on the
// blurred canvas (a cut-out: on nothing, at its own zoom) with the page's sheep on its top edge
async function tilted(name, recipe, { width }) {
  const { cut, needs, zoomOf, tilt, ...env } = recipe
  const { turn, sheep, share = 0.86, at = 0.75, radius = 0 } = tilt
  const zoom = cut ? (FULL - 2 * PAD) / measure(zoomOf ?? name).width : (share * FULL) / width
  const file = join(tmpdir(), `faq-pictures-${name}.png`)
  shoot({ ...env, ZOOM: String(zoom), PAD: "0", BACKGROUND: "transparent", OUT: file })
  const shot = readFileSync(file)
  const card = { w: shot.readUInt32BE(16), h: shot.readUInt32BE(20) }
  const seated = sheep && (await drawing(sheep, card.w / 5))
  // where things are around the card's centre, once turned
  const angle = (turn * Math.PI) / 180
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const turned = (x, y) => [x * cos - y * sin, x * sin + y * cos]
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y]) => turned((x * card.w) / 2, (y * card.h) / 2))
  // the sheep's middle on the card's top edge
  const seat = turned((at - 0.5) * card.w, -card.h / 2)
  const half = seated && [
    (seated.w * Math.abs(cos) + seated.h * Math.abs(sin)) / 2,
    (seated.w * Math.abs(sin) + seated.h * Math.abs(cos)) / 2,
  ]
  const all = seated
    ? [...corners, [seat[0] - half[0], seat[1] - half[1]], [seat[0] + half[0], seat[1] + half[1]]]
    : corners
  const xs = all.map(([x]) => x)
  const ys = all.map(([, y]) => y)
  let size, middle
  if (cut) {
    // a cut-out: everything with 24px (on a desktop) of nothing around it
    const room = Math.round(24 * zoom)
    size = {
      w: Math.ceil(Math.max(...xs) - Math.min(...xs) + 2 * room),
      h: Math.ceil(Math.max(...ys) - Math.min(...ys) + 2 * room),
    }
    middle = [room - Math.min(...xs), room - Math.min(...ys)]
  } else {
    // the room above: the sheep's head 40px from the top, or 64 without a sheep; below the card
    // 56px, unless the picture would be taller than wide: then the card runs out at the bottom.
    // An even height: the page shows it at half its size, and a half pixel between the size it
    // says and the picture's own moves every card below by that much once the picture arrives
    // (a lazy one, after a link to a card has scrolled there)
    const top = seated ? 40 : 64
    middle = [FULL / 2, top - Math.min(...ys)]
    const bottom = middle[1] + Math.max(...corners.map(([, y]) => y)) + 56
    size = { w: FULL, h: Math.min(FULL, 2 * Math.ceil(bottom / 2)) }
  }
  const shadow = cut
    ? "none"
    : `drop-shadow(0 ${0.006 * FULL}px ${0.012 * FULL}px rgba(0, 0, 0, 0.4))`
  const html = `<style>html, body { margin: 0 } body { width: ${size.w}px; height: ${size.h}px;
    position: relative; overflow: hidden;
    background: ${cut ? "transparent" : `url(${dataUrl(CANVAS)}) center / cover`} }
    img { position: absolute; display: block }</style>
    <img src="data:image/png;base64,${shot.toString("base64")}" style="width: ${card.w}px;
      height: ${card.h}px; left: ${middle[0] - card.w / 2}px; top: ${middle[1] - card.h / 2}px;
      transform: rotate(${turn}deg); filter: ${shadow}; border-radius: ${radius * zoom}px">
    ${
      seated
        ? `<img src="${seated.url}" style="width: ${seated.w}px; height: ${seated.h}px;
          left: ${middle[0] + seat[0] - seated.w / 2}px; top: ${
            middle[1] + seat[1] - seated.h / 2
          }px;
          transform: rotate(${turn}deg)">`
        : ""
    }`
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({
      viewport: { width: size.w, height: size.h },
      deviceScaleFactor: 1,
    })
    await page.setContent(html)
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
    await page.screenshot(
      cut
        ? { path: `${OUT}/${name}.png`, type: "png", omitBackground: true }
        : { path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 86 }
    )
  } finally {
    await browser.close()
  }
  const shown = cut ? `, display ${Math.round(size.w / zoom)}x${Math.round(size.h / zoom)}` : ""
  console.log(`${name}: tilted ${turn}deg, ${size.w}x${size.h}${shown}`)
}

for (const [name, { cut, needs, zoomOf, scatter: scattered, tilt, ...env }] of Object.entries(
  PICTURES
)) {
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
  // a tilted picture's straight one is <name>-straight, made only when asked for
  const straight = tilt ? `${name}-straight` : name
  if (tilt && !STRAIGHT) {
    // nothing straight to make
  } else if (cut) {
    const zoom = (FULL - 2 * PAD) / measure(zoomOf ?? name).width
    shoot({
      ...env,
      ZOOM: String(zoom),
      PAD: String(Math.round(24 * zoom)),
      BACKGROUND: "transparent",
      OUT: `${OUT}/${straight}.png`,
    })
    console.log(`${straight}: ${width}x${height}, zoom ${zoom.toFixed(3)}, display ${width + 48}`)
  } else {
    const zoom = Math.min((FULL - 2 * PAD) / width, (FULL - 2 * PAD) / height)
    shoot({
      ...env,
      ZOOM: String(zoom),
      PAD: String(PAD),
      WIDE: String(FULL),
      QUALITY: "86",
      BACKDROP: CANVAS,
      OUT: `${OUT}/${straight}.jpg`,
    })
    console.log(`${straight}: ${width}x${height}, zoom ${zoom.toFixed(3)}`)
  }
  if (tilt) await tilted(name, PICTURES[name], { width })
}
