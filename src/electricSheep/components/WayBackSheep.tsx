import { useEffect, useState } from "react"
import { useSession } from "src/auth/client"
import { SheepSays } from "src/electricSheep/components/SheepSays"
import { TipLine } from "src/electricSheep/components/TipSheep"
import { ERROR_SHEEP } from "src/electricSheep/copy"

// The sheep of an error page, under its card: one hardcoded line with the way back (the home
// page, the FAQ and the blog; logged in, the journal and Search). Not clickable, no tips, no chat
// box, nothing sent anywhere, and no query: it also stands in the app's error boundary, where
// whatever failed must not be asked again. Who is logged in is read from the session cookie's
// store, after mount: the page is rendered on the server without anybody.
export function WayBackSheep({ kind }: { kind: keyof typeof ERROR_SHEEP }) {
  const session = useSession()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const line = ERROR_SHEEP[kind]
  return (
    <SheepSays>
      <TipLine tip={mounted && session.userId ? line.loggedIn : line.loggedOut} />
    </SheepSays>
  )
}

export default WayBackSheep
