// One notice mail as the text a mail server takes: its headers, then the words twice, plain and
// as a page (a mail with a page only is the likelier one to be taken for spam).

type Parts = {
  to: string
  from: string
  subject: string
  plain: string
  html: string
  // a line that occurs in neither text; the caller makes a random one
  boundary: string
}

// A header value can hold no line break, or it could smuggle extra headers.
const headerSafe = (value: string): string => value.replace(/[\r\n]+/g, " ").trim()

// one address and nothing around it: no name, no list, no blank
const ONE_ADDRESS = /^[^\s<>,;:"()@]+@[^\s<>,;:"()@]+\.[^\s<>,;:"()@]+$/

const PLAIN_WORDS = /^[\x20-\x7E]*$/
// "=?UTF-8?B?" + base64 + "?=" may be 75 characters long (RFC 2047): 45 bytes of text a word
const BYTES_A_WORD = 45

// A header in anything but plain ASCII, the way mail programs read it back.
export const encodeHeader = (value: string): string => {
  if (PLAIN_WORDS.test(value)) return value
  const words: string[] = []
  let word = ""
  // character by character, so a word never ends inside one
  for (const character of Array.from(value)) {
    if (Buffer.byteLength(word + character, "utf8") > BYTES_A_WORD) {
      words.push(word)
      word = ""
    }
    word += character
  }
  if (word) words.push(word)
  return words
    .map((text) => `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`)
    .join("\r\n ")
}

const base64Lines = (text: string): string =>
  (
    Buffer.from(text, "utf8")
      .toString("base64")
      .match(/.{1,76}/g) ?? []
  ).join("\r\n")

export const buildNoticeMessage = ({ to, from, subject, plain, html, boundary }: Parts): string => {
  // the message never names the address it refuses: this may end up on a screen
  if (!ONE_ADDRESS.test(to)) throw new Error("A notice goes to one plain address at a time")
  if (!ONE_ADDRESS.test(from)) throw new Error("The sender has to be one plain address")
  return [
    `To: ${to}`,
    `From: dreamingsheep <${from}>`,
    `Subject: ${encodeHeader(headerSafe(subject))}`,
    // "no more of these" is a reply to the sender; mail programs show it as their own button
    `List-Unsubscribe: <mailto:${from}?subject=No%20more%20notices>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(plain),
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(html),
    `--${boundary}--`,
    "",
  ].join("\r\n")
}
