// Pictures for the Facebook / Instagram ads and the Page behind them, made from the site's own
// pictures: the painted background, the logo with its "Long time no sleep?", the sheep, and the
// landing page's device frames with the screenshots of its carousel (SwiperScreenshots). No new
// words: whatever an ad says is typed into the ad, not drawn on its picture.
//
//   node scripts/ad-images.mjs                  every picture, into public/assets/ads/
//   ONLY=devices node scripts/ad-images.mjs     the ones whose name starts with "devices"
//
// No server needed: each picture is a page of its own, put together from the files in
// public/assets and taken by Chromium (`npx playwright install chromium` once if it is missing).
//
// Sizes (Meta's Ads Guide, read 2026-12): 4:5 1440 x 1800 for the feeds, 9:16 1440 x 2560 for
// Stories and Reels, 1:1 1080 x 1080 for a carousel's cards. On 9:16 everything stays inside the
// safe zone (14% free at the top, 35% at the bottom, 6% on each side: Meta's buttons and captions
// cover those). The 1.91:1 link picture is the site's own cover1200x630.jpg.
import { chromium } from "@playwright/test"
import { mkdirSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { dirname, join } from "path"
import { fileURLToPath, pathToFileURL } from "url"

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "assets")
const OUT = process.env.OUT || join(ASSETS, "ads")
const ONLY = process.env.ONLY || ""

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

const page = ({ width, height, safe }, content) => `<!DOCTYPE html>
<html><body style="margin:0;width:${width}px;height:${height}px;position:relative;overflow:hidden">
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
const logoAndDevices = (format, pair) => {
  const { w, h } = room(format)
  const logoShare = 0.75
  const perWidth = FRAMES.h / FRAMES.w + (logoShare * LOCKUP.h) / LOCKUP.w
  const width = Math.min(w, (h - GAP * format.width) / perWidth)
  return cut(LOCKUP, width * logoShare) + devices(PAIRS[pair], width)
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
    const { width, height } = job.format
    writeFileSync(html, page(job.format, job.content()))
    await tab.setViewportSize({ width, height })
    await tab.goto(pathToFileURL(html).href)
    await tab.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
    const path = join(OUT, `${job.name}.jpg`)
    await tab.screenshot({ path, type: "jpeg", quality: 90 })
    console.log(`${path} ${width} x ${height}`)
  }
} finally {
  await browser.close()
}
