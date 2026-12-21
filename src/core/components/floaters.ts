// The pictures that float over the landing page's devices from 900px up (SwiperFloaters), and
// every knob of theirs: this file is the whole list. A line is one picture: comment it out and
// it is gone, copy it and there is one more.
//
// They come in groups, one for each pair of screenshots in the devices, in the carousel's order.
// A group is at rest around its pair; prev / next send it off to one side while the next group
// comes in from the other, each picture at its own speed. With another number of groups than
// pairs they still go round, only out of step with the devices.
//
//   picture  one of the imports below (a new file: import it there first)
//   x, y     where its middle is at rest. x: from the window's left edge (0) to its right edge
//            (100), so a wider window spreads the pictures and the devices stay as they are.
//            y: from the top of the devices (0) to their bottom (100). Past those is fine: part
//            of it is then out of the window, or fades out over the band's top or bottom
//   zoom     its size, how close it is: 1 is WIDTH px wide next to the large devices (from
//            1200px up; two thirds of it next to the smaller ones)
//   blur     in px (next to the large devices); 0 is sharp, and only a sharp one has a shadow
//   speed    how far one click takes it, in window widths: at 1 it has just left when the next
//            group is at rest, at 3 it is out after a third of the way. Below 1 it is still on
//            screen a click later, among the next group (never slower than 2 / the number of
//            groups: it would jump as the groups go round)
//   turn     degrees, clockwise
// zoom, blur, speed and turn may be left out: DEFAULTS.
import type { StaticImageData } from "next/image"
// the landing page's scenes without the electric sheep and its bubble (scripts/ad-images.mjs,
// `card-`); the dream form's slide has none, and the symbols list's floats whole, sheep and all
import cardDream from "public/assets/landing/card-dream.png"
import cardDreamsCalendar from "public/assets/landing/card-dreams-calendar.png"
import cardSearchResults from "public/assets/landing/card-search-results.png"
import cardSettingsSymbols from "public/assets/landing/card-settings-symbols.png"
import cardStatsCalendar from "public/assets/landing/card-stats-calendar.png"
import cardStatsCustom from "public/assets/landing/card-stats-custom.png"
import cardStatsSleep from "public/assets/landing/card-stats-sleep.png"
import cardStatsSleepSmooth from "public/assets/landing/card-stats-sleep-smooth.png"
import cardStatsType from "public/assets/landing/card-stats-type.png"
import cardDreamsEdit from "public/assets/landing/slide-dreams-edit.png"
import cardSymbolsList from "public/assets/landing/slide-symbols-list.png"
// the pages' sheep, 480px wide copies of their 1300px files (scripts/ad-images.mjs, `small-sheep-`,
// which makes one for every sheep imported here: a new one is imported first, then made)
import sheepDelete from "public/assets/landing/small-sheep-delete.png"
import sheepElectricJetpack from "public/assets/landing/small-sheep-electric-jetpack.png"
import sheepFalseAwakening from "public/assets/landing/small-sheep-false-awakening.png"
import sheepFaq from "public/assets/landing/small-sheep-faq.png"
import sheepForgotPassword from "public/assets/landing/small-sheep-forgot-password.png"
import sheepMail from "public/assets/landing/small-sheep-mail.png"
import sheepNewPassword from "public/assets/landing/small-sheep-new-password.png"
import sheepObe from "public/assets/landing/small-sheep-obe.png"
import sheepPrecognition from "public/assets/landing/small-sheep-precognition.png"
import sheepPrivacy from "public/assets/landing/small-sheep-privacy.png"
import sheepRecall from "public/assets/landing/small-sheep-recall.png"
import sheepSearch from "public/assets/landing/small-sheep-search.png"
import sheepSettings from "public/assets/landing/small-sheep-settings.png"
import sheepSignup from "public/assets/landing/small-sheep-signup.png"
import sheepStats from "public/assets/landing/small-sheep-stats.png"
import sheepSymbols from "public/assets/landing/small-sheep-symbols.png"

export type Floater = {
  picture: StaticImageData
  x: number
  y: number
  zoom?: number
  blur?: number
  speed?: number
  turn?: number
}

// what a line leaves out
export const DEFAULTS = { zoom: 1, blur: 0, speed: 1.5, turn: 0 }
// a picture's width at zoom 1, in px, next to the large devices
export const WIDTH = 240
// how eagerly the pictures follow a click: higher is quicker (about 4.7 / PULL seconds until
// they are at rest), lower is a longer glide
export const PULL = 5
// how far a picture at zoom 1 bobs up and down while it rests, in px (larger ones bob further);
// 0: they stand still
export const BOB = 5

// In each group the two close ones come first (large, blurred, fast: they lie over the window's
// edges and the corners), then the ones in between, sharp, and the far ones last (small, slow).
// No picture is in two groups next to each other: both are on screen while one makes way.
// A group's pictures have nothing to do with its pair of screenshots (maintainer, 2026-12-21):
// the comments only say which pair a group floats around.
export const FLOATERS: Floater[][] = [
  // 0: dreams: the day
  [
    { picture: sheepMail, x: 93, y: 72, zoom: 1.8, blur: 7, speed: 2.9, turn: -7 },
    { picture: cardSearchResults, x: 3, y: 18, zoom: 1.55, blur: 3, speed: 2.9, turn: 5 },
    { picture: cardSymbolsList, x: 91, y: 29, zoom: 0.95, blur: 0, speed: 1.6, turn: -1 },
    { picture: sheepSettings, x: 43, y: 85, zoom: 0.85, blur: 0, speed: 1.8, turn: 4 },
    { picture: sheepSearch, x: 38, y: 11, zoom: 0.8, blur: 0, speed: 1.6, turn: -15 },
    { picture: sheepForgotPassword, x: 5, y: 89, zoom: 0.45, blur: 0, speed: 1.1, turn: 5 },
    { picture: sheepNewPassword, x: 76, y: 87, zoom: 0.4, blur: 0, speed: 1.2, turn: 10 },
    { picture: cardStatsType, x: 88, y: 7, zoom: 0.5, blur: 0, speed: 1.2, turn: -4 },
  ],
  // 1: dreams: a dream being written
  [
    { picture: sheepPrecognition, x: 4, y: 20, zoom: 1.8, blur: 7, speed: 2.4, turn: -4 },
    { picture: cardStatsCustom, x: 95, y: 61, zoom: 1.55, blur: 3, speed: 2.5, turn: 3 },
    { picture: cardSettingsSymbols, x: 90, y: 42, zoom: 1.05, blur: 0, speed: 1.7, turn: -2 },
    { picture: sheepStats, x: 45, y: 87, zoom: 0.75, blur: 0, speed: 1.7, turn: 4 },
    { picture: sheepDelete, x: 52, y: 10, zoom: 0.65, blur: 0, speed: 1.5, turn: 5 },
    { picture: cardStatsSleepSmooth, x: 12, y: 93, zoom: 0.6, blur: 0, speed: 1, turn: -5 },
    { picture: sheepObe, x: 91, y: 6, zoom: 0.35, blur: 0, speed: 1, turn: 3 },
    { picture: sheepSymbols, x: 4, y: 58, zoom: 0.35, blur: 0, speed: 1.1, turn: -14 },
  ],
  // 2: symbols
  [
    { picture: sheepFaq, x: 94, y: 60, zoom: 1.95, blur: 7, speed: 2.9, turn: 7 },
    { picture: cardStatsSleep, x: 11, y: 16, zoom: 1.35, blur: 3, speed: 2.6, turn: 2 },
    { picture: cardDreamsCalendar, x: 89, y: 27, zoom: 1, blur: 0, speed: 1.6, turn: -4 },
    { picture: sheepFalseAwakening, x: 31, y: 87, zoom: 0.85, blur: 0, speed: 1.5, turn: -1 },
    { picture: sheepElectricJetpack, x: 60, y: 91, zoom: 0.6, blur: 0, speed: 1.7, turn: -9 },
    { picture: cardStatsType, x: 50, y: 6, zoom: 0.6, blur: 0, speed: 1.2, turn: 3 },
    { picture: sheepSearch, x: 95, y: 92, zoom: 0.4, blur: 0, speed: 1.1, turn: 0 },
    { picture: sheepForgotPassword, x: 5, y: 84, zoom: 0.35, blur: 0, speed: 1, turn: -13 },
  ],
  // 3: stats
  [
    { picture: sheepSettings, x: 97, y: 53, zoom: 1.8, blur: 8, speed: 2.7, turn: 10 },
    { picture: cardSearchResults, x: 3, y: 17, zoom: 1.4, blur: 3, speed: 2.7, turn: -3 },
    { picture: cardSettingsSymbols, x: 55, y: 11, zoom: 1.05, blur: 0, speed: 1.8, turn: 7 },
    { picture: sheepSignup, x: 41, y: 90, zoom: 0.75, blur: 0, speed: 1.4, turn: 14 },
    { picture: sheepDelete, x: 84, y: 87, zoom: 0.7, blur: 0, speed: 1.5, turn: -5 },
    { picture: sheepRecall, x: 16, y: 93, zoom: 0.45, blur: 0, speed: 1.2, turn: 16 },
    { picture: cardDream, x: 90, y: 17, zoom: 0.5, blur: 0, speed: 1.2, turn: 7 },
    { picture: sheepMail, x: 6, y: 82, zoom: 0.35, blur: 0, speed: 1.2, turn: -1 },
  ],
  // 4: search
  [
    { picture: sheepPrecognition, x: 3, y: 17, zoom: 1.8, blur: 9, speed: 2.8, turn: -5 },
    { picture: cardSymbolsList, x: 93, y: 45, zoom: 1.3, blur: 3, speed: 2.9, turn: 5 },
    { picture: cardStatsCalendar, x: 39, y: 90, zoom: 0.9, blur: 0, speed: 1.5, turn: -8 },
    { picture: sheepSymbols, x: 73, y: 10, zoom: 0.75, blur: 0, speed: 1.6, turn: 3 },
    { picture: sheepForgotPassword, x: 84, y: 91, zoom: 0.7, blur: 0, speed: 1.5, turn: 9 },
    { picture: cardDreamsCalendar, x: 15, y: 90, zoom: 0.5, blur: 0, speed: 1, turn: 7 },
    { picture: sheepObe, x: 30, y: 10, zoom: 0.35, blur: 0, speed: 1, turn: 12 },
    { picture: sheepPrivacy, x: 3, y: 95, zoom: 0.3, blur: 0, speed: 1, turn: -17 },
  ],
  // 5: settings
  [
    { picture: sheepMail, x: 98, y: 46, zoom: 2, blur: 7, speed: 2.5, turn: 11 },
    { picture: cardStatsSleep, x: 11, y: 14, zoom: 1.45, blur: 4, speed: 2.5, turn: 5 },
    { picture: cardDream, x: 57, y: 88, zoom: 1, blur: 0, speed: 1.5, turn: -3 },
    { picture: sheepSearch, x: 39, y: 84, zoom: 0.85, blur: 0, speed: 1.7, turn: -4 },
    { picture: sheepFaq, x: 83, y: 10, zoom: 0.7, blur: 0, speed: 1.5, turn: 3 },
    { picture: cardStatsSleepSmooth, x: 94, y: 89, zoom: 0.45, blur: 0, speed: 1.1, turn: -4 },
    { picture: sheepStats, x: 4, y: 35, zoom: 0.35, blur: 0, speed: 1.2, turn: 15 },
    { picture: sheepNewPassword, x: 6, y: 88, zoom: 0.3, blur: 0, speed: 1.1, turn: 6 },
  ],
  // 6: the electric sheep
  [
    { picture: sheepSignup, x: 95, y: 72, zoom: 2, blur: 8, speed: 2.8, turn: -9 },
    { picture: cardStatsCalendar, x: 9, y: 20, zoom: 1.6, blur: 4, speed: 3, turn: -6 },
    { picture: cardStatsCustom, x: 67, y: 87, zoom: 0.95, blur: 0, speed: 1.7, turn: -3 },
    { picture: sheepSymbols, x: 92, y: 12, zoom: 0.75, blur: 0, speed: 1.7, turn: 16 },
    { picture: sheepRecall, x: 49, y: 10, zoom: 0.7, blur: 0, speed: 1.7, turn: -12 },
    { picture: cardDreamsEdit, x: 48, y: 88, zoom: 0.5, blur: 0, speed: 1.1, turn: -1 },
    { picture: sheepPrivacy, x: 5, y: 94, zoom: 0.35, blur: 0, speed: 1, turn: 10 },
    { picture: sheepDelete, x: 81, y: 8, zoom: 0.35, blur: 0, speed: 1, turn: -2 },
  ],
]
