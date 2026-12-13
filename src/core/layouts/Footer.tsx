import Link from "next/link"
import { Routes } from "src/routes"
import React, { Fragment, Suspense, useEffect, useState } from "react"
import { Typography, Container, Box } from "@mui/material"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import { sheepQuotes } from "src/core/constants/quotes"
import { copyrightLine, useCopyrightYear } from "src/core/copyright"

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

export function Footer() {
  const year = useCopyrightYear()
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

      <Box className="footer-stripe">
        <Link href="/">Home</Link> |{" "}
        <Link href={Routes.BlogPage()} passHref={true}>
          Blog
        </Link>{" "}
        |{" "}
        <Link href={Routes.FaqPage()} passHref={true}>
          FAQ
        </Link>{" "}
        |{" "}
        <span className="whitespace-nowrap">
          <Link href={Routes.PrivacyPolicyPage()} passHref={true}>
            Privacy policy
          </Link>
        </span>{" "}
        |{" "}
        <span className="whitespace-nowrap">
          <Link href={Routes.TermsOfServicePage()} passHref={true}>
            Terms of service
          </Link>
        </span>{" "}
        | <Link href="mailto:meh@dreamingsheep.net">Contact</Link>{" "}
        <span className="whitespace-nowrap">{copyrightLine(year)}</span>
      </Box>
    </Container>
  )
}

export default Footer
