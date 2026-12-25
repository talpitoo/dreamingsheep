import { describe, it, expect } from "vitest"
import { renderEmail, renderNotice, EMAIL_SUBJECTS, escapeHtml } from "./templates"

describe("escapeHtml", () => {
  it("escapes the five markup characters", () => {
    expect(escapeHtml(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;")
  })
})

describe("renderEmail", () => {
  it("escapes the name so a value cannot inject markup", () => {
    const html = renderEmail("welcome", {
      name: "<script>alert(1)</script>",
      code: "123456",
    })
    expect(html).not.toContain("<script>alert(1)</script>")
    expect(html).toContain("&lt;script&gt;")
    expect(html).toContain("123456")
  })

  it("escapes the reset url so it cannot break out of the href attribute", () => {
    const html = renderEmail("reset-password", {
      name: "a@b.com",
      url: 'https://evil/"><script>bad()</script>',
    })
    expect(html).not.toContain('"><script>')
    expect(html).not.toContain("<script>bad()")
  })

  it("has a fixed subject per template", () => {
    expect(EMAIL_SUBJECTS.welcome).toBe("Long time no sleep?")
    expect(EMAIL_SUBJECTS.otp).toBe("Verification code")
    expect(EMAIL_SUBJECTS["reset-password"]).toBe("Reset your password")
  })
})

describe("renderNotice", () => {
  const picture = {
    src: "https://dreamingsheep.net/assets/wide.jpg",
    alt: "the journal",
    href: "https://dreamingsheep.net/",
  }

  it("puts a notice's body into the shell every other mail has", () => {
    const html = renderNotice([{ text: "<p>the body</p>" }])
    expect(html).toContain("sheep-dreamingsheep.png")
    expect(html).toContain("title-dreamingsheep.png")
    expect(html).toContain("<p>the body</p>")
    expect(html.indexOf("title-dreamingsheep.png")).toBeLessThan(html.indexOf("the body"))
  })

  it("is that shell character for character while a notice has no picture", () => {
    const body = `<p>Meh a,</p>
                          <p>Your new verification code is <b>123456</b>.</p>`
    expect(renderNotice([{ text: body }])).toBe(renderEmail("otp", { name: "a", code: "123456" }))
  })

  it("stacks a picture between two columns of text, in a wider strip of its own", () => {
    const html = renderNotice([{ text: "<p>before</p>" }, { picture }, { text: "<p>after</p>" }])
    const places = [
      html.indexOf("max-width:600px"),
      html.indexOf("<p>before</p>"),
      html.indexOf("max-width:800px"),
      html.indexOf("wide.jpg"),
      html.lastIndexOf("max-width:600px"),
      html.indexOf("<p>after</p>"),
    ]
    expect(places.every((place) => place >= 0)).toBe(true)
    expect(places).toEqual([...places].sort((a, b) => a - b))
    // two columns and one strip, each closed before the next opens: nothing leaves its container
    expect(html.match(/max-width:600px/g)).toHaveLength(2)
    expect(html.match(/max-width:800px/g)).toHaveLength(1)
    const strip = html.slice(html.indexOf("max-width:800px"), html.lastIndexOf("max-width:600px"))
    expect(strip.match(/<table/g)).toHaveLength(1)
    expect(strip.match(/<\/table>/g)).toHaveLength(1)
    expect(strip.match(/<div/g) ?? []).toHaveLength(1) // the next column's own
    expect(strip.match(/<\/div>/g)).toHaveLength(1)
  })

  it("draws the sheep and the title once, above the first column", () => {
    const html = renderNotice([{ text: "<p>before</p>" }, { picture }, { text: "<p>after</p>" }])
    expect(html.match(/sheep-dreamingsheep\.png/g)).toHaveLength(1)
    expect(html.match(/title-dreamingsheep\.png/g)).toHaveLength(1)
    expect(html.indexOf("title-dreamingsheep.png")).toBeLessThan(html.indexOf("<p>before</p>"))
  })

  it("gives the strip the column's own sides, so on a phone the picture is as wide as the text", () => {
    const html = renderNotice([{ text: "<p>before</p>" }, { picture }, { text: "<p>after</p>" }])
    const strip = html.slice(html.indexOf("max-width:800px"), html.lastIndexOf("max-width:600px"))
    expect(strip).toContain("padding:13px 25px 0;")
    // as wide as the strip lets it be, and for a mail program that reads no styles as wide as
    // the text of the column
    expect(strip).toMatch(/<img [^>]*style="[^"]*width:100%;[^"]*"[^>]* width="550">/)
    expect(strip).toContain(`<a href="https://dreamingsheep.net/"><img `)
  })

  it("escapes what a picture is said with", () => {
    const html = renderNotice([
      {
        picture: {
          src: `https://dreamingsheep.net/a.jpg?x=1&y="2"`,
          alt: `the "journal" <on> a tablet`,
          href: `https://dreamingsheep.net/?a=1&b="2"`,
        },
      },
      { text: "<p>after</p>" },
    ])
    expect(html).toContain(`src="https://dreamingsheep.net/a.jpg?x=1&amp;y=&quot;2&quot;"`)
    expect(html).toContain(`alt="the &quot;journal&quot; &lt;on&gt; a tablet"`)
    expect(html).toContain(`href="https://dreamingsheep.net/?a=1&amp;b=&quot;2&quot;"`)
  })

  it("keeps the room above the first column and under the last, and none between", () => {
    const html = renderNotice([{ text: "<p>before</p>" }, { picture }, { text: "<p>after</p>" }])
    expect(html).toContain("padding:20px 0 0;text-align:center;")
    expect(html).toContain("padding:0 0 20px;text-align:center;")
    expect(html).not.toContain("padding:20px 0;text-align:center;")
  })
})
