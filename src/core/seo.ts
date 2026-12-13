import type { StaticImageData } from "next/image"

// What search engines and link previews read about a page, besides its title and description
// (src/core/layouts/Layout.tsx renders all of it)
export const SITE = "https://dreamingsheep.net"

// social scrapers (Facebook, LinkedIn, WhatsApp, ...) silently drop relative og:image URLs
export const absoluteUrl = (path: string) =>
  /^https?:\/\//.test(path) ? path : `${SITE}${path.startsWith("/") ? "" : "/"}${path}`

export interface OgImage {
  url: string
  width?: number
  height?: number
}
// An imported picture knows its size, and that size is told (a preview with a wrong one comes
// out stretched or cropped); a picture given by its address is told without one
export function ogImage(image: string | StaticImageData): OgImage {
  if (typeof image === "string") return { url: absoluteUrl(image) }
  return { url: absoluteUrl(image.src), width: image.width, height: image.height }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
// A post's day as its data.md writes it ("Fri Oct 9 2026."), as YYYY-MM-DD; null when it is
// none. Read by hand, not by Date: no time zone moves it to the day before
export function postDay(date: string): string | null {
  const match = /^(?:[A-Z][a-z]{2} )?([A-Z][a-z]{2}) (\d{1,2}) (\d{4})\.?$/.exec(date.trim())
  if (!match) return null
  const [, monthName, dayText, yearText] = match
  const month = MONTHS.indexOf(monthName!) + 1
  const day = Number(dayText)
  const year = Number(yearText)
  if (month === 0 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

// The site, as the author and publisher of its posts (maintainer, 2026-12-13: "dreamingsheep")
const ORGANIZATION = { "@type": "Organization", name: "dreamingsheep", url: `${SITE}/` }

export interface Article {
  slug: string
  title: string
  day: string // YYYY-MM-DD
  image: string // a path on this site or a full address
}
// A post, as schema.org's BlogPosting: what Google reads for an article's date and picture
export function blogPostingJsonLd(article: Article) {
  const url = `${SITE}/blog/${article.slug}`
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    datePublished: article.day,
    image: absoluteUrl(article.image),
    url,
    mainEntityOfPage: url,
    author: ORGANIZATION,
    publisher: ORGANIZATION,
  }
}
