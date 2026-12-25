import { escapeHtml, type NoticePart } from "src/auth/email/templates"

// A notice is a plain text file kept OUTSIDE the repository (the repository holds how a notice
// is sent, never one's words):
//
//   Subject: one line
//
//   A paragraph, with the [FAQ](https://dreamingsheep.net/faq) linked by words of its own.
//
//   Another one, with an address in it: https://dreamingsheep.net/blog
//
//   ![what the picture shows](https://dreamingsheep.net/assets/a-picture.jpg)
//
// Every character shows as it was typed, an empty line starts a new paragraph, a line break stays
// a line break, and an https address becomes a link that shows the address itself (what one
// reads is where it leads). Two things are more than their characters, and both only lead to
// dreamingsheep.net: [words](address) is a link that shows its words, and a paragraph that is
// nothing but ![words](address of a .jpg or .png) is that picture, wider than the text where the
// window has the room. The site's own name is set in italics, as the welcome mail writes it, and
// its bare address in a sentence (dreamingsheep.net) is a link to the home page.

export type Notice = { subject: string; paragraphs: string[] }

export class NoticeFormatError extends Error {
  name = "NoticeFormatError"
}

export const MAX_SUBJECT_CHARS = 150

// Under every notice, whatever its text: why it came, and the two ways out. "Reply and say so" is
// kept by hand: the address goes into the skip list next to the notice (noticeRun.ts).
export const NOTICE_FOOTER =
  "You are getting this mail because you have an account on dreamingsheep.net. If you would rather not get another one, reply to it and say so. To delete your account and everything in it: https://dreamingsheep.net/settings?id=user (Account, Delete account)."

// Words that are a link, or with "!" before them a picture: [words](https address)
const NAMED = /\[([^[\]\n]+)\]\((https:\/\/[^\s<>"'()]+)\)/g
// what was meant as one, whatever is in its round brackets
const MEANT_AS_NAMED = /\[([^[\]\n]*)\]\(/g
// the site (a path, a question or a place on a page after it) and nothing that only starts like
// it (dreamingsheep.net.example.com, ...net@example.com)
const ON_SITE = /^https:\/\/dreamingsheep\.net([/?#].*)?$/
// a paragraph that is a picture of the site, and nothing else
const PICTURE = /^!\[([^[\]\n]+)\]\((https:\/\/dreamingsheep\.net\/[^\s<>"'()]+\.(?:jpe?g|png))\)$/
// where a click on a picture leads
const HOME = "https://dreamingsheep.net/"

// What the two kinds of markup may not do, said when the file is read (a dry run shows it):
// words that lead anywhere but the site would hide where a click goes, and a picture is a
// paragraph of its own. Whatever was meant as either and is none (an http address, a bracket or
// a blank in it) is refused too: it would go out as the characters typed.
const checkMarkup = (paragraph: string): void => {
  if (PICTURE.test(paragraph)) return
  for (const meant of paragraph.matchAll(MEANT_AS_NAMED)) {
    const at = meant.index as number
    if (paragraph[at - 1] === "!") {
      throw new NoticeFormatError(
        "A picture is a .jpg or .png on https://dreamingsheep.net, without a blank or a bracket in its address, in a paragraph of its own: ![what it shows](https://dreamingsheep.net/...)"
      )
    }
    // the link the template would make of it, from this very place
    const named = new RegExp(NAMED.source, "y")
    named.lastIndex = at
    const address = named.exec(paragraph)?.[2]
    if (!address || !ON_SITE.test(address)) {
      throw new NoticeFormatError(
        `Words can only link to an https://dreamingsheep.net address (no blank and no bracket in it), and "${meant[1]}" links to something else: write any other address out, without the square brackets`
      )
    }
  }
}

export const parseNotice = (source: string): Notice => {
  const lines = source
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
  const first = lines.findIndex((line) => line !== "")
  const match = /^subject:(.*)$/i.exec(lines[first] ?? "")
  if (!match) throw new NoticeFormatError('The first line has to be "Subject: ..."')
  const subject = (match[1] as string).trim()
  if (!subject) throw new NoticeFormatError("The subject is empty")
  if (subject.length > MAX_SUBJECT_CHARS) {
    throw new NoticeFormatError(`The subject is longer than ${MAX_SUBJECT_CHARS} characters`)
  }
  if ((lines[first + 1] ?? "") !== "") {
    throw new NoticeFormatError("Leave an empty line between the subject and the text")
  }
  const paragraphs = lines
    .slice(first + 1)
    .join("\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
  if (paragraphs.length === 0) throw new NoticeFormatError("There is no text after the subject")
  paragraphs.forEach(checkMarkup)
  return { subject, paragraphs }
}

const ADDRESS = /https:\/\/[^\s<>"']+/g
// what ends a sentence right after an address is not part of the address
const ENDS_A_SENTENCE = /[.,;:!?]+$/
const OPENED_BY: Record<string, string> = { ")": "(", "]": "[" }
const count = (text: string, sign: string): number => text.split(sign).length - 1

// An address as far as it goes: without the full stop of the sentence it stands in, and without
// a closing bracket it did not open itself. "(see https://dreamingsheep.net/faq)." ends at "faq";
// "https://en.wikipedia.org/wiki/Dream_(disambiguation)" keeps its bracket.
const addressIn = (found: string): string => {
  let address = found
  for (;;) {
    const before = address
    address = address.replace(ENDS_A_SENTENCE, "")
    const last = address.slice(-1)
    const opener = OPENED_BY[last]
    if (opener && count(address, last) > count(address, opener)) address = address.slice(0, -1)
    if (address === before) return address
  }
}

// the site's name on its own: not inside an address (dreamingsheep.net, meh@dreamingsheep.net)
// and not inside another word (a letter or a digit of any alphabet makes one: \w knows a to z)
const SITE_NAME =
  /(?<![\p{L}\p{M}\p{N}_@./-])dreamingsheep(?![\p{L}\p{M}\p{N}_-]|\.[\p{L}\p{N}_])/gu

// The words of a notice as markup: every character as typed, the site's name in italics.
const words = (text: string): string =>
  escapeHtml(text).replace(SITE_NAME, "<em>dreamingsheep</em>")

const link = (address: string, shown: string): string =>
  `<a href="${escapeHtml(address)}" style="color: #e84122;">${shown}</a>`

// The site's bare address in a sentence ("an account on dreamingsheep.net"), on its own: not
// part of a mail address, of a longer address (a path, a query, a place on a page or a port
// after it) or of another name. What ends a sentence after it is none of those. A mail program
// makes a link of that by itself, in its own blue and over http, so the template makes it first:
// what is a link already is left alone.
const SITE_ADDRESS =
  /(?<![\p{L}\p{M}\p{N}_@./-])dreamingsheep\.net(?![\p{L}\p{M}\p{N}_/-]|[.?#][\p{L}\p{N}_]|:\d)/gu

// words outside any link: the bare address of the site becomes one
const sentence = (text: string): string =>
  words(text).replace(SITE_ADDRESS, link(HOME, "dreamingsheep.net"))

// a stretch of text without links of its own words: its addresses become links
const withAddresses = (text: string): string => {
  let out = ""
  let from = 0
  for (const match of text.matchAll(ADDRESS)) {
    const address = addressIn(match[0])
    if (address.length <= "https://".length) continue
    const at = match.index as number
    out += sentence(text.slice(from, at))
    out += link(address, escapeHtml(address))
    from = at + address.length
  }
  return out + sentence(text.slice(from))
}

const withLinks = (text: string): string => {
  let out = ""
  let from = 0
  for (const match of text.matchAll(NAMED)) {
    const [whole, label, address] = match as unknown as [string, string, string]
    // words never hide another site: there the brackets show as typed (parseNotice refuses them)
    if (!ON_SITE.test(address)) continue
    const at = match.index as number
    out += withAddresses(text.slice(from, at))
    out += link(address, words(label))
    from = at + whole.length
  }
  return (out + withAddresses(text.slice(from))).replace(/\n/g, "<br>")
}

// The notice for the mail's shell (templates.ts), in parts: the paragraphs as one stretch of
// markup, escaped here, so the shell takes it as it is; a paragraph that is a picture as what the
// shell draws one with (it escapes that itself, and gives it a wider strip of its own); the small
// print as the end of the last stretch.
export const noticeParts = ({ paragraphs }: Notice): NoticePart[] => {
  const parts: NoticePart[] = []
  let text: string[] = []
  const closeText = () => {
    if (text.length > 0) parts.push({ text: text.join("\n") })
    text = []
  }
  for (const paragraph of paragraphs) {
    const shown = PICTURE.exec(paragraph)
    if (shown) {
      closeText()
      parts.push({ picture: { src: shown[2] as string, alt: shown[1] as string, href: HOME } })
    } else {
      text.push(`<p style="margin:13px 0;line-height:1.4;">${withLinks(paragraph)}</p>`)
    }
  }
  text.push(
    `<p style="margin:26px 0 13px;font-size:13px;line-height:1.4;color:#757575;">${withLinks(
      NOTICE_FOOTER
    )}</p>`
  )
  closeText()
  return parts
}

// The same words for a mail program that shows no pages: a link's words and then where they
// lead, and no picture.
export const noticePlain = ({ paragraphs }: Notice): string => {
  const said = paragraphs
    .filter((paragraph) => !PICTURE.test(paragraph))
    .map((paragraph) =>
      paragraph.replace(NAMED, (whole: string, label: string, address: string) =>
        ON_SITE.test(address) ? `${label} (${address})` : whole
      )
    )
  return `${said.join("\n\n")}\n\n${NOTICE_FOOTER}\n`
}
