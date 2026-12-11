import { readFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { cardsOf, findCard, SITE_CARDS, type CardPage } from "./cards"

const PAGES: CardPage[] = ["faq", "privacy-policy", "terms-of-service", "settings"]
const source = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8")
const ids = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((match) => match[1]!)
const LINKED_CARD = /<LinkedCard\s+id="([^"]+)"/g

describe("the card registry", () => {
  it("slugs are unique per page, and every card says what it answers", () => {
    for (const page of PAGES) {
      const cards = cardsOf(page)
      expect(cards.length).toBeGreaterThan(0)
      expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length)
      for (const card of cards) {
        expect(card.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
        expect(card.title.length).toBeGreaterThan(0)
        expect(card.about.length).toBeGreaterThan(0)
        expect(card.about.length).toBeLessThanOrEqual(200)
      }
    }
    expect(SITE_CARDS.length).toBe(PAGES.reduce((sum, page) => sum + cardsOf(page).length, 0))
  })

  it("the FAQ, the Privacy Policy and the Terms name the registry's cards, in its order", () => {
    for (const [page, file] of [
      ["faq", "src/pages/faq/index.tsx"],
      ["privacy-policy", "src/pages/privacy-policy/index.tsx"],
      ["terms-of-service", "src/pages/terms-of-service/index.tsx"],
    ] as const) {
      expect(ids(source(file), LINKED_CARD)).toEqual(cardsOf(page).map((card) => card.id))
    }
  })

  it("every card of those pages is a linked one", () => {
    for (const file of [
      "src/pages/faq/index.tsx",
      "src/pages/privacy-policy/index.tsx",
      "src/pages/terms-of-service/index.tsx",
    ]) {
      expect(source(file)).not.toMatch(/<Card[\s>]/)
    }
  })

  it("Settings names the registry's cards: its forms, and the one card without a form", () => {
    const text = source("src/users/components/UpdateUserForm.tsx")
    const forms = ids(text, /<Form(?:<S>)?\s+id="([^"]+)"/g)
    expect([...forms, ...ids(text, LINKED_CARD)]).toEqual(
      cardsOf("settings").map((card) => card.id)
    )
  })

  it("finds a card by page and slug, and nothing across pages", () => {
    expect(findCard("faq", "export")?.title).toBe("Can i export my dream journal?")
    expect(findCard("privacy-policy", "export")).toBeUndefined()
    expect(findCard("settings", "contact")).toBeUndefined()
  })
})
