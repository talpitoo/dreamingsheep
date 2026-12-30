import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { findCard } from "src/core/cards"
import {
  FAVORITE_ICONS,
  MOOD_ICONS,
  RECALL_ICONS,
  TIME_ICONS,
  TYPE_ICONS,
} from "src/core/helpers/icons"
import {
  BUILT_IN_GLYPHS,
  TIP_GLYPHS,
  carriedTo,
  nextTip,
  tipLinks,
  tipPool,
  tipText,
  type Tip,
  type TipPart,
} from "./tips"

const all = { optedIn: true, advancedCharting: true, trackSleepingTime: true }
const none = { optedIn: false, advancedCharting: false, trackSleepingTime: false }
const says = (pool: Tip[], words: string) => pool.filter((tip) => tipText(tip).includes(words))
const isButton = (part: TipPart) => typeof part !== "string" && "icon" in part
const glyphsOf = (tip: Tip) =>
  tip.flatMap((part) => (typeof part !== "string" && "glyph" in part ? [part.glyph] : []))
const everyTip = () => [...tipPool(all), ...tipPool(none)]

describe("the tips pool", () => {
  it("every tip is a sentence of its own, and no two are the same", () => {
    for (const context of [all, none]) {
      const texts = tipPool(context).map(tipText)
      expect(texts.length).toBeGreaterThan(10)
      expect(new Set(texts).size).toBe(texts.length)
      for (const text of texts) {
        expect(text.trim()).toBe(text)
        expect(text).toMatch(/[.?!)]$/)
        expect(text).not.toContain("  ")
      }
    }
  })

  it("the home screen has at least three tips, each with a link to a card of the blog index", () => {
    const home = says(tipPool(all), "home screen")
    expect(home.length).toBeGreaterThanOrEqual(3)
    for (const tip of home) {
      const links = tipLinks(tip)
      expect(links).toHaveLength(1)
      expect(links[0]!.pathname).toBe("/blog")
      expect(String(links[0]!.query?.id)).toMatch(/^use-case-/)
    }
  })

  // voice typing is the phone keyboard's, not ours (maintainer, 2026-12-30: "technically, it's
  // not a feature of the app but your phone's"): the tips say whose microphone it is, and lead
  // to the post's card for the rest
  it("dictating a dream has two tips, each about the keyboard's microphone, with a link to its post's card", () => {
    for (const context of [all, none]) {
      const dictating = says(tipPool(context), "microphone")
      expect(dictating).toHaveLength(2)
      for (const tip of dictating) {
        expect(tipText(tip)).toContain("keyboard")
        const links = tipLinks(tip)
        expect(links).toHaveLength(1)
        expect(links[0]!.pathname).toBe("/blog")
        expect(links[0]!.query?.id).toBe("use-case-six-tell-it-to-the-mic")
      }
    }
  })

  it("a tip's link to the blog names a post that is there", () => {
    let posts = 0
    for (const tip of everyTip()) {
      for (const link of tipLinks(tip)) {
        if (link.pathname !== "/blog" || link.query?.id === undefined) continue
        expect(existsSync(`src/pages/blog/${link.query.id}/data.md`), tipText(tip)).toBe(true)
        posts++
      }
    }
    expect(posts).toBeGreaterThan(3)
  })

  it("no tip links to a blog article, and every link is a page of the journal", () => {
    for (const context of [all, none]) {
      for (const tip of tipPool(context)) {
        for (const link of tipLinks(tip)) {
          expect(link.pathname).not.toMatch(/^\/blog\/./)
          expect(link.pathname).toMatch(
            /^\/(dreams|symbols|search|stats|settings|faq|blog|privacy-policy|terms-of-service)$/
          )
        }
      }
    }
  })

  // On Settings the sheep says what the linked card is for, so a link names a card only where
  // the tip is about that one card
  it("a tip about one card of Settings links to that card, a tip about two links to the page", () => {
    const both = says(tipPool(all), "delete it all")
    expect(both).toHaveLength(1)
    const [page] = tipLinks(both[0]!)
    expect(page!.pathname).toBe("/settings")
    expect(page!.query?.id).toBeUndefined()
    let cards = 0
    for (const context of [all, none]) {
      for (const tip of tipPool(context)) {
        for (const link of tipLinks(tip)) {
          if (link.pathname !== "/settings" || link.query?.id === undefined) continue
          expect(findCard("settings", String(link.query.id)), tipText(tip)).toBeTruthy()
          cards++
        }
      }
    }
    expect(cards).toBeGreaterThan(3)
  })

  it("an invitation shows only while there is something to switch on", () => {
    expect(says(tipPool(all), "switch on advanced charting")).toHaveLength(0)
    expect(
      says(tipPool({ ...all, advancedCharting: false }), "switch on advanced charting")
    ).toHaveLength(1)
    expect(says(tipPool(all), "switch on bedtime tracking")).toHaveLength(0)
    expect(
      says(tipPool({ ...all, trackSleepingTime: false }), "switch on bedtime tracking")
    ).toHaveLength(1)
  })

  it("a tip about a control shows only while that control is there", () => {
    expect(says(tipPool(all), "View as list")).toHaveLength(1)
    expect(says(tipPool({ ...all, advancedCharting: false }), "View as list")).toHaveLength(0)
    expect(says(tipPool(all), "smooth checkbox")).toHaveLength(1)
    expect(says(tipPool({ ...all, trackSleepingTime: false }), "smooth checkbox")).toHaveLength(0)
    expect(says(tipPool(all), "calendar checkbox")).toHaveLength(1)
    expect(says(tipPool({ ...all, advancedCharting: false }), "calendar checkbox")).toHaveLength(0)
  })

  // maintainer, 2026-12-19: a dream has one mood, one type, one time of day, and a filter takes
  // several of each. Search has those filters for everyone, Stats only with advanced charting
  it("says the filters are multiple choice: on search for everyone, on stats too while its filters are there", () => {
    const withCharts = says(tipPool(all), "filters are multiple choice")
    const without = says(
      tipPool({ ...all, advancedCharting: false }),
      "filters are multiple choice"
    )
    expect(withCharts).toHaveLength(1)
    expect(without).toHaveLength(1)
    expect(tipText(withCharts[0]!)).toMatch(
      /^Did you know that the filters are multiple choice on the search and stats pages\? /
    )
    expect(tipText(without[0]!)).toMatch(
      /^Did you know that the filters are multiple choice on the search page\? /
    )
    expect(tipText(without[0]!)).not.toMatch(/stats/i)
    // the two times of day it names as an example, each with the icon of its own toggle
    const icon = (label: string) => TIME_ICONS.find((time) => time.label === label)!.icon
    for (const tip of [...withCharts, ...without]) {
      expect(tipText(tip)).toContain("evening and night")
      expect(glyphsOf(tip).map((name) => `lucidicon-${name}`)).toEqual([
        icon("evening"),
        icon("night"),
      ])
    }
  })

  // Round 1 of the persona run (2026-12-12): Robin tapped 19 times and never met the one
  // invitation among twenty tips. Like the home screen, it comes several ways now (maintainer,
  // 2026-12-12: "prioritize it with various permutations … but only while opted out")
  const invites = (tip: Tip) =>
    tipLinks(tip).some(
      (link) => link.pathname === "/settings" && link.query?.id === "electric-sheep"
    )

  it("without the opt-in the sheep invites, several ways, and points at no button that is not there", () => {
    const pool = tipPool(none)
    const invitations = pool.filter(invites)
    expect(invitations.length).toBeGreaterThanOrEqual(4)
    // about one tap in five
    expect(invitations.length / pool.length).toBeGreaterThan(0.18)
    // the first says what it does and links the Privacy Policy, as before
    expect(tipText(invitations[0]!)).toContain("and answers your questions.")
    expect(tipLinks(invitations[0]!).map((link) => link.pathname)).toEqual([
      "/settings",
      "/privacy-policy",
    ])
    // each says it is opt-in, and 18 comes with its reason (maintainer, 2026-12-11)
    for (const tip of invitations) {
      expect(tipText(tip)).toContain("opt-in, 18+ because of the AI provider's safeguards")
    }
    expect(new Set(invitations.map(tipText)).size).toBe(invitations.length)
    expect(pool.some((tip) => tip.some(isButton))).toBe(false)
  })

  it("opted in, none of the invitations is left", () => {
    expect(tipPool(all).filter(invites)).toHaveLength(0)
  })

  it("opted in, it points at its button and does not invite", () => {
    const pool = tipPool(all)
    const pointing = pool.filter((tip) => tip.some(isButton))
    expect(pointing.length).toBeGreaterThan(0)
    // The button brings the sheep to a card and asks nothing (maintainer, 2026-12-11): a tip
    // that promises an interpretation names both taps, in their order: the button first, then
    // the link in the bubble. "click the button to interpret this dream" would be wrong.
    const promising = pointing.filter((tip) => /interpret/.test(tipText(tip)))
    expect(
      promising.map((tip) => tipText(tip).match(/interpret this (dream|symbol)/)?.[1])
    ).toEqual(["dream", "symbol"])
    for (const tip of promising) {
      const button = tip.findIndex(isButton)
      const afterButton = tip
        .slice(button + 1)
        .filter((part): part is string => typeof part === "string")
        .join("")
      expect(afterButton, afterButton).toMatch(/\bthen interpret this (dream|symbol)\b/)
      // and up to that "then" the button promises none: it only brings the sheep
      const [untilThen] = afterButton.split(/\bthen\b/)
      expect(untilThen, untilThen).not.toMatch(/interpret/)
    }
    expect(pointing.some((tip) => /whatever you type/.test(tipText(tip)))).toBe(true)
    expect(
      pool.some((tip) => tipLinks(tip).some((link) => link.pathname === "/privacy-policy"))
    ).toBe(false)
  })

  it("the tour says nothing of AI to someone who opted in, and never that nothing is collected", () => {
    for (const tip of tipPool(all)) expect(tipText(tip)).not.toMatch(/\bAI\b/)
    for (const context of [all, none]) {
      for (const tip of tipPool(context)) {
        expect(tipText(tip)).not.toMatch(/collect(s|ing)? (nothing|no data)/i)
        expect(tipText(tip)).not.toMatch(/no tracking|not tracked|never track/i)
      }
    }
  })
})

// Whatever the sheep says is written as plain English (maintainer, 2026-12-11): a capital first
// letter, "I", a full stop. The rest of the site keeps its lowercase "i".
describe("the tips are plain English sentences", () => {
  it("every tip starts with a capital letter, and so does every sentence in it", () => {
    for (const tip of everyTip()) {
      const text = tipText(tip)
      expect(text, text).toMatch(/^[A-Z]/)
      // after a full stop, a question mark or an exclamation mark: a capital, or a bracket
      expect(text, text).not.toMatch(/[.?!] [a-z]/)
    }
  })

  it("the sheep says I, never i", () => {
    for (const tip of everyTip()) {
      const text = tipText(tip)
      expect(text, text).not.toMatch(/\bi\b/)
      expect(text, text).not.toMatch(/\bi'(m|ll|ve|d)\b/)
    }
  })

  it("a link's words read as part of the sentence they stand in, also as plain text", () => {
    for (const tip of everyTip()) {
      tip.forEach((part, index) => {
        if (typeof part === "string" || !("link" in part)) return
        const before = tip
          .slice(0, index)
          .filter((earlier): earlier is string => typeof earlier === "string")
          .join("")
        // the first words of a sentence start with a capital
        if (/[.?!] $/.test(before)) expect(part.link, tipText(tip)).toMatch(/^[A-Z]/)
      })
    }
  })
})

// The icons the journal already uses, next to the words they belong to (maintainer, 2026-12-11)
describe("the icons in the tips", () => {
  const font = readFileSync("src/styles/fonts.css", "utf8")

  it("every glyph is one of the icon font's", () => {
    for (const name of TIP_GLYPHS) expect(font, name).toContain(`.lucidicon-${name}:before`)
    for (const tip of everyTip())
      for (const name of glyphsOf(tip)) expect(TIP_GLYPHS, tipText(tip)).toContain(name)
  })

  it("a dream's facets are shown with icons of their own toggles, the favorite with its star", () => {
    const of = (icons: { icon: string }[]) => icons.map(({ icon }) => icon)
    const [filters] = says(tipPool(all), "search has filters")
    const shown = glyphsOf(filters!).map((name) => `lucidicon-${name}`)
    expect(shown).toHaveLength(5)
    expect(of(MOOD_ICONS)).toContain(shown[0])
    expect(of(TYPE_ICONS)).toContain(shown[1])
    expect(of(RECALL_ICONS)).toContain(shown[2])
    expect(of(TIME_ICONS)).toContain(shown[3])
    expect(shown[4]).toBe("lucidicon-tags") // a dream's symbols, as in its footer
    const [star] = says(tipPool(all), "you can star")
    expect(glyphsOf(star!).map((name) => `lucidicon-${name}`)).toEqual([
      FAVORITE_ICONS.find(({ value }) => value === "TRUE")!.icon,
    ])
  })

  it("a glyph stands right after its word: the text reads the same without it", () => {
    for (const tip of everyTip()) {
      tip.forEach((part, index) => {
        if (typeof part === "string" || !("glyph" in part)) return
        // never first, and what comes before it does not end in a space
        const before = tip[index - 1]
        expect(before, tipText(tip)).toBeDefined()
        if (typeof before === "string") expect(before, tipText(tip)).toMatch(/\S$/)
      })
      expect(tipText(tip)).not.toContain("  ")
    }
  })

  it("every tip about the home screen shows the device", () => {
    const home = says(tipPool(all), "home screen")
    expect(home.length).toBeGreaterThanOrEqual(3)
    for (const tip of home) expect(glyphsOf(tip), tipText(tip)).toEqual(["device"])
  })

  it("a symbol of one's own is shown with the tag, the built-in ones with a few of theirs", () => {
    for (const words of ["symbols you made yourself", "make a symbol", "your own symbols"]) {
      const [tip] = says(tipPool(all), words)
      expect(tip, words).toBeDefined()
      expect(glyphsOf(tip!), words).toContain("tag")
    }
    const [builtIn] = says(tipPool(all), "built-in symbols")
    expect(glyphsOf(builtIn!).length).toBeGreaterThanOrEqual(3)
    expect(glyphsOf(builtIn!)).toEqual(glyphsOf(BUILT_IN_GLYPHS))
    for (const name of ["dracula", "unicorn", "scream"]) expect(glyphsOf(builtIn!)).toContain(name)
    // the drawing's own mark, as on a symbol that has one
    expect(says(tipPool(all), "your own drawing 🖼️")).toHaveLength(1)
  })
})

// "for every page jump show the last tip which lead there" (maintainer, 2026-12-11)
describe("the tip that goes along with its own link", () => {
  const tip: Tip = ["Did you know? ", { link: "Stats page", href: { pathname: "/stats" } }, "."]
  it("is the first one of the page it leads to", () => {
    expect(carriedTo({ tip, to: "/stats" }, "/stats")).toBe(tip)
  })
  it("is nobody's on any other page, and there is none without a jump", () => {
    expect(carriedTo({ tip, to: "/stats" }, "/dreams")).toBeNull()
    expect(carriedTo(null, "/stats")).toBeNull()
  })
})

describe("nextTip", () => {
  const pool = ["a", "b", "c"]
  it("picks by the random number", () => {
    expect(nextTip(pool, null, 0)).toBe("a")
    expect(nextTip(pool, null, 0.5)).toBe("b")
    expect(nextTip(pool, null, 0.999)).toBe("c")
  })
  it("never the same tip twice in a row", () => {
    for (let step = 0; step < 50; step++) expect(nextTip(pool, "b", step / 50)).not.toBe("b")
  })
  it("a pool of one has no other to give", () => {
    expect(nextTip(["a"], "a", 0.5)).toBe("a")
  })
})

describe("tipText", () => {
  it("reads a tip as its words, links and the icon's name included", () => {
    expect(tipText(["plain."])).toBe("plain.")
    expect(tipText(["your home screen", { glyph: "device" }, " is enough."])).toBe(
      "your home screen is enough."
    )
    expect(tipText(["see ", { link: "Settings", href: { pathname: "/settings" } }, "."])).toBe(
      "see Settings."
    )
    expect(tipText(["click the ", { icon: "speech bubble" }, " button."])).toBe(
      "click the speech bubble button."
    )
  })
})
