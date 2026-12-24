// A wide picture in the look of public/assets/ads/scatter-devices-dreams-*: the logo with its
// "Long time no sleep?", the landing page's two devices with the dreams pair, and cards of the
// app thrown around them. 1270 x 760 (the size of a product gallery's picture) and twice that.
// Made twice, the background the only difference: the painted one, and none (`-transparent`).
// Nothing touches an edge: everything, a card's shadow too, stays 24px in at 1270 x 760, which
// is checked on the pictures themselves, and a throw that does not keep it is not written.
//
//   node scripts/wide-scatter.mjs                 into public/assets/ads/
//   SEED=4 node scripts/wide-scatter.mjs          another throw of the same cards
//   LAYOUT=side node scripts/wide-scatter.mjs     the logo left of the devices (default: stack,
//                                                 the logo above them)
//   STYLE=bold node scripts/wide-scatter.mjs      the devices and the cards larger, the cards
//                                                 over the devices' edges as on the 4:5 picture
//                                                 (default: tidy, both screens left clear)
//   OUT=/somewhere/else ...                       the folder the four files go into
//
// The files are named by all three: wide-<layout>-<style>-<seed>[-transparent]-<size>.
// Needs no server and no staged scenes: the cards are the landing page's own pictures
// (public/assets/landing). The helpers are copies of scripts/ad-images.mjs (cut, devices, the
// seeded throw), which runs when imported.
import { chromium } from "@playwright/test"
import sharp from "sharp"
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { dirname, join } from "path"
import { fileURLToPath, pathToFileURL } from "url"

const HERE = dirname(fileURLToPath(import.meta.url))
const ASSETS = join(HERE, "..", "public", "assets")
const OUT = process.env.OUT || join(ASSETS, "ads")
const SEED = Number(process.env.SEED || 1)
const LAYOUT = process.env.LAYOUT || "stack"
const STYLE = process.env.STYLE || "tidy"

const WIDTH = 2540
const HEIGHT = 1520
const MARGIN = 48 // 24px at 1270 x 760
// the logo and the devices have hard edges, which the smaller copy's resampling spreads by a
// pixel or two: where they come closest to an edge they keep this much
const EDGE = MARGIN + 8
// a card's shadow: as on the ads, by the picture's width
const SHADOW = { y: 0.006 * WIDTH, blur: 0.012 * WIDTH }

const LOCKUP = {
  file: "logo-dreamingsheep-landing.png",
  width: 2000,
  x: 294,
  y: 283,
  w: 1411,
  h: 434,
}
const FRAMES = { x: 33, y: 49, w: 1532, h: 1102 }
const TABLET_SCREEN = { x: 228, y: 174 } // 1214 x 758
const PHONE_SCREEN = { x: 54, y: 432 } // 356 x 632
const PAIR = ["screenshot-dreams-tablet-01.png", "screenshot-dreams-mobile-01.png"]
const WORDMARK = 0.66
const SLANT = 5

// the cards are the same seven in both styles: the symbols list whole (its sheep and bubble),
// the dream form, Settings' symbols, and four charts. Widths are a share of the picture's width.
const CARD_FILES = [
  "landing/slide-symbols-list.png",
  "landing/slide-dreams-edit.png",
  "landing/card-settings-symbols.png",
  "landing/card-stats-calendar.png",
  "landing/card-stats-custom.png",
  "landing/card-stats-sleep-smooth.png",
  "landing/card-stats-type.png",
]
const STYLES = {
  // both screens stay clear: the devices half the picture's width, a column of cards on each
  // side of them (as wide as the room allows they leave 440px a side, and the cards lie over
  // the screens)
  tidy: {
    widths: [
      [0.13, 0.15],
      [0.11, 0.13],
      [0.13, 0.16],
      [0.14, 0.17],
      [0.14, 0.17],
      [0.14, 0.17],
      [0.13, 0.15],
    ],
    // how much of each screen a card keeps off (side, top, bottom), and how hard
    tablet: { inset: [0.03, 0, 0.02], weight: 30 },
    phone: { inset: [0.05, 0.03, 0.02], weight: 30 },
    frames: 3, // the devices' frames a little: a card may lean on them, the free room comes first
    pad: 0.025 * WIDTH, // how far a card stays from the wordmark's letters
    // how far a card's shadow is taken to reach past the card, in blurs, and kept off the margin
    // too: drop-shadow()'s blur is the standard deviation itself, and at 2.5 of them the shadow
    // is under 1/255 (0.4 x 0.6%)
    reach: 2.5,
  },
  // the 4:5 picture's way: everything larger, the cards over the devices' edges and the
  // tablet's menu bar, only the middle of each screen kept clear
  bold: {
    widths: [
      [0.13, 0.16],
      [0.12, 0.15],
      [0.14, 0.18],
      [0.15, 0.19],
      [0.15, 0.19],
      [0.15, 0.19],
      [0.14, 0.17],
    ],
    tablet: { inset: [0.1, 0.12, 0.02], weight: 20 },
    phone: { inset: [0.12, 0.12, 0.02], weight: 20 },
    frames: 0,
    pad: 0,
    reach: 2, // its first throws were made so, and are kept; the check on the picture decides
  },
}
const style = STYLES[STYLE]
if (!style) throw new Error(`STYLE is one of: ${Object.keys(STYLES).join(", ")}`)
const REACH = {
  side: SHADOW.blur * style.reach,
  top: SHADOW.blur * style.reach,
  bottom: SHADOW.blur * style.reach + SHADOW.y,
}
if (!["stack", "side"].includes(LAYOUT)) throw new Error("LAYOUT is one of: stack, side")

const src = (file) => pathToFileURL(join(ASSETS, file)).href
const at = ({ x, y }) => `position:absolute;left:${x}px;top:${y}px`

const cut = (picture, width) => {
  const scale = width / picture.w
  return `<div style="position:relative;overflow:hidden;width:${width}px;height:${
    picture.h * scale
  }px">
    <img src="${src(picture.file)}" style="position:absolute;left:${-picture.x * scale}px;top:${
    -picture.y * scale
  }px;width:${picture.width * scale}px"></div>`
}
const devices = ([tablet, phone], width) => {
  const scale = width / FRAMES.w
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

// where the logo and the devices are
const boxes = (() => {
  if (LAYOUT === "stack") {
    // the logo three quarters of the devices' width, centred above them. Bold: both as large
    // as the height allows
    const gap = 56
    const perWidth = FRAMES.h / FRAMES.w + (0.75 * LOCKUP.h) / LOCKUP.w
    const w = Number(
      process.env.DEVICES || (STYLE === "bold" ? (HEIGHT - 2 * EDGE - gap) / perWidth : 1300)
    )
    const h = (w * FRAMES.h) / FRAMES.w
    const logoW = 0.75 * w
    const logoH = (logoW * LOCKUP.h) / LOCKUP.w
    const air = (HEIGHT - logoH - gap - h) / 2
    return {
      logo: { x: (WIDTH - logoW) / 2, y: air, w: logoW, h: logoH },
      devices: { x: (WIDTH - w) / 2, y: air + logoH + gap, w, h },
    }
  }
  // side: the logo at the top left, the devices large at the right
  const w = Number(process.env.DEVICES || 1500)
  const h = (w * FRAMES.h) / FRAMES.w
  const logoW = Number(process.env.LOGO || 940)
  return {
    logo: { x: 150, y: 170, w: logoW, h: (logoW * LOCKUP.h) / LOCKUP.w },
    devices: { x: WIDTH - w - 190, y: HEIGHT - h - 120, w, h },
  }
})()

const pngSize = (path) => {
  const head = readFileSync(path).subarray(16, 24)
  return { w: head.readUInt32BE(0), h: head.readUInt32BE(4) }
}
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
const inset = (box, [side, top, bottom]) => ({
  x: box.x + box.w * side,
  y: box.y + box.h * top,
  w: box.w * (1 - 2 * side),
  h: box.h * (1 - top - bottom),
})

const throwCards = ({ logo, devices: devicesBox }) => {
  const random = seeded(SEED * 1000 + 7)
  const scale = devicesBox.w / FRAMES.w
  const screen = ({ x, y }, w, h) => ({
    x: devicesBox.x + (x - FRAMES.x) * scale,
    y: devicesBox.y + (y - FRAMES.y) * scale,
    w: w * scale,
    h: h * scale,
  })
  const { pad } = style
  const avoid = [
    {
      box: inset(screen(TABLET_SCREEN, 1214, 758), style.tablet.inset),
      weight: style.tablet.weight,
    },
    { box: inset(screen(PHONE_SCREEN, 356, 632), style.phone.inset), weight: style.phone.weight },
    // the wordmark, and the room the style asks for around its letters: to the left, above and
    // below. Not to the right, where the logo's sheep begins and the next box takes over
    {
      box: { x: logo.x - pad, y: logo.y - pad, w: logo.w * WORDMARK + pad, h: logo.h + 2 * pad },
      weight: 20,
    },
    // the logo's sheep: a card may come close
    { box: { ...logo, x: logo.x + logo.w * WORDMARK, w: logo.w * (1 - WORDMARK) }, weight: 8 },
    { box: devicesBox, weight: style.frames },
  ]
  const apart = 0.2 * WIDTH
  const cards = CARD_FILES.map((file, index) => ({
    file,
    width: style.widths[index],
    order: random(),
  }))
    .sort((a, b) => a.order - b.order)
    .map(({ file, width: [low, high] }) => {
      const path = join(ASSETS, file)
      const size = pngSize(path)
      const w = (low + (high - low) * random()) * WIDTH
      const h = (w * size.h) / size.w
      const turn = (random() * 2 - 1) * SLANT
      const rad = (Math.abs(turn) * Math.PI) / 180
      // the box around the turned card
      const bw = w * Math.cos(rad) + h * Math.sin(rad)
      const bh = w * Math.sin(rad) + h * Math.cos(rad)
      return { path, w, h, turn, bw, bh }
    })
    .sort((a, b) => b.w * b.h - a.w * a.h)
  const placed = []
  for (const card of cards) {
    const area = card.w * card.h
    // the middle of the card may be anywhere that keeps its turned box, and its shadow, off the margin
    const left = MARGIN + REACH.side + card.bw / 2
    const right = WIDTH - MARGIN - REACH.side - card.bw / 2
    const top = MARGIN + REACH.top + card.bh / 2
    const bottom = HEIGHT - MARGIN - REACH.bottom - card.bh / 2
    let best
    for (let i = 0; i < 6000; i++) {
      const cx = left + random() * (right - left)
      const cy = top + random() * (bottom - top)
      const box = { x: cx - card.w / 2, y: cy - card.h / 2, w: card.w, h: card.h }
      const near = placed.reduce(
        (sum, other) =>
          sum +
          Math.exp(-Math.hypot(cx - (other.x + other.w / 2), cy - (other.y + other.h / 2)) / apart),
        0
      )
      const cost =
        avoid.reduce((sum, { box: other, weight }) => sum + weight * overlap(box, other), 0) /
          area +
        (2 * placed.reduce((sum, other) => sum + overlap(box, other), 0)) / area +
        0.5 * near
      if (!best || cost < best.cost) best = { ...box, cost }
    }
    placed.push({ ...card, x: best.x, y: best.y })
  }
  return placed
}

const html = (background) => {
  const { logo, devices: d } = boxes
  const cards = throwCards(boxes)
    .map(
      ({ path, x, y, w, h, turn }) =>
        `<img src="${pathToFileURL(path).href}" style="position:absolute;left:${x}px;top:${y}px;
          width:${w}px;height:${h}px;transform:rotate(${turn}deg);
          filter:drop-shadow(0 ${SHADOW.y}px ${SHADOW.blur}px rgba(0, 0, 0, 0.4))">`
    )
    .join("\n")
  return `<!DOCTYPE html><html><body style="margin:0;width:${WIDTH}px;height:${HEIGHT}px;
    position:relative;overflow:hidden;background:transparent">
    ${
      background
        ? `<img src="${src("background-canvas.jpg")}"
            style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`
        : ""
    }
    <div style="${at(logo)}">${cut(LOCKUP, logo.w)}</div>
    <div style="${at(d)}">${devices(PAIR, d.w)}</div>
    ${cards}
  </body></html>`
}

// how far the drawing stays from each edge of a transparent picture
const clearance = async (png) => {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let left = info.width
  let top = info.height
  let right = -1
  let bottom = -1
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      // 1/255 is the last, unseen step of a shadow's fade: anything above it counts
      if (data[(y * info.width + x) * 4 + 3] > 1) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
  return { left, top, right: info.width - 1 - right, bottom: info.height - 1 - bottom }
}
const encode = (buffer, type, small) => {
  let image = sharp(buffer)
  if (small) image = image.resize({ width: WIDTH / 2 })
  return (
    type === "jpg"
      ? image.jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
      : image.png({ compressionLevel: 9 })
  ).toBuffer()
}

const browser = await chromium.launch()
const file = join(tmpdir(), `wide-scatter-${process.pid}.html`)
try {
  const tab = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage()
  await tab.setViewportSize({ width: WIDTH, height: HEIGHT })
  const shoot = async (background) => {
    writeFileSync(file, html(background))
    await tab.goto(pathToFileURL(file).href)
    await tab.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
    return tab.screenshot({ type: "png", omitBackground: !background })
  }
  const name = `wide-${LAYOUT}-${STYLE}-${SEED}`
  const bare = await shoot(false)
  // both sizes of the transparent picture, measured before anything is written
  const sizes = [
    { small: false, size: `${WIDTH}x${HEIGHT}`, margin: MARGIN },
    { small: true, size: `${WIDTH / 2}x${HEIGHT / 2}`, margin: MARGIN / 2 },
  ]
  for (const one of sizes) {
    one.png = await encode(bare, "png", one.small)
    const free = await clearance(one.png)
    console.log(`${name} ${one.size}, clear of the edges (px): ${JSON.stringify(free)}`)
    if (Math.min(...Object.values(free)) < one.margin)
      throw new Error(`${name}: something is closer than ${one.margin}px to an edge at ${one.size}`)
  }
  const painted = await shoot(true)
  mkdirSync(OUT, { recursive: true })
  for (const { small, size, png } of sizes) {
    const written = [
      [join(OUT, `${name}-transparent-${size}.png`), png],
      [join(OUT, `${name}-${size}.jpg`), await encode(painted, "jpg", small)],
    ]
    for (const [path, buffer] of written) {
      writeFileSync(path, buffer)
      console.log(`${path} ${Math.round(buffer.length / 1024)} KB`)
    }
  }
} finally {
  await browser.close()
  try {
    unlinkSync(file)
  } catch {
    // never written: the browser did not start
  }
}
