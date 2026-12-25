import { describe, expect, it } from "vitest"
import {
  NOTICE_FOOTER,
  NoticeFormatError,
  noticeParts,
  noticePlain,
  parseNotice,
  type Notice,
} from "./noticeText"

const FILE = `Subject: The sheep learned a few things

If you are getting this mail, you signed up once.

Second paragraph,
on two lines.
`

describe("parseNotice", () => {
  it("reads the subject from the first line and the paragraphs after it", () => {
    expect(parseNotice(FILE)).toEqual({
      subject: "The sheep learned a few things",
      paragraphs: [
        "If you are getting this mail, you signed up once.",
        "Second paragraph,\non two lines.",
      ],
    })
  })

  it("reads a file saved on Windows, or with a byte order mark, the same way", () => {
    const windows = "\uFEFF" + FILE.replace(/\n/g, "\r\n")
    expect(parseNotice(windows)).toEqual(parseNotice(FILE))
  })

  it("takes any number of empty lines for one break between paragraphs", () => {
    expect(parseNotice("\n\nsubject:  Hello \n\n\n\none\n\n\n\ntwo\n\n").paragraphs).toEqual([
      "one",
      "two",
    ])
  })

  it.each([
    ["no subject line", "Hello there\n\ntext"],
    ["an empty subject", "Subject:   \n\ntext"],
    ["a subject longer than a subject is", `Subject: ${"a".repeat(151)}\n\ntext`],
    ["no text after the subject", "Subject: Hello\n\n   \n"],
    ["text glued to the subject line", "Subject: Hello\ntext without an empty line before it"],
  ])("refuses a file with %s", (_, source) => {
    expect(() => parseNotice(source)).toThrow(NoticeFormatError)
  })

  it("takes words that link to the site, and a picture of the site in a paragraph of its own", () => {
    const source = `Subject: Hello

Read the [FAQ](https://dreamingsheep.net/faq).

![the journal](https://dreamingsheep.net/assets/dreamingsheep-wide-stack-bold-8.jpg)
`
    expect(parseNotice(source).paragraphs).toHaveLength(2)
  })

  it.each([
    ["words that link somewhere else", "Read [this](https://example.com/page)."],
    ["words that link to a lookalike", "Read [this](https://dreamingsheep.net.example.com/)."],
    ["a picture among the words of a paragraph", "Look: ![x](https://dreamingsheep.net/a.jpg)"],
    ["a picture from somewhere else", "![x](https://example.com/a.jpg)"],
    ["a picture that is no .jpg or .png", "![x](https://dreamingsheep.net/faq)"],
    // what was meant as a link or a picture and is none must not go out as the characters typed
    ["words under an address that is no https", "Read [the site](http://dreamingsheep.net/)."],
    ["words under an address with a bracket in it", "Read [this](https://dreamingsheep.net/a(1))."],
    ["words under an address with a blank in it", "Read [this](https://dreamingsheep.net/a b)."],
    ["words under no address", "Read [this]()."],
    ["an address under no words", "Read [](https://dreamingsheep.net/faq)."],
    ["a picture that is no https", "![chart](http://dreamingsheep.net/chart.png)"],
    ["a picture with a bracket in its address", "![chart](https://dreamingsheep.net/a(1).png)"],
  ])("refuses %s", (_, paragraph) => {
    expect(() => parseNotice(`Subject: Hello\n\n${paragraph}\n`)).toThrow(NoticeFormatError)
  })

  it("takes words that link to the site's own address with a question or a place after it", () => {
    for (const address of [
      "https://dreamingsheep.net?from=notice",
      "https://dreamingsheep.net#top",
    ]) {
      expect(parseNotice(`Subject: Hello\n\n[home](${address})\n`).paragraphs).toHaveLength(1)
    }
    // and still nothing that only starts like the site
    for (const address of [
      "https://dreamingsheep.net.example.com?from=notice",
      "https://dreamingsheep.net@example.com#top",
      "https://dreamingsheep.net:8443/",
    ]) {
      expect(() => parseNotice(`Subject: Hello\n\n[home](${address})\n`)).toThrow(NoticeFormatError)
    }
  })

  it("takes square brackets that are no link", () => {
    const text = "As said [sic] (really), see [1] and the list[2]."
    expect(parseNotice(`Subject: Hello\n\n${text}\n`).paragraphs).toEqual([text])
  })
})

describe("noticeParts", () => {
  // a notice's text as one stretch of markup (a notice without a picture is one part)
  const noticeHtml = (notice: Notice): string =>
    noticeParts(notice)
      .map((part) => ("text" in part ? part.text : ""))
      .join("\n")
  // one paragraph as it comes out (the footer after it has a link of its own)
  const html = (text: string) =>
    noticeHtml({ subject: "s", paragraphs: [text] }).split("\n")[0] as string

  it("shows markup in the text as the characters typed, never as markup", () => {
    const out = html(`<b>bold</b> & <script>alert("x")</script>`)
    expect(out).not.toContain("<b>")
    expect(out).not.toContain("<script>")
    expect(out).toContain("&lt;b&gt;bold&lt;/b&gt; &amp; &lt;script&gt;")
  })

  it("makes a paragraph of each paragraph and keeps a line break inside one", () => {
    const out = noticeHtml({ subject: "s", paragraphs: ["one", "two\nthree"] })
    expect(out.match(/<p /g)).toHaveLength(3) // two paragraphs and the footer
    expect(out).toContain("two<br>three")
  })

  it("links an https address, shown as the address itself", () => {
    const out = html("Read https://dreamingsheep.net/blog and sleep.")
    expect(out).toContain(
      `<a href="https://dreamingsheep.net/blog" style="color: #e84122;">https://dreamingsheep.net/blog</a> and sleep.`
    )
  })

  it("leaves the full stop or bracket after an address out of the link", () => {
    expect(html("(see https://dreamingsheep.net/faq).")).toContain(
      `>https://dreamingsheep.net/faq</a>).`
    )
  })

  it("keeps a closing bracket that belongs to the address", () => {
    const wiki = "https://en.wikipedia.org/wiki/Dream_(disambiguation)"
    expect(html(`Read ${wiki} first.`)).toContain(`<a href="${wiki}" style="color: #e84122;">`)
    // in brackets of the sentence's own: only what the address opened is its to close
    expect(html(`(read ${wiki}).`)).toContain(`>${wiki}</a>).`)
    expect(html("[https://example.com/list[1]].")).toContain(`>https://example.com/list[1]</a>].`)
    expect(html("(https://example.com/a)b).")).toContain(`>https://example.com/a)b</a>).`)
  })

  it("escapes an address once, in the link and in its words", () => {
    const out = html("https://dreamingsheep.net/search?q=a&page=2")
    expect(out).toContain(`href="https://dreamingsheep.net/search?q=a&amp;page=2"`)
    expect(out).toContain(`>https://dreamingsheep.net/search?q=a&amp;page=2</a>`)
    expect(out).not.toContain("&amp;amp;")
  })

  it("links nothing but https", () => {
    const out = html("http://example.com javascript:alert(1) www.example.com")
    expect(out).not.toContain("<a ")
  })

  it("links words of their own to a page of the site", () => {
    expect(
      html("The [Privacy Policy](https://dreamingsheep.net/privacy-policy) was updated.")
    ).toContain(
      `The <a href="https://dreamingsheep.net/privacy-policy" style="color: #e84122;">Privacy Policy</a> was updated.`
    )
    // several in one paragraph, and the home page itself
    const two = html("[FAQ](https://dreamingsheep.net/faq), [home](https://dreamingsheep.net)")
    expect(two).toContain(
      `<a href="https://dreamingsheep.net/faq" style="color: #e84122;">FAQ</a>, `
    )
    expect(two).toContain(`<a href="https://dreamingsheep.net" style="color: #e84122;">home</a>`)
    expect(html("[home](https://dreamingsheep.net?from=notice)")).toContain(
      `<a href="https://dreamingsheep.net?from=notice" style="color: #e84122;">home</a>`
    )
  })

  it("shows the words of such a link as the characters typed", () => {
    const out = html("[<b>FAQ</b> & more](https://dreamingsheep.net/faq)")
    expect(out).toContain(`>&lt;b&gt;FAQ&lt;/b&gt; &amp; more</a>`)
  })

  it("never hides another site behind words: there the address shows itself", () => {
    for (const address of [
      "https://example.com/page",
      "https://dreamingsheep.net.example.com/",
      "https://dreamingsheep.net@example.com/",
      "https://dreamingsheep.network/",
    ]) {
      const out = html(`[click here](${address})`)
      expect(out).not.toContain(">click here</a>")
      expect(out).toContain("[click here](")
      expect(out).toContain(`>${address}</a>`)
    }
  })

  it("writes the site's name in italics, as the welcome mail does", () => {
    const out = html('news from dreamingsheep, and dreamingsheep\'s own "dreamingsheep".')
    expect(out.match(/<em>dreamingsheep<\/em>/g)).toHaveLength(3)
    expect(html("[dreamingsheep](https://dreamingsheep.net)")).toContain(
      `<a href="https://dreamingsheep.net" style="color: #e84122;"><em>dreamingsheep</em></a>`
    )
  })

  it("leaves the name alone where it is part of an address or of another word", () => {
    for (const text of [
      "write to meh@dreamingsheep.net",
      "on dreamingsheep.net",
      "https://dreamingsheep.net/blog/dreamingsheep-is-now-open-source",
      "[the post](https://dreamingsheep.net/blog/dreamingsheep-is-now-open-source)",
      "mydreamingsheep and dreamingsheeps",
      "édreamingsheep and dreamingsheepé",
    ]) {
      expect(html(text)).not.toContain("<em>")
    }
    expect(html("Szép álmokat, dreamingsheep!")).toContain("<em>dreamingsheep</em>!")
  })

  it("links the site's bare address itself, before a mail program does it in its own blue", () => {
    const ours = `<a href="https://dreamingsheep.net/" style="color: #e84122;">dreamingsheep.net</a>`
    expect(html("You have an account on dreamingsheep.net. Bye")).toContain(`on ${ours}. Bye`)
    expect(html("dreamingsheep.net")).toContain(`>${ours}</p>`)
    // the small print under every notice says it too
    const parts = noticeParts({ subject: "s", paragraphs: ["text"] })
    expect((parts[parts.length - 1] as { text: string }).text).toContain(`account on ${ours}.`)
  })

  it("links that bare address only where it stands on its own", () => {
    for (const text of [
      "write to meh@dreamingsheep.net",
      "https://dreamingsheep.net/blog",
      "http://dreamingsheep.net",
      "www.dreamingsheep.net",
      "dreamingsheep.net/faq",
      "dreamingsheep.net?ref=notice",
      "dreamingsheep.net#privacy",
      "dreamingsheep.net:8443",
      // a letter is a letter in any alphabet
      "édreamingsheep.net",
      "dreamingsheep.neté",
      "dreamingsheep.net#összes",
      "dreamingsheep.net.example.com",
      "dreamingsheep.network",
      "mydreamingsheep.net",
    ]) {
      expect(html(text)).not.toContain(`href="https://dreamingsheep.net/"`)
    }
    // what ends or pauses a sentence right after it is no part of an address
    for (const text of [
      "Have you visited dreamingsheep.net?",
      "On dreamingsheep.net: a journal.",
      "It is dreamingsheep.net, still.",
      "(dreamingsheep.net)",
      "Szép álmokat: dreamingsheep.net!",
    ]) {
      expect(html(text)).toContain(`href="https://dreamingsheep.net/"`)
    }
    // inside words that are a link already there is one link, theirs
    const named = html("[dreamingsheep.net](https://dreamingsheep.net/faq)")
    expect(named.match(/<a /g)).toHaveLength(1)
    expect(named).toContain(
      `<a href="https://dreamingsheep.net/faq" style="color: #e84122;">dreamingsheep.net</a>`
    )
  })

  it("hands a paragraph that is a picture of the site over as a picture, linked to the home page", () => {
    const parts = noticeParts({
      subject: "s",
      paragraphs: [
        "one",
        "two",
        `![the "journal" <on> a tablet](https://dreamingsheep.net/assets/wide.jpg)`,
        "three",
      ],
    })
    expect(parts).toHaveLength(3)
    // the paragraphs before it are one stretch of text, as typed and in their order
    expect(parts[0]).toEqual({
      text: expect.stringMatching(/^<p [^>]*>one<\/p>\n<p [^>]*>two<\/p>$/),
    })
    // as typed: the shell escapes what it draws a picture with
    expect(parts[1]).toEqual({
      picture: {
        src: "https://dreamingsheep.net/assets/wide.jpg",
        alt: `the "journal" <on> a tablet`,
        href: "https://dreamingsheep.net/",
      },
    })
    // the small print stays the last thing in the mail
    expect(parts[2]).toEqual({
      text: expect.stringMatching(/>three<\/p>\n<p [^>]*>You are getting/),
    })
  })

  it("ends in the small print after a picture that is the last paragraph", () => {
    const parts = noticeParts({
      subject: "s",
      paragraphs: ["one", "![the journal](https://dreamingsheep.net/assets/wide.jpg)"],
    })
    expect(parts).toHaveLength(3)
    expect("picture" in (parts[1] as object)).toBe(true)
    expect(parts[2]).toEqual({ text: expect.stringMatching(/^<p [^>]*>You are getting/) })
  })

  it("shows no picture from anywhere else", () => {
    const parts = noticeParts({ subject: "s", paragraphs: ["![x](https://example.com/a.jpg)"] })
    expect(parts).toHaveLength(1)
    expect(noticeHtml({ subject: "s", paragraphs: ["![x](https://example.com/a.jpg)"] })).toContain(
      "![x]("
    )
  })

  it("ends with the line that says why the mail came and how to get no more", () => {
    const out = noticeHtml({ subject: "s", paragraphs: ["text"] })
    expect(out.indexOf("text")).toBeLessThan(out.indexOf("you have an account"))
    expect(NOTICE_FOOTER).toContain("reply")
    expect(NOTICE_FOOTER).toContain("https://dreamingsheep.net/settings")
  })
})

describe("noticePlain", () => {
  it("is the paragraphs as typed, then the footer", () => {
    expect(noticePlain({ subject: "s", paragraphs: ["one", "two\nthree"] })).toBe(
      `one\n\ntwo\nthree\n\n${NOTICE_FOOTER}\n`
    )
  })

  it("says a link's words and then where they lead, and leaves a picture out", () => {
    const plain = noticePlain({
      subject: "s",
      paragraphs: [
        "Read the [FAQ](https://dreamingsheep.net/faq) from dreamingsheep.",
        "![the journal](https://dreamingsheep.net/assets/wide.jpg)",
        "Bye",
      ],
    })
    expect(plain).toBe(
      `Read the FAQ (https://dreamingsheep.net/faq) from dreamingsheep.\n\nBye\n\n${NOTICE_FOOTER}\n`
    )
  })
})
