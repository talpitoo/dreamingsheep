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
  it("puts a notice's body into the shell every other mail has", () => {
    const html = renderNotice("<p>the body</p>")
    expect(html).toContain("sheep-dreamingsheep.png")
    expect(html).toContain("title-dreamingsheep.png")
    expect(html).toContain("<p>the body</p>")
    expect(html.indexOf("title-dreamingsheep.png")).toBeLessThan(html.indexOf("the body"))
  })
})
