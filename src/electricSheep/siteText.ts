// The site's own words, for the electric sheep's system prompt (maintainer, 2026-12-12: "keep all
// the faq cards, privacy, terms, blog always in memory"): the text of every card of the FAQ, the
// Privacy Policy and the Terms of Service, and of every post of the blog, as a reader sees it.
// Read from the pages' own source (as the blog index reads its posts' data.md, and cards.test.ts
// the pages' slugs), so a page and what the sheep knows of it never part. Pure: the reading is
// the endpoint's. Nothing of anyone's journal is in here: these are the same for everyone.

// the tags whose end ends a line of text
const BLOCKS = new Set([
  "Typography",
  "CardContent",
  "CardHeader",
  "p",
  "div",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "small",
])
const BREAK = "\u0000" // a line break of the text, as opposed to one of the source

const ENTITIES: Record<string, string> = {
  apos: "'",
  quot: '"',
  amp: "&",
  lt: "<",
  gt: ">",
  nbsp: " ",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  laquo: "«",
  raquo: "»",
  copy: "©",
  reg: "®",
  trade: "™",
  times: "×",
  middot: "·",
  deg: "°",
}
function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1] === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole
    }
    return ENTITIES[name.toLowerCase()] ?? whole
  })
}

// Where something opened at `start` ends: the index of its own closing sign, past strings,
// comments ({/* the sheep's spot */}: a quote or a brace in one is no quote and no brace) and
// whatever is nested in braces. -1: it does not end.
function endOf(source: string, start: number, close: ">" | "}"): number {
  let depth = 0
  let quote: string | null = null
  for (let i = start + 1; i < source.length; i++) {
    const c = source[i]!
    if (quote !== null) {
      if (c === "\\") i++
      else if (c === quote) quote = null
      continue
    }
    if (c === "/" && source[i + 1] === "*") {
      const comment = source.indexOf("*/", i + 2)
      if (comment === -1) return -1
      i = comment + 1
      continue
    }
    if (c === '"' || c === "'" || c === "`") quote = c
    else if (c === "{") depth++
    else if (c === "}") {
      if (depth === 0 && close === "}") return i
      depth--
    } else if (c === ">" && depth === 0 && close === ">") return i
  }
  return -1
}

// A piece of JSX text between two tags, as React reads it: a line break and the blanks around it
// are nothing, blanks within a line are kept
function jsxChunk(text: string): string {
  const lines = text.split(/\r\n|\n|\r/)
  if (lines.length === 1) return text
  return lines
    .map((line, i) => {
      let kept = line
      if (i > 0) kept = kept.replace(/^[ \t]+/, "")
      if (i < lines.length - 1) kept = kept.replace(/[ \t]+$/, "")
      return kept
    })
    .filter((line) => line !== "")
    .join(" ")
}

/**
 * The text a piece of JSX shows: its words, a list's items as "- " lines, a paragraph a line of
 * its own. Tags and their attributes are no text (an image's alt neither), and of an expression
 * only a string ({" "}) is: anything else depends on the page's state, and is left out.
 */
export function jsxText(jsx: string): string {
  let out = ""
  let chunk = ""
  const flush = () => {
    out += decode(jsxChunk(chunk))
    chunk = ""
  }
  for (let i = 0; i < jsx.length; i++) {
    const c = jsx[i]!
    if (c === "<" && /[A-Za-z/>]/.test(jsx[i + 1] ?? "")) {
      const end = endOf(jsx, i, ">")
      if (end === -1) break
      flush()
      const tag = jsx.slice(i, end + 1)
      const name = /^<\/?\s*([A-Za-z][\w.]*)/.exec(tag)?.[1] ?? ""
      const closing = tag.startsWith("</")
      const selfClosing = tag.endsWith("/>")
      if (name === "br" || name === "hr") out += BREAK
      else if (name === "li" && !closing) out += BREAK + "- "
      else if (BLOCKS.has(name) && (closing || selfClosing)) out += BREAK
      i = end
      continue
    }
    if (c === "{") {
      const end = endOf(jsx, i, "}")
      if (end === -1) break
      flush()
      const string = /^\s*(["'`])([\s\S]*)\1\s*$/.exec(jsx.slice(i + 1, end))
      if (string) out += string[2]
      i = end
      continue
    }
    chunk += c
  }
  flush()
  return out
    .split(BREAK)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "" && line !== "-")
    .join("\n")
}

/**
 * The text of every linked card of a hand-written page (`<LinkedCard id="…">`), by its slug, in
 * the page's order. Its title is the registry's (src/core/cards.ts), and is not repeated here.
 */
export function linkedCardTexts(source: string): Map<string, string> {
  const texts = new Map<string, string>()
  const opening = /<LinkedCard\b/g
  for (const match of source.matchAll(opening)) {
    const start = match.index ?? 0
    const end = endOf(source, start, ">")
    if (end === -1) continue
    const id = /\sid="([^"]+)"/.exec(source.slice(start, end))?.[1]
    const close = source.indexOf("</LinkedCard>", end)
    if (!id || close === -1) continue
    const body = source.slice(end + 1, close).replace(/<CardHeader\b[^]*?\/>/, "")
    texts.set(id, jsxText(body))
  }
  return texts
}

/**
 * The text of a blog post: what its card holds under its title and date (the first
 * `<CardContent>` of the page). null when there is none. Its title and date are the post's
 * data.md's.
 */
export function postBody(source: string): string | null {
  const start = source.indexOf("<CardContent>")
  const end = source.indexOf("</CardContent>", start)
  if (start === -1 || end === -1) return null
  return jsxText(source.slice(start + "<CardContent>".length, end))
}
