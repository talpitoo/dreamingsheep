import Link from "next/link"
import { Fragment } from "react"
import { Typography } from "@mui/material"
import { Routes } from "src/routes"
import { WELCOME_SHEEP } from "src/electricSheep/copy"

const PAGES = {
  symbols: Routes.SymbolsPage(),
  settings: Routes.SettingsPage(),
  faq: Routes.FaqPage(),
  blog: Routes.BlogPage(),
}

// What the dreams page's sheep says first to an empty journal: a welcome with links to look
// around. Hardcoded, nothing is sent anywhere. A click on the sheep moves on to the tips.
export function WelcomeLine() {
  return (
    <Typography variant="body2">
      {WELCOME_SHEEP.map((part, index) =>
        typeof part === "string" ? (
          <Fragment key={index}>{part}</Fragment>
        ) : (
          <Link key={index} href={PAGES[part.to]}>
            {part.link}
          </Link>
        )
      )}
    </Typography>
  )
}

export default WelcomeLine
