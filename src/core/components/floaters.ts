// The pictures that float over the landing page's carousel (SwiperFloaters), and every knob of
// theirs: this file is the whole list. A line is one picture: comment it out and it is gone, copy
// it and there is one more. Two lists: FLOATERS over the devices from 900px up, PHONE_FLOATERS
// over the phone's carousel below 600px (the sheep only, along its top and bottom: maintainer,
// 2026-12-22). Between 600 and 899px there is none.
//
// They come in groups, one for each slide of their carousel (a pair of screenshots in the
// devices), in its order. A group is at rest around its slide; prev / next (or a swipe) send it
// off to one side while the next group comes in from the other, each picture at its own speed.
// With another number of groups than slides they still go round, only out of step with them.
//
//   picture  one of the imports below (a new file: import it there first)
//   x, y     where its middle is at rest. x: from the window's left edge (0) to its right edge
//            (100), so a wider window spreads the pictures and the devices stay as they are.
//            y: from the top of the carousel (0: the devices, the phone's slide) to its bottom
//            (100). Past those is fine: part of it is then out of the window, or fades out over
//            the 40px of the band past the carousel's top and bottom
//   zoom     its size, how close it is: 1 is WIDTH px wide next to the large devices (from
//            1200px up; two thirds of it next to the smaller ones), PHONE_WIDTH next to a phone
//            carousel 480px wide (smaller on a narrower phone)
//   blur     in px (next to the large devices or the widest phone carousel); 0 is sharp, and only
//            a sharp one has a shadow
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
// and next to the phone's carousel at its widest (480 x 672)
export const PHONE_WIDTH = 120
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

// The phone's carousel (below 600px): the pages' sheep only, five a slide, each with its middle
// on the carousel's top or bottom edge (y about 0 or 100), so it hangs half into the band's fade
// and only a little over the slide: a close one at a corner (large, blurred, fast), one sharp on
// the top edge and one on the bottom, two far ones (small, slow), no two crowded on one edge.
// The same rules as above: no sheep in two groups next to each other, and none of a slide's own
// page.
export const PHONE_FLOATERS: Floater[][] = [
  // 0: the devices
  [
    { picture: sheepForgotPassword, x: 96, y: 99, zoom: 1.75, blur: 7, speed: 2.6, turn: 10 },
    { picture: sheepSearch, x: 78, y: -1, zoom: 0.85, blur: 0, speed: 1.8, turn: -6 },
    { picture: sheepSettings, x: 54, y: 99, zoom: 0.75, blur: 0, speed: 1.8, turn: -8 },
    { picture: sheepMail, x: 44, y: 0, zoom: 0.6, blur: 0, speed: 1, turn: -13 },
    { picture: sheepStats, x: 12, y: 99, zoom: 0.6, blur: 0, speed: 1.1, turn: -4 },
  ],
  // 1: the dreams calendar
  [
    { picture: sheepPrivacy, x: 97, y: -1, zoom: 1.8, blur: 7, speed: 2.4, turn: 3 },
    { picture: sheepPrecognition, x: 42, y: 2, zoom: 0.85, blur: 0, speed: 1.6, turn: 10 },
    { picture: sheepFalseAwakening, x: 80, y: 102, zoom: 0.8, blur: 0, speed: 1.9, turn: -14 },
    { picture: sheepFaq, x: 19, y: 0, zoom: 0.55, blur: 0, speed: 1, turn: -13 },
    { picture: sheepSignup, x: 50, y: 98, zoom: 0.6, blur: 0, speed: 1, turn: 8 },
  ],
  // 2: a dream being written
  [
    { picture: sheepObe, x: 7, y: 103, zoom: 1.75, blur: 8, speed: 2.7, turn: 1 },
    { picture: sheepDelete, x: 46, y: 1, zoom: 0.8, blur: 0, speed: 1.4, turn: -5 },
    { picture: sheepSymbols, x: 87, y: 100, zoom: 0.75, blur: 0, speed: 1.5, turn: 13 },
    { picture: sheepElectricJetpack, x: 88, y: 2, zoom: 0.45, blur: 0, speed: 1.2, turn: 14 },
    { picture: sheepRecall, x: 44, y: 99, zoom: 0.5, blur: 0, speed: 1, turn: -3 },
  ],
  // 3: the symbols list
  [
    { picture: sheepNewPassword, x: 2, y: 103, zoom: 1.55, blur: 7, speed: 2.8, turn: -7 },
    { picture: sheepSearch, x: 12, y: 0, zoom: 0.8, blur: 0, speed: 1.5, turn: 14 },
    { picture: sheepPrivacy, x: 49, y: 102, zoom: 0.75, blur: 0, speed: 1.7, turn: 4 },
    { picture: sheepFalseAwakening, x: 44, y: 0, zoom: 0.5, blur: 0, speed: 1.1, turn: 14 },
    { picture: sheepSettings, x: 90, y: 101, zoom: 0.5, blur: 0, speed: 1, turn: -11 },
  ],
  // 4: Stats: symbols
  [
    { picture: sheepSignup, x: 5, y: -4, zoom: 1.8, blur: 7, speed: 2.5, turn: 9 },
    { picture: sheepFaq, x: 89, y: -2, zoom: 0.8, blur: 0, speed: 1.8, turn: -14 },
    { picture: sheepPrecognition, x: 15, y: 99, zoom: 0.8, blur: 0, speed: 1.7, turn: 9 },
    { picture: sheepMail, x: 52, y: 1, zoom: 0.5, blur: 0, speed: 1.1, turn: -10 },
    { picture: sheepDelete, x: 48, y: 99, zoom: 0.45, blur: 0, speed: 1.1, turn: -1 },
  ],
  // 5: Stats: the dreams calendar
  [
    { picture: sheepObe, x: 4, y: -2, zoom: 1.65, blur: 7, speed: 2.7, turn: -3 },
    { picture: sheepForgotPassword, x: 53, y: -2, zoom: 0.8, blur: 0, speed: 1.9, turn: -12 },
    { picture: sheepRecall, x: 13, y: 99, zoom: 0.8, blur: 0, speed: 1.9, turn: -3 },
    { picture: sheepElectricJetpack, x: 87, y: 1, zoom: 0.55, blur: 0, speed: 1.1, turn: -9 },
    { picture: sheepNewPassword, x: 56, y: 102, zoom: 0.55, blur: 0, speed: 1, turn: 6 },
  ],
  // 6: Stats: dream types
  [
    { picture: sheepSymbols, x: 5, y: 2, zoom: 1.7, blur: 6, speed: 2.4, turn: 11 },
    { picture: sheepPrivacy, x: 42, y: -1, zoom: 1, blur: 0, speed: 1.4, turn: 7 },
    { picture: sheepMail, x: 51, y: 100, zoom: 0.85, blur: 0, speed: 1.7, turn: 10 },
    { picture: sheepFalseAwakening, x: 83, y: -2, zoom: 0.5, blur: 0, speed: 1.2, turn: 0 },
    { picture: sheepSignup, x: 22, y: 100, zoom: 0.55, blur: 0, speed: 1, turn: -13 },
  ],
  // 7: Stats: sleep
  [
    { picture: sheepObe, x: 96, y: 101, zoom: 1.5, blur: 7, speed: 2.9, turn: -9 },
    { picture: sheepSettings, x: 56, y: -1, zoom: 0.75, blur: 0, speed: 1.8, turn: -5 },
    { picture: sheepRecall, x: 53, y: 98, zoom: 0.9, blur: 0, speed: 1.8, turn: 13 },
    { picture: sheepForgotPassword, x: 79, y: 1, zoom: 0.55, blur: 0, speed: 1.2, turn: -9 },
    { picture: sheepNewPassword, x: 13, y: 100, zoom: 0.55, blur: 0, speed: 1.1, turn: -11 },
  ],
  // 8: Search
  [
    { picture: sheepStats, x: 4, y: -2, zoom: 1.8, blur: 6, speed: 2.4, turn: -6 },
    { picture: sheepFaq, x: 80, y: 0, zoom: 0.95, blur: 0, speed: 1.5, turn: 6 },
    { picture: sheepPrecognition, x: 88, y: 101, zoom: 0.85, blur: 0, speed: 1.8, turn: 0 },
    { picture: sheepDelete, x: 44, y: -2, zoom: 0.5, blur: 0, speed: 1.2, turn: -3 },
    { picture: sheepSymbols, x: 43, y: 101, zoom: 0.45, blur: 0, speed: 1.1, turn: 1 },
  ],
  // 9: Settings: built-in symbols
  [
    { picture: sheepElectricJetpack, x: 6, y: -2, zoom: 1.75, blur: 6, speed: 2.5, turn: -6 },
    { picture: sheepObe, x: 52, y: 1, zoom: 0.8, blur: 0, speed: 1.6, turn: 2 },
    { picture: sheepFalseAwakening, x: 51, y: 98, zoom: 0.75, blur: 0, speed: 1.8, turn: 12 },
    { picture: sheepPrivacy, x: 85, y: 2, zoom: 0.5, blur: 0, speed: 1, turn: 4 },
    { picture: sheepNewPassword, x: 18, y: 99, zoom: 0.45, blur: 0, speed: 1.2, turn: 5 },
  ],
]
