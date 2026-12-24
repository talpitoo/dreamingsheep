import { describe, expect, it } from "vitest"
import { buildNoticeMessage, encodeHeader } from "./noticeMessage"

const PARTS = {
  to: "dreamer@example.com",
  from: "meh@dreamingsheep.net",
  subject: "The sheep learned a few things",
  plain: "Hello,\n\nplain text with a sheep 🐏.\n",
  html: "<html><body><p>Hello,</p><p>a sheep 🐏.</p></body></html>",
  boundary: "sheep-boundary",
}

const headersOf = (message: string) => message.split("\r\n\r\n")[0] as string
const header = (message: string, name: string) =>
  headersOf(message)
    .split("\r\n")
    .find((line) => line.startsWith(`${name}: `))

// the body of the part with this content type, decoded
const part = (message: string, type: string) => {
  const piece = message.split("--sheep-boundary").find((p) => p.includes(`Content-Type: ${type}`))
  const [, body] = (piece as string).split("\r\n\r\n")
  return Buffer.from((body as string).replace(/\r\n/g, ""), "base64").toString("utf8")
}

// what a mail program reads out of an encoded header
const decodeHeader = (value: string) =>
  value
    .split(/\r\n /)
    .map((word) => {
      const match = /^=\?UTF-8\?B\?(.*)\?=$/.exec(word)
      return match ? Buffer.from(match[1] as string, "base64").toString("utf8") : word
    })
    .join("")

describe("encodeHeader", () => {
  it("leaves plain words as they are", () => {
    expect(encodeHeader("Long time no sleep?")).toBe("Long time no sleep?")
  })

  it("encodes anything else so that it reads back the same", () => {
    const subject = "Álmodtál? The sheep 🐏 is back"
    const encoded = encodeHeader(subject)
    expect(encoded).toMatch(/^=\?UTF-8\?B\?/)
    expect(decodeHeader(encoded)).toBe(subject)
  })

  it("cuts a long one into words of 75 characters at most, never inside a character", () => {
    const subject = "🐏 álom ".repeat(18).trim()
    const encoded = encodeHeader(subject)
    const words = encoded.split("\r\n ")
    expect(words.length).toBeGreaterThan(1)
    for (const word of words) expect(word.length).toBeLessThanOrEqual(75)
    expect(decodeHeader(encoded)).toBe(subject)
  })
})

describe("buildNoticeMessage", () => {
  it("is addressed to one person, from the site", () => {
    const message = buildNoticeMessage(PARTS)
    expect(header(message, "To")).toBe("To: dreamer@example.com")
    expect(header(message, "From")).toBe("From: dreamingsheep <meh@dreamingsheep.net>")
    expect(header(message, "Subject")).toBe("Subject: The sheep learned a few things")
  })

  it("says how to get no more: a reply to the sender", () => {
    expect(header(buildNoticeMessage(PARTS), "List-Unsubscribe")).toBe(
      "List-Unsubscribe: <mailto:meh@dreamingsheep.net?subject=No%20more%20notices>"
    )
  })

  it("carries the text twice, plain first and then as a page, and both read back whole", () => {
    const message = buildNoticeMessage(PARTS)
    expect(header(message, "Content-Type")).toBe(
      'Content-Type: multipart/alternative; boundary="sheep-boundary"'
    )
    expect(part(message, "text/plain; charset=utf-8")).toBe(PARTS.plain)
    expect(part(message, "text/html; charset=utf-8")).toBe(PARTS.html)
    expect(message.indexOf("text/plain")).toBeLessThan(message.indexOf("text/html"))
    expect(message.trimEnd().endsWith("--sheep-boundary--")).toBe(true)
  })

  it("keeps every line short enough for any mail server", () => {
    const long = { ...PARTS, html: "<p>" + "a very long line ".repeat(400) + "</p>" }
    for (const line of buildNoticeMessage(long).split("\r\n")) {
      expect(line.length).toBeLessThanOrEqual(76)
    }
  })

  it("cannot be given a second header through the subject", () => {
    const message = buildNoticeMessage({ ...PARTS, subject: "Hello\r\nBcc: other@example.com" })
    expect(header(message, "Bcc")).toBeUndefined()
    expect(header(message, "Subject")).toBe("Subject: Hello Bcc: other@example.com")
  })

  it.each([
    ["two addresses", "a@example.com, b@example.com"],
    ["a name with an address", "Someone <a@example.com>"],
    ["an address with a line break", "a@example.com\r\nBcc: b@example.com"],
    ["no address at all", "nobody"],
    ["an empty one", ""],
  ])("refuses %s as the recipient", (_, to) => {
    expect(() => buildNoticeMessage({ ...PARTS, to })).toThrow()
  })
})
