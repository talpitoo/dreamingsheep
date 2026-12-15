import Link from "next/link"
import { useEffect, useState, type ReactNode } from "react"
import { useSession } from "src/auth/client"
import type { RouteUrlObject } from "src/routes"

// A link that only someone logged in gets, for a public page that names a private one (a blog post
// that says "Settings"): a visitor reads the same words as plain text, because a public page never
// links a visitor to Settings. The server renders the plain words (a public page knows nobody), and
// so does the browser's first render, or the page would fail hydration: the link comes after mount.
export function LinkWhenLoggedIn({
  href,
  children,
}: {
  href: RouteUrlObject
  children: ReactNode
}) {
  const session = useSession()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted || session.userId === null) return <>{children}</>
  return <Link href={href}>{children}</Link>
}
