// Pictures for the Facebook / Instagram ads and the Page behind them, made from the site's own
// pictures: the painted background, the logo with its "Long time no sleep?", the sheep, and the
// landing page's device frames with the screenshots of its carousel (SwiperScreenshots). No new
// words: whatever an ad says is typed into the ad, not drawn on its picture.
//
//   node scripts/ad-images.mjs                  every picture, into public/assets/ads/
//   ONLY=devices node scripts/ad-images.mjs     the ones whose name starts with "devices"
//
// The `float-` pictures (picked 2026-12-16) are a scene of each page under the logo: a card up
// close on a phone's layout, the electric sheep and its bubble under it, the background showing
// around them. Taken first by scripts/sheep-shot.mjs on a transparent background into STAGE
// (without them these pictures are skipped), on the local demo data (2026-12-16), from a server
// of your own with ELECTRIC_SHEEP_STUB=1. The bubbles say the site's own tips and lines, but for
// two answers the maintainer picked (dreams, symbols). The last four are the tops of the landing
// page's carousel, several parts of a page together, on a phone a little wider (480); the
// calendar marks today, the day it is taken:
//   export BASE=http://localhost:3000 BACKGROUND=transparent SIZE=fit ZOOM=3 VIEWPORT=420
//   export BUBBLE_WIDTH=0 STAGE=/tmp/sheep-stage
//   shot() { PAGE="$1" OUT="$STAGE/$2.png" node scripts/sheep-shot.mjs; }
//   CHAT=1 CAPTION=1 SAYS="You had 7 [flying|superhero] dreams last month." \
//     shot "/search?q=cicada&id=80" flying
//   B5="I own no dream dictionary. I count. [Aliens|alien]: 4 dreams, all on a Sunday."
//   CHAT=1 CAPTION=1 SAYS="$B5" shot "/symbols?id=56" aliens-symbol
//   TIP="Did you know search has filters?" shot "/search?symbols=20" search-zombie
//   TIP="Did you know the symbols chart has a custom only checkbox?" \
//     CLICK='.chart-card input[type="checkbox"]' CARD=".chart-card > .MuiCard-root" \
//     DROP=".chart-card + .MuiGrid-item" shot "/stats?range=all" stats-custom
//   shot "/settings?id=your-data" settings-export
//   shot "/search?q=&id=89" electric-sheep
//   # Settings' built-in symbols, twelve of them (four rows), with the sheep and without
//   C='[data-stage="card"]'
//   KEEP=".lucidicon-scream, .lucidicon-superhero, .lucidicon-unicorn, .lucidicon-zombie,
//     .lucidicon-dracula, .lucidicon-falling, .lucidicon-mermaid, .lucidicon-care,
//     .lucidicon-alien, .lucidicon-dragon, .lucidicon-geometry, .lucidicon-music"
//   export DROP="$C .MuiCardHeader-root, $C .MuiCardContent-root > p, $C .MuiFormLabel-root,
//     $C .MuiFormControlLabel-root, $C .MuiCardActions-root,
//     $C .MuiToggleButtonGroup-root > button:not(:has($KEEP))"
//   # the card itself is framed, not its form (the card the sheep stands under is 16px wider
//   # than its form on each side, so it reached the window's edges and lost its corners and
//   # half its padding there), at its resting width (NARROW), in a window 32px wider, so it
//   # keeps its width and the symbols their rows: the landing page's slide (2026-12-19), the
//   # ads' two scenes since 2026-12-20
//   SC="form#symbols > .MuiCard-root"
//   VIEWPORT=452 NARROW=1 CARD="$SC" shot "/settings?id=symbols" settings-symbols-card
//   SHEEP=0 VIEWPORT=452 NARROW=1 CARD="$SC" shot "/settings?id=symbols" settings-symbols-card-alone
//   unset DROP; export VIEWPORT=480
//   FOLD=0 TIP="Did you know the dreams calendar has a tab" \
//     ALSO=".MuiGrid-grid-md-5 > div.relative" \
//     DROP="h1.heading, .MuiGrid-container:has(> .MuiGrid-item > fieldset form#sleepingTime)" \
//     shot "/dreams?date=2026-12-09&id=94" calendar
//   PEN='[data-card-expanded] button[aria-label="edit dream"]:visible'
//   VIEWPORT_HEIGHT=2600 TYPE=my SHEEP=0 CARD=".MuiCard-root:has(input#tags-filled)" \
//     CLICK="$PEN; form button:has-text('More'); input#tags-filled" \
//     ALSO=".MuiAutocomplete-popper" \
//     DROP="$C form > .MuiTextField-root:has(textarea), $C form > button.MuiButton-outlined" \
//     shot "/dreams?date=2026-12-05&id=92" dream-edit
//   FOLD=0 TIP="Psst: I interpret your own symbols" ALSO="div.mb-3:has(.lucidicon-device)" \
//     DROP="div.mb-3:has(.lucidicon-tag):not(:has([data-stage])),
//       $C .MuiCardContent-root > p.mt-4, $C .MuiCardContent-root > ul" \
//     shot "/symbols?id=47" animals
//   F="form#search-dream"
//   TIP="Psst: did you know that I can interpret your dreams?" ALSO="$F, $F ~ p.MuiTypography-h4" \
//     shot "/search?q=frog&id=90" search-frog
//   # more charts for the landing page's slides (below): the sleep chart, its own tip unticked,
//   # the "matching dreams" line dropped so the sheep hangs from the card; the type chart
//   G=".MuiGrid-spacing-xs-3 > .MuiGrid-item"
//   VIEWPORT=420 TIP="Did you know the sleep chart has a smooth checkbox?" \
//     CARD="div.mb-6 > .MuiCard-root" \
//     DROP="div.mb-6 + p.MuiTypography-h4, $G:has(> .MuiCard-root)" \
//     shot "/stats?range=custom&from=2026-11-14&to=2026-12-13" stats-sleep
//   TIP="Did you know View as list" CARD="$G:has(+ .chart-card) > .MuiCard-root" \
//     DROP=".chart-card, .chart-card + .MuiGrid-item" shot "/stats?range=all" stats-type
//   # (2026-12-19) the sleep chart again, smooth ticked (then a click on its title: the pointer
//   # left on the box tints it), and the dreams chart as a calendar over a range longer than its
//   # card (a phone's card holds about 21 weeks: from June on, the oldest ones scroll out on the
//   # left), the other charts dropped so the sheep hangs from it
//   SL="div.mb-6 > .MuiCard-root"
//   VIEWPORT=420 TIP="Did you know the sleep chart has a smooth checkbox?" \
//     CLICK="$SL input[type=\"checkbox\"]; $SL .MuiTypography-subtitle1" CARD="$SL" \
//     DROP="div.mb-6 + p.MuiTypography-h4, $G:has(> .MuiCard-root)" \
//     shot "/stats?range=custom&from=2026-11-14&to=2026-12-13" stats-sleep-smooth
//   VIEWPORT=420 TIP="Did you know the dreams, mood and recall charts have a calendar checkbox?" \
//     CLICK='input[aria-label="dreams chart as a calendar"]' \
//     CARD='.MuiCard-root:has([data-stat-calendar="dream"])' \
//     DROP="$G:not(:has([data-stat-calendar])):not(:has([data-electric-sheep]))" \
//     shot "/stats?range=custom&from=2026-06-01&to=2026-12-19" stats-calendar
//   # (2026-12-20) four of those Stats cards once more without the sheep, for the `scatter-`
//   # pictures (below): a click on the card's title after its box, so no hover tint stays
//   CC=".chart-card > .MuiCard-root" CAL='.MuiCard-root:has([data-stat-calendar="dream"])'
//   export SHEEP=0 VIEWPORT=420
//   CLICK="$CC input[type=\"checkbox\"]; $CC .MuiTypography-subtitle1" CARD="$CC" \
//     DROP=".chart-card + .MuiGrid-item" shot "/stats?range=all" stats-custom-alone
//   CLICK="$SL input[type=\"checkbox\"]; $SL .MuiTypography-subtitle1" CARD="$SL" \
//     DROP="div.mb-6 + p.MuiTypography-h4, $G:has(> .MuiCard-root)" \
//     shot "/stats?range=custom&from=2026-11-14&to=2026-12-13" stats-sleep-smooth-alone
//   CLICK="input[aria-label=\"dreams chart as a calendar\"]; $CAL .MuiTypography-subtitle1" \
//     CARD="$CAL" DROP="$G:not(:has([data-stat-calendar])):not(:has([data-electric-sheep]))" \
//     shot "/stats?range=custom&from=2026-06-01&to=2026-12-19" stats-calendar-alone
//   VIEWPORT=480 CARD="$G:has(+ .chart-card) > .MuiCard-root" \
//     DROP=".chart-card, .chart-card + .MuiGrid-item" shot "/stats?range=all" stats-type-alone
//   # (2026-12-21) the rest of the landing page's scenes without the sheep, for its `card-`
//   # pictures (below): the dream of the electric sheep's slide, the sleep chart's bars, the
//   # dreams calendar and the search
//   shot "/search?q=&id=89" electric-sheep-alone
//   CARD="$SL" DROP="div.mb-6 + p.MuiTypography-h4, $G:has(> .MuiCard-root)" \
//     shot "/stats?range=custom&from=2026-11-14&to=2026-12-13" stats-sleep-alone
//   export VIEWPORT=480
//   FOLD=0 ALSO=".MuiGrid-grid-md-5 > div.relative" \
//     DROP="h1.heading, .MuiGrid-container:has(> .MuiGrid-item > fieldset form#sleepingTime)" \
//     shot "/dreams?date=2026-12-09&id=94" calendar-alone
//   ALSO="$F, $F ~ p.MuiTypography-h4" shot "/search?q=frog&id=90" search-frog-alone
//   unset SHEEP
//   node scripts/ad-images.mjs
//
// The `landing/slide-` pictures (2026-12-17) are the landing page's carousel below 900px
// (SwiperScreenshots): the first pair of the carousel in its devices, then one of those scenes for
// each of its pairs and more charts of Stats, without the logo, on a transparent background
// (the page's own shows through), LANDING_WIDTH wide, into public/assets/landing/ (or
// OUT/landing). Only them:
//   ONLY=slide- node scripts/ad-images.mjs
// Its first slide since 2026-12-22 is `slide-devices-scatter` (`slide-devices-dreams`, the devices
// alone, is still made, and unused): the devices among cards of the app, drawn from the `card-`
// pictures and two slides, so it comes after them (it says which file it is missing). Only it:
//   ONLY=slide-devices-scatter node scripts/ad-images.mjs
// The `landing/card-` pictures (2026-12-21) are those scenes without the electric sheep and its
// bubble: the cards that float over the devices from 900px up (SwiperFloaters). Only them:
//   ONLY=card- node scripts/ad-images.mjs
// The `landing/small-sheep-` pictures (2026-12-21) are the pages' sheep, smaller, for the same
// layer: one for every `small-sheep-` file src/core/components/floaters.ts imports (a new one
// is imported there first), made by sharp from public/assets/sheep-<name>.png. Only them:
//   ONLY=small-sheep- node scripts/ad-images.mjs
//
// No server needed: each picture is a page of its own, put together from the files in
// public/assets and taken by Chromium (`npx playwright install chromium` once if it is missing).
//
// Sizes (Meta's Ads Guide, read 2026-12): 4:5 1440 x 1800 for the feeds, 9:16 1440 x 2560 for
// Stories and Reels, 1:1 1080 x 1080 for a carousel's cards. On 9:16 everything stays inside the
// safe zone (14% free at the top, 35% at the bottom, 6% on each side: Meta's buttons and captions
// cover those). The 1.91:1 link picture is the site's own cover1200x630.jpg.
import { chromium } from "@playwright/test"
import sharp from "sharp"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { dirname, join } from "path"
import { fileURLToPath, pathToFileURL } from "url"

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "assets")
const OUT = process.env.OUT || join(ASSETS, "ads")
const ONLY = process.env.ONLY || ""
const STAGE = process.env.STAGE || join(tmpdir(), "sheep-stage")
const LANDING = process.env.OUT ? join(process.env.OUT, "landing") : join(ASSETS, "landing")

// Where each picture's drawing is (measured once: the files are transparent around it)
const LOCKUP = {
  file: "logo-dreamingsheep-landing.png",
  width: 2000,
  x: 294,
  y: 283,
  w: 1411,
  h: 434,
}
const SHEEP = { file: "logo-dreamingsheep.png", width: 900, x: 94, y: 106, w: 712, h: 688 }
// The landing page's two frames at their own size (1600 x 1200), each screen where its screenshot
// goes, and the part of the frame that is drawn (the rest is transparent)
const FRAMES = { x: 33, y: 49, w: 1532, h: 1102 }
const TABLET_SCREEN = { x: 228, y: 174 } // 1214 x 758
const PHONE_SCREEN = { x: 54, y: 432 } // 356 x 632
// The carousel's pairs, as SwiperScreenshots shows them
const PAIRS = {
  dreams: ["screenshot-dreams-tablet-01.png", "screenshot-dreams-mobile-01.png"],
  "dreams-2": ["screenshot-dreams-tablet-02.png", "screenshot-dreams-mobile-02.png"],
  symbols: ["screenshot-symbols-tablet.png", "screenshot-symbols-mobile.png"],
  stats: ["screenshot-stats-tablet.png", "screenshot-stats-mobile.png"],
  search: ["screenshot-search-tablet.png", "screenshot-search-mobile.png"],
  settings: ["screenshot-settings-tablet-01.png", "screenshot-settings-mobile-01.png"],
  "electric-sheep": [
    "screenshot-electric-sheep-tablet.png",
    "screenshot-electric-sheep-mobile.png",
  ],
}

const FORMATS = {
  "4x5": { width: 1440, height: 1800, safe: { top: 0.06, bottom: 0.06, side: 0.06 } },
  "9x16": { width: 1440, height: 2560, safe: { top: 0.14, bottom: 0.35, side: 0.06 } },
  "1x1": { width: 1080, height: 1080, safe: { top: 0.06, bottom: 0.06, side: 0.06 } },
}
const GAP = 0.04 // between the logo and the devices, of the picture's width

const src = (file) => pathToFileURL(join(ASSETS, file)).href

// a part of a picture, `width` wide
const cut = (picture, width) => {
  const scale = width / picture.w
  return `<div style="position:relative;overflow:hidden;width:${width}px;height:${
    picture.h * scale
  }px">
    <img src="${src(picture.file)}" style="position:absolute;left:${-picture.x * scale}px;top:${
    -picture.y * scale
  }px;width:${picture.width * scale}px"></div>`
}

// the tablet and the phone with one pair of screenshots, `width` wide
const devices = ([tablet, phone], width) => {
  const scale = width / FRAMES.w
  const at = ({ x, y }) => `position:absolute;left:${x}px;top:${y}px`
  return `<div style="position:relative;overflow:hidden;width:${width}px;height:${
    FRAMES.h * scale
  }px">
    <div style="position:absolute;left:${-FRAMES.x * scale}px;top:${
    -FRAMES.y * scale
  }px;width:1600px;
      height:1200px;transform:scale(${scale});transform-origin:0 0">
      <img src="${src("nexus10.png")}" style="${at({ x: 0, y: 0 })}">
      <img src="${src(tablet)}" style="${at(TABLET_SCREEN)}">
      <img src="${src("nexus5.png")}" style="${at({ x: 0, y: 0 })}">
      <img src="${src(phone)}" style="${at(PHONE_SCREEN)}">
    </div></div>`
}

// a picture with nothing around it, on a transparent background
const bare = (content) => `<!DOCTYPE html>
<html><body style="margin:0;background:transparent">${content}</body></html>`

const page = ({ width, height, safe }, content) => `<!DOCTYPE html>
<html><head><style>
  /* each part keeps its size: what does not fit runs out of the safe zone, where the check after
     the layout sees it, instead of being squeezed and cut */
  body > div > * { flex-shrink: 0; }
</style></head><body style="margin:0;width:${width}px;height:${height}px;position:relative;overflow:hidden">
  <img src="${src("background-canvas.jpg")}"
    style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
  <div style="position:absolute;left:${safe.side * width}px;right:${safe.side * width}px;top:${
  safe.top * height
}px;bottom:${safe.bottom * height}px;display:flex;flex-direction:column;align-items:center;
    justify-content:center;gap:${GAP * width}px">${content}</div>
</body></html>`

// the room inside the safe zone
const room = ({ width, height, safe }) => ({
  w: width * (1 - 2 * safe.side),
  h: height * (1 - safe.top - safe.bottom),
})
const gap = (format) => GAP * format.width

// the logo above the devices, the logo three quarters as wide, both as large as the room allows
const logoAndDevices = (format, pair) => {
  const { w, h } = room(format)
  const logoShare = 0.75
  const perWidth = FRAMES.h / FRAMES.w + (logoShare * LOCKUP.h) / LOCKUP.w
  const width = Math.min(w, (h - GAP * format.width) / perWidth)
  return cut(LOCKUP, width * logoShare) + devices(PAIRS[pair], width)
}

// A scene of the app up close (a card, the sheep and its bubble: STAGE, above) under the logo
// with its "Long time no sleep?", the logo this share of the room's width, the scene as large as
// the rest of the room allows
const LOGO_SHARE = 0.7
const logoAndScene = (format, file) => {
  const { w, h } = room(format)
  const logo = w * LOGO_SHARE
  const size = pngSize(file)
  const scale = Math.min(w / size.w, (h - (logo * LOCKUP.h) / LOCKUP.w - gap(format)) / size.h)
  return `${cut(LOCKUP, logo)}<img src="${pathToFileURL(file).href}"
    style="width:${size.w * scale}px;height:${size.h * scale}px">`
}

// a PNG's size, from its header
const pngSize = (path) => {
  const head = readFileSync(path).subarray(16, 24)
  return { w: head.readUInt32BE(0), h: head.readUInt32BE(4) }
}

const jobs = []
for (const [ratio, format] of Object.entries(FORMATS)) {
  jobs.push({ name: `brand-${ratio}`, format, content: () => cut(LOCKUP, room(format).w) })
  for (const pair of ["electric-sheep", "dreams"])
    jobs.push({
      name: `devices-${pair}-${ratio}`,
      format,
      content: () => logoAndDevices(format, pair),
    })
}
for (const pair of Object.keys(PAIRS)) {
  const format = FORMATS["1x1"]
  const { w, h } = room(format)
  jobs.push({
    name: `carousel-${pair}`,
    format,
    content: () => devices(PAIRS[pair], Math.min(w, (h * FRAMES.w) / FRAMES.h)),
  })
}
// The scenes picked (2026-12-16): one for each page of the journal, for the feeds and a carousel's
// cards (4:5), the symbol's card for Stories and Reels too (9:16: it is the shortest), and the dream
// being edited (2026-12-18): its open list of symbols would sit under a Story's caption and button
// if its 4:5 were shown there
const TALL = ["symbols", "dreams-edit"]
const SCENES = {
  dreams: "flying.png",
  symbols: "aliens-symbol.png",
  search: "search-zombie.png",
  stats: "stats-custom.png",
  settings: "settings-symbols-card.png",
  "settings-alone": "settings-symbols-card-alone.png",
  "your-data": "settings-export.png",
  "electric-sheep": "electric-sheep.png",
  // the tops of the landing page's carousel, several parts of a page together
  "dreams-calendar": "calendar.png",
  "dreams-edit": "dream-edit.png",
  "symbols-list": "animals.png",
  "search-results": "search-frog.png",
}
for (const [scene, stage] of Object.entries(SCENES))
  for (const ratio of TALL.includes(scene) ? ["4x5", "9x16"] : ["4x5"]) {
    const format = FORMATS[ratio]
    const file = join(STAGE, stage)
    jobs.push({
      name: `float-${scene}-${ratio}`,
      format,
      stage: file,
      content: () => logoAndScene(format, file),
    })
  }
// The landing page's slides below 900px: the first pair in its devices, then a scene for each pair
// of the carousel and more charts of Stats (SwiperScreenshots says which and in what order; the
// sleep chart's bars are kept, unused, since its smooth line took their place: 2026-12-19),
// nothing around them
const LANDING_WIDTH = 1080
const heightAt = (width, size) => Math.round((size.h * width) / size.w)
jobs.push({
  name: "slide-devices-dreams",
  bare: true,
  format: { width: LANDING_WIDTH, height: heightAt(LANDING_WIDTH, FRAMES) },
  content: () => devices(PAIRS.dreams, LANDING_WIDTH),
})
const SLIDES = {
  "dreams-calendar": "calendar.png",
  "dreams-edit": "dream-edit.png",
  "symbols-list": "animals.png",
  "stats-custom": "stats-custom.png",
  "stats-calendar": "stats-calendar.png",
  "stats-type": "stats-type.png",
  "stats-sleep": "stats-sleep.png",
  "stats-sleep-smooth": "stats-sleep-smooth.png",
  "search-results": "search-frog.png",
  // the card framed whole (2026-12-19), as the ads' Settings scenes are since 2026-12-20
  "settings-symbols": "settings-symbols-card.png",
  // kept, though the carousel no longer shows it (2026-12-17)
  "electric-sheep": "electric-sheep.png",
}
// a staged scene as a picture of the landing page, LANDING_WIDTH wide
const landingPicture = (name, stage) => {
  const file = join(STAGE, stage)
  jobs.push({
    name,
    bare: true,
    stage: file,
    get format() {
      return { width: LANDING_WIDTH, height: heightAt(LANDING_WIDTH, pngSize(file)) }
    },
    content: () =>
      `<img src="${pathToFileURL(file).href}" style="display:block;width:100%;height:100%">`,
  })
}
for (const [slide, stage] of Object.entries(SLIDES)) landingPicture(`slide-${slide}`, stage)
// The cards that float over the landing page's devices (SwiperFloaters, 2026-12-21): the slides'
// scenes without the sheep and its bubble, each next to its slide by name, but for the dream of
// the electric sheep's slide, which is a dream and nothing else now. Two slides float as they
// are and have no card: the dream form (staged without the sheep) and the symbols list (whole,
// its sheep and bubble too).
const CARDS = {
  "dreams-calendar": "calendar-alone.png",
  dream: "electric-sheep-alone.png",
  "stats-custom": "stats-custom-alone.png",
  "stats-calendar": "stats-calendar-alone.png",
  "stats-type": "stats-type-alone.png",
  "stats-sleep": "stats-sleep-alone.png",
  "stats-sleep-smooth": "stats-sleep-smooth-alone.png",
  "search-results": "search-frog-alone.png",
  "settings-symbols": "settings-symbols-card-alone.png",
}
for (const [card, stage] of Object.entries(CARDS)) landingPicture(`card-${card}`, stage)
// The pages' sheep that float there too, smaller: their own files are 1300px wide, and a floating
// sheep is at most 480px wide (zoom 2, blurred), a sharp one at zoom 1 240px, which a screen of
// twice the density draws with 480 pixels. Palette PNGs like the originals, a sixth of their size.
const SMALL_SHEEP_WIDTH = 480
const smallSheep = [
  ...readFileSync(
    join(ASSETS, "..", "..", "src", "core", "components", "floaters.ts"),
    "utf8"
  ).matchAll(/"public\/assets\/landing\/small-sheep-([a-z-]+)\.png"/g),
].map(([, name]) => name)
for (const name of smallSheep.filter((name) => `small-sheep-${name}`.startsWith(ONLY))) {
  mkdirSync(LANDING, { recursive: true })
  const path = join(LANDING, `small-sheep-${name}.png`)
  const { width, height } = await sharp(join(ASSETS, `sheep-${name}.png`))
    .resize({ width: SMALL_SHEEP_WIDTH })
    .png({ palette: true, quality: 100, effort: 10, compressionLevel: 9 })
    .toFile(path)
  console.log(`${path} ${width} x ${height}`)
}
// The devices-dreams pictures with cards of the app dropped around them (2026-12-20, an
// experiment): the landing page's slide scenes without the sheep and its bubble, but for the
// symbols list, which keeps both. Each card gets a width and a slant of its own, and its place
// comes from a seeded random search: off the middle of the two screens (over their frames and a
// little into them is fine) and off the wordmark, over the logo's sheep a little, at most a fifth
// of it out of the picture, as little as can be over the cards before it. Another SEED is another
// throw of the same cards. On 9:16 they may lie in the bands Meta covers: they are decoration.
//   ONLY=scatter node scripts/ad-images.mjs
const SEED = Number(process.env.SEED || 1)
const DROPS = [
  join(ASSETS, "landing", "slide-symbols-list.png"), // whole: its sheep and bubble too
  join(ASSETS, "landing", "slide-dreams-edit.png"), // staged without the sheep already
  join(STAGE, "settings-symbols-card-alone.png"),
  join(STAGE, "stats-calendar-alone.png"),
  join(STAGE, "stats-custom-alone.png"),
  join(STAGE, "stats-sleep-smooth-alone.png"),
  join(STAGE, "stats-type-alone.png"),
]
// how many cards a picture gets, their widths as shares of its width, and their slant in degrees
const SCATTER = {
  "1x1": { count: 4, width: [0.16, 0.24] },
  "4x5": { count: 7, width: [0.16, 0.28] },
  "9x16": { count: 7, width: [0.2, 0.34] },
}
const SLANT = 5
// the logo's wordmark (with "Long time no sleep?" under it): the left part of the lockup
const WORDMARK = 0.66
for (const [ratio, scatter] of Object.entries(SCATTER)) {
  const format = FORMATS[ratio]
  jobs.push({
    name: `scatter-devices-dreams-${ratio}`,
    format,
    stages: DROPS,
    scatter: { ...scatter, seed: SEED * 1000 + Object.keys(SCATTER).indexOf(ratio) },
    content: () => logoAndDevices(format, "dreams"),
  })
}

// The phone carousel's first slide (2026-12-22): the devices in the middle of a picture of the
// carousel's own shape (5:7), the cards of the app scattered over the room above and below them
// and a little over their frames, every one whole inside the picture (its edge is the page's
// background in the carousel). The charts are the larger ones; the symbols list keeps its sheep
// and bubble, and no other sheep is drawn: those float over the carousel (SwiperFloaters).
// PHONE_SEED 3 was picked out of nine throws; another one is another throw of the same cards.
//   ONLY=slide-devices-scatter node scripts/ad-images.mjs
const PHONE_SEED = Number(process.env.PHONE_SEED || 3)
const PHONE_SLIDE = { width: LANDING_WIDTH, height: Math.round((LANDING_WIDTH * 7) / 5) }
const PHONE_DEVICES = (() => {
  const w = PHONE_SLIDE.width
  const h = (w * FRAMES.h) / FRAMES.w
  return { x: (PHONE_SLIDE.width - w) / 2, y: (PHONE_SLIDE.height - h) / 2, w, h }
})()
const landingCard = (name, width) => ({ file: join(ASSETS, "landing", `${name}.png`), width })
const PHONE_DROPS = [
  landingCard("card-stats-calendar", [0.3, 0.38]),
  landingCard("card-stats-custom", [0.3, 0.38]),
  landingCard("card-stats-sleep-smooth", [0.3, 0.38]),
  landingCard("card-stats-type", [0.26, 0.32]),
  landingCard("slide-dreams-edit", [0.2, 0.25]),
  landingCard("card-settings-symbols", [0.24, 0.3]),
  landingCard("slide-symbols-list", [0.2, 0.25]),
]
jobs.push({
  name: "slide-devices-scatter",
  bare: true,
  // the first picture a phone shows: 308 KB as a palette PNG instead of 966 KB
  palette: true,
  format: PHONE_SLIDE,
  stages: PHONE_DROPS.map(({ file }) => file),
  scatter: {
    count: PHONE_DROPS.length,
    seed: PHONE_SEED * 1000 + 100,
    files: PHONE_DROPS,
    inside: true,
  },
  // no logo on this one: an empty box
  boxes: [{ x: 0, y: 0, w: 0, h: 0 }, PHONE_DEVICES],
  content: () =>
    `<div style="position:relative;width:${PHONE_SLIDE.width}px;height:${
      PHONE_SLIDE.height
    }px"><div style="position:absolute;left:${PHONE_DEVICES.x}px;top:${
      PHONE_DEVICES.y
    }px">${devices(PAIRS.dreams, PHONE_DEVICES.w)}</div></div>`,
})

// mulberry32: the same throw for the same seed
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const overlap = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
// a box made smaller by these shares of its width (sides) and height (top, bottom)
const inset = (box, side, top, bottom) => ({
  x: box.x + box.w * side,
  y: box.y + box.h * top,
  w: box.w * (1 - 2 * side),
  h: box.h * (1 - top - bottom),
})

// where the cards go, given where the logo and the devices are on the picture
// `files`: the cards to pick from (DROPS by default), each a file or { file, width: [min, max] }
// with a width range of its own; `inside`: every card whole inside the picture, a little in from
// its edges (the ads let a card run out of the picture by up to a fifth)
const throwCards = (
  { width, height },
  { count, width: [min, max] = [0, 0], seed, files = DROPS, inside = false },
  logo,
  devicesBox
) => {
  const random = seeded(seed)
  const scale = devicesBox.w / FRAMES.w
  const screen = ({ x, y }, w, h) => ({
    x: devicesBox.x + (x - FRAMES.x) * scale,
    y: devicesBox.y + (y - FRAMES.y) * scale,
    w: w * scale,
    h: h * scale,
  })
  // what a card keeps off, and how much it minds: the screens but their navbars and a strip of
  // their sides (the dream card of each reaches down to its screen's bottom edge), the wordmark,
  // the logo's sheep
  const avoid = [
    { box: inset(screen(TABLET_SCREEN, 1214, 758), 0.1, 0.12, 0.02), weight: 20 },
    { box: inset(screen(PHONE_SCREEN, 356, 632), 0.12, 0.12, 0.02), weight: 20 },
    { box: { ...logo, w: logo.w * WORDMARK }, weight: 20 },
    { box: { ...logo, x: logo.x + logo.w * WORDMARK, w: logo.w * (1 - WORDMARK) }, weight: 8 },
  ]
  // how far apart the cards would rather be: a nearby card costs a little even when they do not
  // touch, so they spread over the picture instead of piling up where the most room is
  const apart = 0.25 * width
  const picture = { x: 0, y: 0, w: width, h: height }
  const cards = files
    .map((drop) => ({ drop, order: random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, count)
    .map(({ drop }) => {
      const { file, width: [low, high] = [min, max] } =
        typeof drop === "string" ? { file: drop } : drop
      const size = pngSize(file)
      const w = (low + (high - low) * random()) * width
      return { file, w, h: (w * size.h) / size.w, turn: (random() * 2 - 1) * SLANT }
    })
    // the largest first, so the smaller ones lie on top
    .sort((a, b) => b.w * b.h - a.w * a.h)
  // how far a card may run out of the picture, a share of its size (below 0: how far in it stays)
  const out = inside ? -0.04 : 0.2
  const placed = []
  for (const card of cards) {
    const area = card.w * card.h
    let best
    for (let i = 0; i < 4000; i++) {
      const box = {
        x: -out * card.w + random() * (width - (1 - 2 * out) * card.w),
        y: -out * card.h + random() * (height - (1 - 2 * out) * card.h),
        w: card.w,
        h: card.h,
      }
      const near = placed.reduce(
        (sum, other) =>
          sum +
          Math.exp(
            -Math.hypot(
              box.x + box.w / 2 - (other.x + other.w / 2),
              box.y + box.h / 2 - (other.y + other.h / 2)
            ) / apart
          ),
        0
      )
      const cost =
        avoid.reduce((sum, { box: other, weight }) => sum + weight * overlap(box, other), 0) /
          area +
        (2 * placed.reduce((sum, other) => sum + overlap(box, other), 0)) / area +
        3 * (1 - overlap(box, picture) / area) +
        0.5 * near
      if (!best || cost < best.cost) best = { ...box, cost }
    }
    placed.push({ ...card, x: best.x, y: best.y })
  }
  return placed
}

// the cards on the picture, each with a shadow under it
const dropCards = async (tab, job) => {
  const [logo, devicesBox] =
    job.boxes ??
    (await tab.evaluate(() =>
      [...document.body.lastElementChild.children].map((part) => {
        const { left, top, width, height } = part.getBoundingClientRect()
        return { x: left, y: top, w: width, h: height }
      })
    ))
  const { width } = job.format
  const cards = throwCards(job.format, job.scatter, logo, devicesBox).map((card) => ({
    ...card,
    src: pathToFileURL(card.file).href,
    shadow: `drop-shadow(0 ${0.006 * width}px ${0.012 * width}px rgba(0, 0, 0, 0.4))`,
  }))
  await tab.evaluate((cards) => {
    for (const { src, x, y, w, h, turn, shadow } of cards) {
      const image = document.createElement("img")
      image.src = src
      image.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;
        transform:rotate(${turn}deg);filter:${shadow}`
      document.body.append(image)
    }
    return Promise.all([...document.images].map((image) => image.decode()))
  }, cards)
}

// the Page's picture: Facebook and Instagram show it as a circle, so the whole sheep stays inside
jobs.push({
  name: "page-profile",
  format: { width: 1080, height: 1080, safe: { top: 0, bottom: 0, side: 0 } },
  content: () => cut(SHEEP, 1080 * 0.64),
})
// the Page's cover: twice Meta's 851 x 315. Phones and computers cut it differently (2.4:1, 16:9,
// both from the left) and the Page's picture covers its bottom-left corner, so the logo stays in
// the middle 55% of its width and 70% of its height
const COVER = { width: 1702, height: 630, safe: { top: 0.15, bottom: 0.15, side: 0.225 } }
jobs.push({ name: "page-cover", format: COVER, content: () => cut(LOCKUP, room(COVER).w) })

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ deviceScaleFactor: 1 })
  const tab = await context.newPage()
  mkdirSync(OUT, { recursive: true })
  const html = join(tmpdir(), `ad-images-${process.pid}.html`)
  for (const job of jobs.filter((job) => job.name.startsWith(ONLY))) {
    const missing = (job.stages ?? [job.stage]).find((stage) => stage && !existsSync(stage))
    if (missing) {
      console.log(`skipped ${job.name}: no ${missing} (see the top of this file)`)
      continue
    }
    const { width, height } = job.format
    writeFileSync(html, job.bare ? bare(job.content()) : page(job.format, job.content()))
    await tab.setViewportSize({ width, height })
    await tab.goto(pathToFileURL(html).href)
    await tab.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
    if (job.bare) {
      if (job.scatter) await dropCards(tab, job)
      mkdirSync(LANDING, { recursive: true })
      const path = join(LANDING, `${job.name}.png`)
      if (job.palette) {
        // a palette PNG, as the small sheep: a third of the bytes, nothing to see at its size
        const shot = await tab.screenshot({ type: "png", omitBackground: true })
        await sharp(shot)
          .png({ palette: true, quality: 100, effort: 10, compressionLevel: 9 })
          .toFile(path)
      } else await tab.screenshot({ path, type: "png", omitBackground: true })
      console.log(`${path} ${width} x ${height}`)
      continue
    }
    // whatever is drawn stays inside the safe zone (the box of everything after the background)
    const outside = await tab.evaluate(() => {
      const zone = document.body.lastElementChild.getBoundingClientRect()
      return [...document.body.lastElementChild.children].some((part) => {
        const box = part.getBoundingClientRect()
        return (
          box.left < zone.left - 0.5 ||
          box.right > zone.right + 0.5 ||
          box.top < zone.top - 0.5 ||
          box.bottom > zone.bottom + 0.5
        )
      })
    })
    if (outside) throw new Error(`${job.name}: something runs out of its safe zone`)
    // after the check: the cards may lie anywhere
    if (job.scatter) await dropCards(tab, job)
    const path = join(OUT, `${job.name}.jpg`)
    await tab.screenshot({ path, type: "jpeg", quality: 90 })
    console.log(`${path} ${width} x ${height}`)
  }
} finally {
  await browser.close()
}
