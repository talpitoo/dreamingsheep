// Pictures for the Facebook / Instagram ads and the Page behind them, made from the site's own
// pictures: the painted background, the logo with its "Long time no sleep?", the sheep, and the
// landing page's device frames with the screenshots of its carousel (SwiperScreenshots). Those
// carry no words of their own: whatever such an ad says is typed into the ad. The `slogan-` ones
// do: a line the maintainer picked (2026-12-16) drawn on the picture, in white, with the journal's
// own icons in it.
//
//   node scripts/ad-images.mjs                  every picture, into public/assets/ads/
//   ONLY=devices node scripts/ad-images.mjs     the ones whose name starts with "devices"
//
// The `slogan-sheep-` pictures are one card up close, with the electric sheep and its bubble, on
// a phone's layout: a dream on Search for 4:5, a symbol's own card for 9:16 (shorter, so the
// bubble's words come out larger inside its safe zone; there the symbol's name is plain words, as
// the app shows it on that symbol's card). Taken first by scripts/sheep-shot.mjs on a transparent
// background into STAGE (without them these pictures are skipped), on the local demo data
// (2026-12-16), from a server of your own with ELECTRIC_SHEEP_STUB=1:
//   export BASE=http://localhost:3000 CHAT=1 CAPTION=1 BACKGROUND=transparent SIZE=fit ZOOM=3
//   export VIEWPORT=420 BUBBLE_WIDTH=0 STAGE=/tmp/sheep-stage
//   shot() { PAGE="$1" OUT="$STAGE/$2.png" SAYS="$3" node scripts/sheep-shot.mjs; }
//   shot "/search?q=cicada&id=80" flying "You had 7 [flying|superhero] dreams last month."
//   shot "/symbols?id=17" flying-symbol "You had 7 flying{superhero} dreams last month."
//   B5="I own no dream dictionary. I count. [Aliens|alien]: 4 dreams, all on a Sunday."
//   shot "/search?q=fish%20trap&id=76" aliens "$B5"
//   shot "/symbols?id=56" aliens-symbol "$B5"
//   B4="Do androids{c-3po} dream of electric sheep? I dream of your journal."
//   B4="$B4 Ask me anything about it."
//   shot "/search?q=electric%20sheep&id=89" androids "$B4"
//   shot "/symbols?id=24" androids-symbol "$B4"
// Two cards of the 4:5 carousel show new pictures: Settings' PDF export card up close, with the
// sheep's own line under it, and Search for the zombies symbol, taken into STAGE as a pair of the
// landing page's screenshots are (DEVICE)
//   CAPTION=0 shot "/settings?id=your-data" settings-export ""
//   unset CHAT CAPTION BACKGROUND SIZE ZOOM VIEWPORT BUBBLE_WIDTH
//   device() { PAGE="$1" DEVICE="$2" OUT="$STAGE/$3-$2.png" node scripts/sheep-shot.mjs; }
//   export TIP="Did you know search has filters?"
//   device "/search?symbols=20" tablet search-zombie
//   BUBBLE_AT=860 device "/search?symbols=20" mobile search-zombie
//   node scripts/ad-images.mjs
//
// No server needed: each picture is a page of its own, put together from the files in
// public/assets and taken by Chromium (`npx playwright install chromium` once if it is missing).
//
// Sizes (Meta's Ads Guide, read 2026-12): 4:5 1440 x 1800 for the feeds, 9:16 1440 x 2560 for
// Stories and Reels, 1:1 1080 x 1080 for a carousel's cards. On 9:16 everything stays inside the
// safe zone (14% free at the top, 35% at the bottom, 6% on each side: Meta's buttons and captions
// cover those). The 1.91:1 link picture is the site's own cover1200x630.jpg.
import { chromium } from "@playwright/test"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { dirname, isAbsolute, join } from "path"
import { fileURLToPath, pathToFileURL } from "url"

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "assets")
const OUT = process.env.OUT || join(ASSETS, "ads")
const ONLY = process.env.ONLY || ""
const STAGE = process.env.STAGE || join(tmpdir(), "sheep-stage")
const FONT = join(ASSETS, "..", "fonts", "lucidicon.ttf")
// the journal's icons by their names, as the site's stylesheet maps them to the icon font
const ICONS = Object.fromEntries(
  [
    ...readFileSync(join(ASSETS, "..", "..", "src", "styles", "fonts.css"), "utf8").matchAll(
      /\.lucidicon-([a-z0-9-]+):before \{\s*content: "\\([0-9a-f]+)";/g
    ),
  ].map(([, name, code]) => [name, String.fromCodePoint(parseInt(code, 16))])
)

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

const src = (file) => pathToFileURL(isAbsolute(file) ? file : join(ASSETS, file)).href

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

const page = ({ width, height, safe }, content) => `<!DOCTYPE html>
<html><head><style>
  @font-face { font-family: lucidicon; src: url("${pathToFileURL(FONT).href}"); }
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

// the logo above the devices, the logo three quarters as wide, both as large as the room allows
// (less `reserved` of its height: a slogan's above them)
const logoAndDevices = (format, pair, reserved = 0) => {
  const { w } = room(format)
  const h = room(format).h - reserved
  const logoShare = 0.75
  const perWidth = FRAMES.h / FRAMES.w + (logoShare * LOCKUP.h) / LOCKUP.w
  const width = Math.min(w, (h - GAP * format.width) / perWidth)
  return cut(LOCKUP, width * logoShare) + devices(PAIRS[pair], width)
}

// A slogan: white, in two lines (a line break where "\n" is), each line as wide as it is; an
// icon of the journal where "{unicorn}" is, right after the word it is glued to. Its box is two
// lines high whatever it says, so the pictures of a carousel keep their devices the same size
const SLOGAN = { size: 72, lineHeight: 1.25 }
const sloganBox = (size = SLOGAN.size) => 2 * SLOGAN.lineHeight * size
const slogan = (text, size = SLOGAN.size) => {
  const words = text
    .replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`)
    .replace(/\n/g, "<br>")
    .replace(/\{([a-z0-9-]+)\}/g, (_, name) => {
      if (!ICONS[name]) throw new Error(`no icon "${name}" in src/styles/fonts.css`)
      return `<span style="font-family:lucidicon;font-weight:normal;font-size:0.95em;
        margin:0 0.06em 0 0.25em">${ICONS[name]}</span>`
    })
  return `<div style="height:${sloganBox(size)}px;display:flex;align-items:center;
    justify-content:center;flex-shrink:0;white-space:nowrap;text-align:center;color:#fff;
    font:600 ${size}px/${SLOGAN.lineHeight} Lato, 'Noto Sans', sans-serif;
    text-shadow:0 2px 16px rgba(0,0,0,0.3)"><div>${words}</div></div>`
}

// a picture of STAGE (a transparent PNG), as large as the room under a slogan allows
const upClose = (format, file) => {
  const { w, h } = room(format)
  const size = pngSize(file)
  const scale = Math.min(w / size.w, (h - sloganBox() - gap(format)) / size.h)
  return `<img src="${pathToFileURL(file).href}"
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
// The maintainer's picks (2026-12-16): the slogans A1 and A4, the sheep's lines B1 (its first
// sentence), B5 and B4, a line for each card of the carousel
const STOP_COUNTING = "Stop counting sheep.\nLet the sheep count your dreams."
const NOT_AN_ORACLE = "Not an oracle.\nYour dream copilot."
const CAROUSEL_LINES = {
  dreams: "Write it down\nbefore you forget.",
  "dreams-2": "Lucid or not,\nevery dream counts.",
  symbols: "Tag the unicorns{unicorn}.\nAnd the zombies{zombie}.",
  stats: "Patterns,\nnot prophecies.",
  search: "Find every dream\nwith a zombie{zombie} in it.",
  settings: "Your dreams stay yours:\nexport as PDF or delete them all.",
  "electric-sheep": "Ask the sheep.\nIt's a copilot, not an oracle.",
}
const UP_CLOSE = { flying: STOP_COUNTING, aliens: NOT_AN_ORACLE, androids: NOT_AN_ORACLE }
const gap = (format) => GAP * format.width
for (const ratio of ["4x5", "9x16"]) {
  const format = FORMATS[ratio]
  // a slogan above the logo and the devices
  for (const [pair, words] of [
    ["dreams", STOP_COUNTING],
    ["electric-sheep", NOT_AN_ORACLE],
  ])
    jobs.push({
      name: `slogan-devices-${pair}-${ratio}`,
      format,
      content: () => slogan(words) + logoAndDevices(format, pair, sloganBox() + gap(format)),
    })
  // a slogan above one card up close, the sheep and its bubble (STAGE, above)
  for (const [shot, words] of Object.entries(UP_CLOSE)) {
    const stage = join(STAGE, ratio === "9x16" ? `${shot}-symbol.png` : `${shot}.png`)
    jobs.push({
      name: `slogan-sheep-${shot}-${ratio}`,
      format,
      stage,
      content: () => slogan(words) + upClose(format, stage),
    })
  }
}
// the carousel's cards for Instagram's feed (4:5), each with its line. Two show what their line
// says on new pictures (STAGE, above): Search for the zombies symbol on the devices, and the PDF
// export card of Settings up close, the sheep under it with its own line
const STAGED_PAIRS = { search: "search-zombie" }
const UP_CLOSE_CARDS = { settings: "settings-export" }
for (const [pair, words] of Object.entries(CAROUSEL_LINES)) {
  const format = FORMATS["4x5"]
  const { w, h } = room(format)
  const height = h - sloganBox() - gap(format)
  const staged =
    STAGED_PAIRS[pair] &&
    ["tablet", "mobile"].map((device) => join(STAGE, `${STAGED_PAIRS[pair]}-${device}.png`))
  const card = UP_CLOSE_CARDS[pair] && join(STAGE, `${UP_CLOSE_CARDS[pair]}.png`)
  jobs.push({
    name: `slogan-carousel-${pair}-4x5`,
    format,
    stage: staged || card || undefined,
    content: () =>
      slogan(words) +
      (card
        ? upClose(format, card)
        : devices(staged || PAIRS[pair], Math.min(w, (height * FRAMES.w) / FRAMES.h))),
  })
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
    const missing = [job.stage ?? []].flat().find((file) => !existsSync(file))
    if (missing) {
      console.log(`skipped ${job.name}: no ${missing} (see the top of this file)`)
      continue
    }
    const { width, height } = job.format
    writeFileSync(html, page(job.format, job.content()))
    await tab.setViewportSize({ width, height })
    await tab.goto(pathToFileURL(html).href)
    await tab.evaluate(() =>
      Promise.all([...document.images].map((image) => image.decode()).concat(document.fonts.ready))
    )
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
    const path = join(OUT, `${job.name}.jpg`)
    await tab.screenshot({ path, type: "jpeg", quality: 90 })
    console.log(`${path} ${width} x ${height}`)
  }
} finally {
  await browser.close()
}
