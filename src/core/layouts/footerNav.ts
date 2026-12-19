import { Routes } from "src/routes"

// The footer is the only navigation a logged-out visitor has (there is no top bar on purpose:
// every page carries the login form), so it says which page they are on (maintainer, 2026-12-19):
// the link that stands for the page being shown is the highlighted one. A page the footer has no
// link for (symbols, stats, search, settings: logged in only, where the top bar says it)
// highlights none.
export type FooterLink = "home" | "blog" | "faq" | "privacy" | "terms"

export function activeFooterLink(pathname: string): FooterLink | null {
  // "Home" is the landing page, and for someone logged in the journal it sends them on to
  if (pathname === Routes.Home().pathname || pathname === Routes.DreamsPage().pathname)
    return "home"
  // the index and every post: a post is read "in the blog"
  const blog = Routes.BlogPage().pathname
  if (pathname === blog || pathname.startsWith(`${blog}/`)) return "blog"
  if (pathname === Routes.FaqPage().pathname) return "faq"
  if (pathname === Routes.PrivacyPolicyPage().pathname) return "privacy"
  if (pathname === Routes.TermsOfServicePage().pathname) return "terms"
  return null
}
