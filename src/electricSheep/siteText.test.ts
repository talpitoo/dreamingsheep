import { readdirSync, readFileSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { cardsOf } from "src/core/cards"
import { jsxText, linkedCardTexts, postBody } from "./siteText"

const source = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8")
const PAGES = [
  ["faq", "src/pages/faq/index.tsx"],
  ["privacy-policy", "src/pages/privacy-policy/index.tsx"],
  ["terms-of-service", "src/pages/terms-of-service/index.tsx"],
] as const
const POSTS = readdirSync("src/pages/blog", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

// what no text of a page may still hold: a tag, an expression, an attribute, an entity (a page
// may write about an <iframe> and a {/* */} in so many words: the explainer video's post does)
const LEFTOVERS =
  /className|\bhref=|\bsrc=|&[a-z#0-9]+;|<\/?(?:[A-Z]|li\b|ul\b|strong\b|em\b|br\b)|\{"|"\}/

describe("jsxText", () => {
  it("reads text as React renders it: tags out, entities decoded, a line break with its blanks is nothing", () => {
    expect(
      jsxText(`<Typography variant="body1">
        Remember the &quot;neu(t)ral tool&quot; idea from{" "}
        <Link href={Routes.ArticlePageTheBrainstorming()}>The brainstorming</Link>? Less{" "}
        <em>“fallen out tooth”</em>&#32;and more.
      </Typography>`)
    ).toBe(
      'Remember the "neu(t)ral tool" idea from The brainstorming? Less “fallen out tooth” and more.'
    )
  })

  it("keeps a list a list and paragraphs apart, and drops icons, images, comments and expressions", () => {
    expect(
      jsxText(`<Typography>First, an icon <span className="lucidicon-eye"></span>.</Typography>
      {/* a comment */}
      <Image src={sheep} alt="a sheep" width={384} />
      <ul className="my-0">
        <li><strong>AWS S3</strong> (US) — Stores images</li>
        <li>Gmail {isOn ? "on" : "off"} — Sends emails</li>
      </ul>
      <Typography>I&apos;ve seen things<br />you wouldn&apos;t believe.</Typography>`)
    ).toBe(
      "First, an icon .\n- AWS S3 (US) — Stores images\n- Gmail — Sends emails\nI've seen things\nyou wouldn't believe."
    )
  })

  it("is not fooled by a quote or a brace inside a comment (CodeRabbit, PR #52)", () => {
    expect(
      jsxText(`<Typography>Before the comment.</Typography>
      {/* the sheep's usual spot, "under this card } */}
      <Typography>After the comment.</Typography>`)
    ).toBe("Before the comment.\nAfter the comment.")
  })

  it("is not fooled by a > inside an attribute's expression", () => {
    expect(jsxText(`<Button onClick={() => a > b}>Click</Button> here`)).toBe("Click here")
  })
})

describe("the hand-written pages' cards", () => {
  it("every card of the registry has its text, and nothing of the source is left in it", () => {
    for (const [page, file] of PAGES) {
      const texts = linkedCardTexts(source(file))
      expect([...texts.keys()]).toEqual(cardsOf(page).map((card) => card.id))
      for (const [id, text] of texts) {
        expect(text.length, `${page}/${id}`).toBeGreaterThan(5) // "No one."
        expect(text, `${page}/${id}`).not.toMatch(LEFTOVERS)
      }
    }
  })

  it("a card says what the page says", () => {
    const privacy = linkedCardTexts(source("src/pages/privacy-policy/index.tsx"))
    const third = privacy.get("third-party-services")!
    expect(third).toContain("Opting in is all or nothing")
    // the numbers are policyNumbers.test.ts's
    expect(third).toContain("your most recent dreams, as many as fit into")
    expect(third).toContain("Never sent: your email, username, password")
    expect(third).toContain(
      'Clicking "interpret this dream" or "interpret this symbol" in the sheep\'s bubble'
    )
    const faq = linkedCardTexts(source("src/pages/faq/index.tsx"))
    expect(faq.get("phone")).toMatch(/home screen/)
  })
})

describe("the blog's posts", () => {
  it("every post has its text, and nothing of the source is left in it", () => {
    expect(POSTS.length).toBeGreaterThan(10)
    for (const post of POSTS) {
      const text = postBody(source(`src/pages/blog/${post}/index.tsx`))
      expect(text, post).not.toBeNull()
      expect(text!.length, post).toBeGreaterThan(300)
      expect(text, post).not.toMatch(LEFTOVERS)
    }
  })

  it("a post says what the page says, footnote included", () => {
    const text = postBody(source("src/pages/blog/use-case-five-dream-interpretation/index.tsx"))!
    expect(text).toContain("Meet the electric sheep, your dream copilot.\nYou can ask it")
    expect(text).toContain("how many flying dreams you had last month") // an icon is no text
    expect(text).toContain("switch it on in Settings if you are 18 or older") // a link inside
    expect(text).toContain(
      'An AI, not an oracle\nRemember the "neu(t)ral tool" idea from The brainstorming?'
    )
    expect(text).toContain("1 - Roy Batty in Blade Runner")
    expect(text).not.toContain("the electric sheep\n") // an image's alt text is no text
  })
})
