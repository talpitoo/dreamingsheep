import { describe, expect, it } from "vitest"
import { activeFooterLink } from "./footerNav"

describe("the footer link that stands for the page being shown", () => {
  it("is Home on the landing page, and on the journal it leads to when logged in", () => {
    expect(activeFooterLink("/")).toBe("home")
    expect(activeFooterLink("/dreams")).toBe("home")
  })

  it("is Blog on the index and on every post", () => {
    expect(activeFooterLink("/blog")).toBe("blog")
    expect(activeFooterLink("/blog/use-case-four-dreaming-offline")).toBe("blog")
  })

  it("is the page's own link on the FAQ and the two legal pages", () => {
    expect(activeFooterLink("/faq")).toBe("faq")
    expect(activeFooterLink("/privacy-policy")).toBe("privacy")
    expect(activeFooterLink("/terms-of-service")).toBe("terms")
  })

  it("is none on a page the footer has no link for", () => {
    for (const pathname of [
      "/symbols",
      "/stats",
      "/search",
      "/settings",
      "/signup",
      "/forgot-password",
      "/404",
      "/_error",
      // a name that only starts like one of the links
      "/blogroll",
      "/faqs",
      "/dreams-of-mine",
    ])
      expect(activeFooterLink(pathname)).toBeNull()
  })
})
