import { describe, expect, it } from "vitest"
import { absoluteUrl, blogPostingJsonLd, ogImage, postDay } from "./seo"

describe("absoluteUrl", () => {
  it("puts the site in front of a path, and leaves a full address as it is", () => {
    expect(absoluteUrl("/assets/blog-dna.gif")).toBe(
      "https://dreamingsheep.net/assets/blog-dna.gif"
    )
    expect(absoluteUrl("https://images.pexels.com/photos/1.jpeg?w=1472")).toBe(
      "https://images.pexels.com/photos/1.jpeg?w=1472"
    )
  })
})

describe("ogImage", () => {
  it("says the size of an imported picture, which is its real one", () => {
    const dna = { src: "/_next/static/media/blog-dna.123.gif", width: 181, height: 313 }
    expect(ogImage(dna)).toEqual({
      url: "https://dreamingsheep.net/_next/static/media/blog-dna.123.gif",
      width: 181,
      height: 313,
    })
  })

  it("says no size for an address: nobody here knows it", () => {
    expect(ogImage("https://images.pexels.com/photos/4506259/pexels-photo-4506259.jpeg")).toEqual({
      url: "https://images.pexels.com/photos/4506259/pexels-photo-4506259.jpeg",
    })
  })
})

describe("postDay", () => {
  it("reads a post's date as its data.md writes it", () => {
    expect(postDay("Fri Oct 9 2026.")).toBe("2026-10-09")
    expect(postDay("Tue Jan 3 2023.")).toBe("2023-01-03")
    expect(postDay("Fri Dec 11 2026")).toBe("2026-12-11")
  })

  it("is null for what is no date, so nothing wrong is ever said", () => {
    expect(postDay("")).toBeNull()
    expect(postDay("someday")).toBeNull()
    expect(postDay("Fri Foo 9 2026.")).toBeNull()
    expect(postDay("Fri Feb 31 2026.")).toBeNull()
  })
})

describe("blogPostingJsonLd", () => {
  it("describes a post for search engines: headline, day, picture, author, address", () => {
    expect(
      blogPostingJsonLd({
        slug: "use-case-four-dreaming-offline",
        title: "Use case four: Dreaming offline",
        day: "2026-10-09",
        image: "/assets/screenshot-use-case-four-dreaming-offline.png",
      })
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "Use case four: Dreaming offline",
      datePublished: "2026-10-09",
      image: "https://dreamingsheep.net/assets/screenshot-use-case-four-dreaming-offline.png",
      url: "https://dreamingsheep.net/blog/use-case-four-dreaming-offline",
      mainEntityOfPage: "https://dreamingsheep.net/blog/use-case-four-dreaming-offline",
      author: { "@type": "Organization", name: "dreamingsheep", url: "https://dreamingsheep.net/" },
      publisher: {
        "@type": "Organization",
        name: "dreamingsheep",
        url: "https://dreamingsheep.net/",
      },
    })
  })
})
