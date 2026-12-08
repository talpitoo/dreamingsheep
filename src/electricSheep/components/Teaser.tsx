import Link from "next/link"
import { Fragment } from "react"
import TextsmsOutlinedIcon from "@mui/icons-material/TextsmsOutlined"
import { Routes } from "src/routes"
import { TEASER_COPY } from "src/electricSheep/copy"

function AroundSettings({ copy }: { copy: { before: string; after: string } }) {
  return (
    <Fragment>
      {copy.before}
      <Link href={Routes.SettingsPage()}>Settings</Link>
      {copy.after}
    </Fragment>
  )
}

// Before the opt-in: Settings, where it is switched on, and the Privacy Policy, which says what
// is sent and why it is 18+
function OptIn() {
  const copy = TEASER_COPY.optIn
  return (
    <Fragment>
      {copy.before}
      <Link href={Routes.SettingsPage()}>Settings</Link>
      {copy.middle}
      <Link href={Routes.PrivacyPolicyPage()}>Privacy Policy</Link>
      {copy.after}
    </Fragment>
  )
}

// What the resting card's bubble says on load when nothing is interpreted yet: a pointer at the
// card's own (outlined) speech bubble button, or, before the opt-in, at Settings. On a page of
// built-in symbols (someone without a single symbol of their own) it explains those instead,
// opted in or not. Hardcoded, shown on logged-in pages only.
export function Teaser({
  kind,
  optedIn,
}: {
  kind: "dream" | "symbol" | "builtInSymbol"
  optedIn: boolean
}) {
  if (kind === "builtInSymbol") return <AroundSettings copy={TEASER_COPY.builtIn} />
  if (!optedIn) return <OptIn />
  const copy = TEASER_COPY[kind]
  return (
    <Fragment>
      {copy.before}
      <TextsmsOutlinedIcon
        color="primary"
        fontSize="inherit"
        titleAccess={TEASER_COPY.iconName}
        className="text-lg align-text-bottom"
      />
      {copy.after}
    </Fragment>
  )
}

export default Teaser
