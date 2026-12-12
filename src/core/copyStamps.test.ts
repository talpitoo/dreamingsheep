import { createHash } from "crypto"
import { existsSync, readFileSync, writeFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { CONSENT_VERSION, SETTINGS_LABEL } from "src/electricSheep/copy"
import { linkedCardTexts } from "src/electricSheep/siteText"
import { findCard, type CardPage } from "./cards"

// The site's words are tied together (design: docs/superpowers/specs/2026-12-12-copy-propagation-design.md).
// A card has a one-line `about` written by hand; the Privacy Policy and the Terms carry a
// "Last updated" date; the consent label carries CONSENT_VERSION. Each of those texts has a
// fingerprint in copyStamps.json, and a text that changed fails here until somebody has read
// what depends on it and recorded the new fingerprint: `npm run copy:stamp` (the copy-change
// skill, .claude/skills/copy-change, has the whole map).

const STAMPS_FILE = path.join(process.cwd(), "src/core/copyStamps.json")
const STAMPING = process.env.COPY_STAMP === "1"

type Stamps = {
  cards: Record<string, string>
  pages: Record<string, { text: string; updated: string }>
  consent: { label: string; version: number }
}

const fingerprint = (text: string) =>
  createHash("sha256").update(text.replace(/\s+/g, " ").trim()).digest("hex").slice(0, 12)
const source = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8")

const PAGES = {
  faq: "src/pages/faq/index.tsx",
  "privacy-policy": "src/pages/privacy-policy/index.tsx",
  "terms-of-service": "src/pages/terms-of-service/index.tsx",
} as const
const DATED: (keyof typeof PAGES)[] = ["privacy-policy", "terms-of-service"]
// the date in the page's header, outside its cards: "<strong>Last updated:</strong> 12 December 2026"
const LAST_UPDATED = /Last updated:(?:<\/strong>)?\s*(\d{1,2} [A-Z][a-z]+ \d{4})/

function current(): Stamps {
  const cards: Record<string, string> = {}
  for (const [page, file] of Object.entries(PAGES)) {
    for (const [id, text] of linkedCardTexts(source(file)))
      cards[`${page}/${id}`] = fingerprint(text)
  }
  const pages: Stamps["pages"] = {}
  for (const page of DATED) {
    // the page's words are its cards' (all of them, in order: a page is read card by card)
    const file = source(PAGES[page])
    const text = [...linkedCardTexts(file).values()].join("\n")
    const updated = LAST_UPDATED.exec(file)?.[1] ?? "(no date found)"
    pages[page] = { text: fingerprint(text), updated }
  }
  const label = SETTINGS_LABEL.before + SETTINGS_LABEL.never + SETTINGS_LABEL.after
  return { cards, pages, consent: { label: fingerprint(label), version: CONSENT_VERSION } }
}

const now = current()
if (STAMPING) writeFileSync(STAMPS_FILE, JSON.stringify(now, null, 2) + "\n")
const stamped: Stamps = existsSync(STAMPS_FILE)
  ? JSON.parse(readFileSync(STAMPS_FILE, "utf8"))
  : { cards: {}, pages: {}, consent: { label: "", version: 0 } }

const AFTER = "Then run `npm run copy:stamp`."
const aboutOf = (key: string) => {
  const [page, id] = key.split("/")
  return findCard(page as CardPage, id ?? "")?.about ?? "(not in the registry)"
}

describe("copy that others depend on has been read since it changed", () => {
  it.each(Object.keys(now.cards))("the card %s", (key) => {
    expect(
      now.cards[key],
      `${key} changed. Read its \`about\` in src/core/cards.ts, the electric sheep's one line ` +
        `about it ("${aboutOf(key)}"), and the other texts that promise the same (the ` +
        `copy-change skill lists them). ${AFTER}`
    ).toBe(stamped.cards[key])
  })

  it.each(DATED)("the whole of %s, and its date", (page) => {
    expect(
      now.pages[page]?.text,
      `The text of ${page} changed and it still says "Last updated: ${now.pages[page]?.updated}". ` +
        `Move the date to the day of the change (a typo fix may keep it). ${AFTER}`
    ).toBe(stamped.pages[page]?.text)
    expect(now.pages[page]?.updated, `The date of ${page} changed. ${AFTER}`).toBe(
      stamped.pages[page]?.updated
    )
  })

  it("the consent label, and what it agrees to", () => {
    expect(
      now.consent.label,
      `SETTINGS_LABEL (src/electricSheep/copy.ts) changed. If it now agrees to more than ` +
        `before (what the box covers grew), raise CONSENT_VERSION (now ${CONSENT_VERSION}): ` +
        `ticks given under the old label are no longer taken, and the release unticks the box ` +
        `(root CLAUDE.md). A wording that agrees to no more keeps it. ${AFTER}`
    ).toBe(stamped.consent.label)
    expect(now.consent.version, `CONSENT_VERSION changed. ${AFTER}`).toBe(stamped.consent.version)
  })

  it("every stamp still names a card that exists", () => {
    expect(Object.keys(stamped.cards).filter((key) => !(key in now.cards))).toEqual([])
  })
})
