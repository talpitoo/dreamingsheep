import Link from "next/link"
import { Fragment } from "react"
import { Typography } from "@mui/material"
import { Routes } from "src/routes"
import { WELCOME_SHEEP } from "src/electricSheep/copy"
import { SheepSays } from "src/electricSheep/components/SheepSays"

const PAGES = {
  symbols: Routes.SymbolsPage(),
  settings: Routes.SettingsPage(),
  faq: Routes.FaqPage(),
  blog: Routes.BlogPage(),
}

// The dreams page's sheep for an empty journal: a welcome with links to look around, on the "no
// dreams" card (16px under it, the caller's margin). Hardcoded, nothing is sent anywhere.
export function WelcomeSheep() {
  return (
    <SheepSays gap={16} className="mt-4">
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
    </SheepSays>
  )
}

export default WelcomeSheep
