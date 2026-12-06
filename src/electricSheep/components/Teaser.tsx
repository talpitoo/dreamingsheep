import Link from "next/link"
import { Fragment } from "react"
import TextsmsOutlinedIcon from "@mui/icons-material/TextsmsOutlined"
import { Routes } from "src/routes"
import { TEASER_COPY } from "src/electricSheep/copy"

// What the resting card's bubble says on load when nothing is interpreted yet: a pointer at the
// card's own (outlined) speech bubble button, or, before the opt-in, at Settings. Hardcoded, shown
// on logged-in pages only.
export function Teaser({ kind, optedIn }: { kind: "dream" | "symbol"; optedIn: boolean }) {
  if (!optedIn)
    return (
      <Fragment>
        {TEASER_COPY.optIn.before}
        <Link href={Routes.SettingsPage()}>Settings</Link>
        {TEASER_COPY.optIn.after}
      </Fragment>
    )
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
