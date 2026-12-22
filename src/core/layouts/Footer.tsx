import Link from "next/link"
import { useRouter } from "next/router"
import { Routes, type RouteUrlObject } from "src/routes"
import React, { Fragment, Suspense, useEffect, useState } from "react"
import { Typography, Container, Box } from "@mui/material"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import { sheepQuotes } from "src/core/constants/quotes"
import { copyrightLine, useCopyrightYear } from "src/core/copyright"
import { activeFooterLink, type FooterLink } from "src/core/layouts/footerNav"
import { MONTHLY_COSTS_USD, MONTHLY_PATRONS_USD, sustainabilityLine } from "src/core/sustainability"

// const Box = styled("footer")`
//   box-decoration-break: clone;
//   padding: 0.75rem 1.5em 0.75rem 0.75rem;
//   background-image: linear-gradient(
//     115deg,
//     rgba(255, 255, 255, 0.75) calc(100% - 1em),
//     transparent calc(100% - 1em)
//   );
//   line-height: 2.6rem;
// `

const FooterTag = () => {
  const user = useCurrentUser()
  // A user's quote waits for mount: the server renders every page without its user, and the first
  // render in the browser must match it even when the user is already there (the device's offline
  // snapshot hands it over before hydration). A pick during render would differ between the two
  // anyway, and changed on every re-render.
  const [footerTag, setFooterTag] = useState<typeof sheepQuotes[number] | null>(null)
  useEffect(() => {
    setFooterTag(sheepQuotes[Math.floor(Math.random() * sheepQuotes.length)] ?? null)
  }, [])
  return (
    <Fragment>
      {user && footerTag ? (
        <Box>
          <Typography
            variant="body1"
            color="white"
            fontStyle="italic"
            className="text-center my-8 mx-auto sm:my-12"
          >
            {footerTag.quote}
            <br />
            {footerTag.source}
          </Typography>
        </Box>
      ) : (
        <Typography
          variant="body1"
          color="white"
          fontStyle="italic"
          className="text-center my-8 mx-auto sm:my-12"
        >
          Long time no sleep?™
        </Typography>
      )}
    </Fragment>
  )
}

// the pages the stripe links to, in its order ("Contact" is a mail address, not a page)
const LINKS: { link: FooterLink; href: RouteUrlObject; label: string }[] = [
  { link: "home", href: Routes.Home(), label: "Home" },
  { link: "blog", href: Routes.BlogPage(), label: "Blog" },
  { link: "faq", href: Routes.FaqPage(), label: "FAQ" },
  { link: "privacy", href: Routes.PrivacyPolicyPage(), label: "Privacy policy" },
  { link: "terms", href: Routes.TermsOfServicePage(), label: "Terms of service" },
]

// The stripe: the site's pages with a slash between them, and the copyright line. The link of
// the page being shown has the colour of the stripe's own words instead of a link's red
// (maintainer, 2026-12-19: logged out, this stripe is all the navigation there is), and that is
// all that marks it; `data-here` names it. Each link is one unbreakable piece, so a line wraps
// between links.
//
// A component of its own on purpose: it reads the router and the year, and `Footer` must not
// render again for either. The quote's Suspense boundary is Footer's child and is still waiting
// for who is logged in while the page hydrates: when its parent renders again meanwhile, React
// throws the boundary's server-rendered markup away and reports it ("This Suspense boundary
// received an update before it finished hydrating").
function FooterStripe() {
  const year = useCopyrightYear()
  const router = useRouter()
  const here = activeFooterLink(router.pathname)
  return (
    <Box className="footer-stripe">
      {LINKS.map(({ link, href, label }) => (
        <Fragment key={link}>
          <span className="whitespace-nowrap">
            <Link
              href={href}
              className={here === link ? "text-inherit" : undefined}
              data-here={here === link ? "" : undefined}
              aria-current={router.pathname === href.pathname ? "page" : undefined}
            >
              {label}
            </Link>
          </span>
          {" / "}
        </Fragment>
      ))}
      <Link href="mailto:meh@dreamingsheep.net">Contact</Link>{" "}
      <span className="whitespace-nowrap">{copyrightLine(year)}</span>
    </Box>
  )
}

// Under the stripe, on every page and for everyone: how much of what the site costs a month its
// patrons cover, as a plain progress bar, and the way to the Patreon post (maintainer,
// 2026-12-22). The numbers: src/core/sustainability.ts. No state, like the stripe's neighbours.
function SustainabilityBar() {
  const line = sustainabilityLine(MONTHLY_PATRONS_USD, MONTHLY_COSTS_USD)
  return (
    <Box className="mx-auto mt-8 mb-4 max-w-2xl px-4" data-sustainability>
      <progress
        className="sustainability-bar"
        value={Math.min(MONTHLY_PATRONS_USD, MONTHLY_COSTS_USD)}
        max={MONTHLY_COSTS_USD}
        aria-label={line}
      />
      <Typography variant="body2" color="white" className="mt-2">
        {line}{" "}
        <Link
          href={Routes.ArticlePageSupportUsOnPatreon()}
          className="text-white font-bold whitespace-nowrap"
        >
          Support us on Patreon
        </Link>
      </Typography>
    </Box>
  )
}

export function Footer() {
  return (
    <Container className="text-center relative">
      {/* <Box sx={{ position: "absolute", width: "5rem", margin: "1rem" }}>
        <Image src={arrowReadMore} alt="scroll to read more" />
      </Box> */}

      <Suspense
        fallback={
          <Typography
            variant="body1"
            color="white"
            fontStyle="italic"
            className="text-center my-8 mx-auto sm:my-12"
          >
            Long time no sleep?™
          </Typography>
        }
      >
        <FooterTag />
      </Suspense>

      <FooterStripe />
      <SustainabilityBar />
    </Container>
  )
}

export default Footer
