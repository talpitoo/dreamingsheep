// The FAQ's pictures (public/assets/faq/, maintainer 2026-12-22), each taken by
// scripts/sheep-shot.mjs on the local demo data (the ids below are its rows) in a desktop window
// (1200: the largest layout) and made as large as a retina screen shows them: 1472px wide, twice
// the 736px of a card's content on a desktop. Two passes a picture: the first, at ZOOM=1, says how
// large the card is in the page; the second takes it at the zoom that makes it fill the picture
// (a zoom changes the resolution, never the layout).
//
//   node scripts/faq-pictures.mjs                     every picture
//   ONLY=faq-sleep,faq-export node scripts/faq-pictures.mjs
//
// Two kinds:
//   a card on the blurred canvas (most of them): 1472 wide, at most as tall, the card at least
//     48px (24 on a desktop) from the edges, the canvas at its sides when it is taller than wide;
//     a JPEG, shown as wide as the card's content
//   a cut-out ("cut": the dream form's toggle buttons): the buttons on the form's white with 24px
//     of nothing around them, a transparent PNG as wide as 1472 allows, shown at its size on a
//     desktop (the width it prints after "display"), centred
//
// It needs a running site of your own (BASE, default http://localhost:3000) with the demo data,
// and for faq-images NESSIE: the picture of the loch ness monster, a public-domain engraving of a
// dragon (its caption and the next dragon's wing covered with blank paper by hand). Without it
// that picture is skipped.
import { execFileSync } from "child_process"

const FULL = 1472
const PAD = 48
const COMMON = { VIEWPORT: "1200", SIZE: "fit", SHEEP: "0" }
const OUT = "public/assets/faq"
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null

const FORM_MORE = "button:has-text('New dream'); form button:has-text('More')"
const CUT_OUT = "{ background: white; width: fit-content !important }"
const CALENDAR = 'input[aria-label="dreams chart as a calendar"]'
const SLEEP = "div.mb-6 > .MuiCard-root"
const C = '[data-stage="card"]'

const PICTURES = {
  // Who?: the dream types
  "faq-who": {
    cut: true,
    PAGE: "/dreams?date=2026-12-22",
    CLICK: FORM_MORE,
    CARD: "form .MuiToggleButtonGroup-root:has(.lucidicon-zzz)",
    CSS: `${C} ${CUT_OUT}`,
  },
  // What?: the time of dreaming, the mood, the recall
  "faq-what": {
    cut: true,
    PAGE: "/dreams?date=2026-12-22",
    CLICK: FORM_MORE,
    CARD: "form .MuiToggleButtonGroup-root:has(.lucidicon-sun)",
    ALSO:
      "form .MuiToggleButtonGroup-root:has(.lucidicon-smiley-neutral), " +
      "form .MuiToggleButtonGroup-root:has(.lucidicon-batteryhalf)",
    CSS: `${C}, [data-stage="also"] ${CUT_OUT}`,
  },
  "faq-new-dream": {
    PAGE: "/dreams?date=2026-12-05&id=92",
    NARROW: "1",
    VIEWPORT_HEIGHT: "2600",
    CARD: ".MuiCard-root:has(input#tags-filled)",
    CLICK:
      `[data-card-expanded] button[aria-label="edit dream"]:visible; ` +
      "form button:has-text('More')",
  },
  // twelve of the built-in symbols
  "faq-built-in-symbols": {
    PAGE: "/settings?id=symbols",
    NARROW: "1",
    CARD: "form#symbols > .MuiCard-root",
    DROP:
      `${C} .MuiToggleButtonGroup-root > button:not(:has(` +
      ".lucidicon-scream, .lucidicon-superhero, .lucidicon-unicorn, .lucidicon-zombie, " +
      ".lucidicon-dracula, .lucidicon-falling, .lucidicon-mermaid, .lucidicon-care, " +
      ".lucidicon-alien, .lucidicon-dragon, .lucidicon-geometry, .lucidicon-music))",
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
  "faq-search": {
    PAGE: "/search?q=snow&type=LUCID&mood=4,5",
    VIEWPORT_HEIGHT: "2600",
    CARD: "form#search-dream",
    CLICK: 'form#search-dream button[aria-label="filters"]',
    ALSO: "form#search-dream ~ p.MuiTypography-h4",
  },
  "faq-symbols-chart": {
    PAGE: "/stats?range=custom&from=2026-08-01&to=2026-12-13",
    CARD: ".MuiCard-root:has(> .MuiCardContent-root.bg-white > .MuiContainer-root svg)",
  },
  // advanced charting is on for the demo account
  "faq-calendar": {
    PAGE: "/stats?range=custom&from=2026-08-01&to=2026-12-13",
    CARD: `.MuiCard-root:has(${CALENDAR})`,
    CLICK: CALENDAR,
  },
  // smooth, and a month without a missing night
  "faq-sleep": {
    PAGE: "/stats?range=custom&from=2026-11-02&to=2026-11-30",
    CARD: SLEEP,
    CLICK: `${SLEEP} input[type="checkbox"]; ${SLEEP} .MuiTypography-subtitle1`,
  },
  // a linked Settings card opens in edit mode: its box ticked, its buttons under it
  "faq-advanced-charting": {
    PAGE: "/settings?id=advanced-charting",
    NARROW: "1",
    CARD: "form#advanced-charting > .MuiCard-root",
  },
  "faq-export": {
    PAGE: "/settings?id=your-data",
    NARROW: "1",
    CARD: '[data-card-id="your-data"]',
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

for (const [name, { cut, needs, ...env }] of Object.entries(PICTURES)) {
  if (ONLY && !ONLY.includes(name)) continue
  if (needs && !process.env[needs]) {
    console.log(`${name}: skipped, ${needs} is not set`)
    continue
  }
  // the first pass: the card's size in the page, in CSS pixels
  const measured = shoot({ ...env, ZOOM: "1", PAD: "0", BROWSER_TYPE: "chromium" })
  const [width, height] = /written: .* \((\d+)x(\d+)\)/.exec(measured).slice(1).map(Number)
  if (cut) {
    const zoom = (FULL - 2 * PAD) / width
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
      BACKDROP: "public/assets/background-canvas-blur.jpg",
      OUT: `${OUT}/${name}.jpg`,
    })
    console.log(`${name}: ${width}x${height}, zoom ${zoom.toFixed(3)}`)
  }
}
