import { readdirSync, readFileSync, existsSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { getBlogs } from "src/pages/api/blog/get-blogs"
import { postDay } from "src/core/seo"

// public/sitemap.xml is written by hand: nothing else tells a search engine that a new post
// exists, or when a policy last changed. These tests are what keeps it in step with the blog
// folders and the policies' own "Last updated" dates (beside src/routes.test.ts, for the same
// reason as src/blog-related.test.ts: a *.test.ts under src/pages/ would be a route).
const SITE = "https://dreamingsheep.net"
const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8")
const sitemap = read("public/sitemap.xml")
const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, inner]) => ({
  loc: /<loc>(.*?)<\/loc>/.exec(inner!)?.[1],
  lastmod: /<lastmod>(.*?)<\/lastmod>/.exec(inner!)?.[1],
}))
const entry = (loc: string) => entries.find((one) => one.loc === loc)

const MONTHS =
  "January February March April May June July August September October November December"
const LAST_UPDATED = /Last updated:(?:<\/strong>)?\s*(\d{1,2}) ([A-Z][a-z]+) (\d{4})/
function lastUpdated(page: string): string {
  const [, day, month, year] = LAST_UPDATED.exec(read(`src/pages/${page}/index.tsx`))!
  const number = MONTHS.split(" ").indexOf(month!) + 1
  return `${year}-${String(number).padStart(2, "0")}-${day!.padStart(2, "0")}`
}

describe("sitemap.xml", () => {
  it("lists every post of the blog, on the day its data.md says", () => {
    const missing = getBlogs()
      .map((blog) => ({ loc: `${SITE}/blog/${blog.href}`, lastmod: postDay(blog.date) }))
      .filter((want) => {
        const have = entry(want.loc)
        return !have || have.lastmod !== want.lastmod
      })
    expect(missing).toEqual([])
  })

  it("lists no post that is gone", () => {
    const folders = readdirSync("src/pages/blog", { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory())
      .map((dirent) => dirent.name)
    const gone = entries
      .map((one) => one.loc!)
      .filter((loc) => loc.startsWith(`${SITE}/blog/`))
      .filter((loc) => !folders.includes(loc.slice(`${SITE}/blog/`.length)))
    expect(gone).toEqual([])
  })

  it("dates the Privacy policy and the Terms of service by their own Last updated", () => {
    expect(entry(`${SITE}/privacy-policy`)?.lastmod).toBe(lastUpdated("privacy-policy"))
    expect(entry(`${SITE}/terms-of-service`)?.lastmod).toBe(lastUpdated("terms-of-service"))
  })

  it("lists the public pages, sign-up among them, and every one of them exists", () => {
    for (const page of ["", "faq", "blog", "signup", "privacy-policy", "terms-of-service"]) {
      expect(entry(`${SITE}/${page}`), page).toBeTruthy()
    }
    for (const { loc } of entries) {
      const route = loc!.slice(SITE.length + 1)
      const file = route === "" ? "index" : route
      expect(
        existsSync(`src/pages/${file}.tsx`) || existsSync(`src/pages/${file}/index.tsx`),
        loc
      ).toBe(true)
    }
  })
})

describe("robots.txt", () => {
  it("tells crawlers where the sitemap is", () => {
    expect(read("public/robots.txt")).toMatch(
      /^Sitemap: https:\/\/dreamingsheep\.net\/sitemap\.xml$/m
    )
  })
})
