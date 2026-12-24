import { escapeHtml } from "src/auth/email/templates"

// A notice is a plain text file kept OUTSIDE the repository (the repository holds how a notice
// is sent, never one's words):
//
//   Subject: one line
//
//   A paragraph.
//
//   Another one, with an address in it: https://dreamingsheep.net/blog
//
// Nothing in it is markup. Every character shows as it was typed, an empty line starts a new
// paragraph, a line break stays a line break, and an https address becomes a link that shows the
// address itself (what one reads is where it leads).

export type Notice = { subject: string; paragraphs: string[] }

export class NoticeFormatError extends Error {
  name = "NoticeFormatError"
}

export const MAX_SUBJECT_CHARS = 150

// Under every notice, whatever its text: why it came, and the two ways out. "Reply and say so" is
// kept by hand: the address goes into the skip list next to the notice (noticeRun.ts).
export const NOTICE_FOOTER =
  "You are getting this mail because you have an account on dreamingsheep.net. If you would rather not get another one, reply to it and say so. To delete your account and everything in it: https://dreamingsheep.net/settings?id=user (Account, Delete account)."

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

const withLinks = (text: string): string => {
  let out = ""
  let from = 0
  for (const match of text.matchAll(ADDRESS)) {
    const address = addressIn(match[0])
    if (address.length <= "https://".length) continue
    const at = match.index as number
    out += escapeHtml(text.slice(from, at))
    out += `<a href="${escapeHtml(address)}" style="color: #e84122;">${escapeHtml(address)}</a>`
    from = at + address.length
  }
  return (out + escapeHtml(text.slice(from))).replace(/\n/g, "<br>")
}

// The body for the mail's shell (templates.ts): escaped here, so the shell takes it as it is.
export const noticeHtml = ({ paragraphs }: Notice): string =>
  [
    ...paragraphs.map(
      (paragraph) => `<p style="margin:13px 0;line-height:1.4;">${withLinks(paragraph)}</p>`
    ),
    `<p style="margin:26px 0 13px;font-size:13px;line-height:1.4;color:#757575;">${withLinks(
      NOTICE_FOOTER
    )}</p>`,
  ].join("\n")

// The same words for a mail program that shows no pages.
export const noticePlain = ({ paragraphs }: Notice): string =>
  `${paragraphs.join("\n\n")}\n\n${NOTICE_FOOTER}\n`
