import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import Router, { useRouter } from "next/router"
import { Typography } from "@mui/material"
import { useQuery } from "src/core/rpc-client"
import { useSession } from "src/auth/client"
import { useOnlineStatus } from "src/core/offline/onlineStatus"
import { leadsHere, linkedCardId } from "src/core/cardLink"
import { findCard, type CardPage } from "src/core/cards"
import { getCurrentUser } from "src/users/client"
import { SheepSays } from "src/electricSheep/components/SheepSays"
import { sheepTalk } from "src/electricSheep/components/SheepThread"
import { SpeechBubbleIcon } from "src/electricSheep/components/SpeechBubbleIcon"
import { useCopilot } from "src/electricSheep/components/useCopilot"
import { leavesThisTab } from "src/electricSheep/components/leavesThisTab"
import type { SheepGap } from "src/electricSheep/components/sheepLayout"
import {
  carriedTo,
  nextTip,
  tipPool,
  type CarriedTip,
  type Tip,
  type TipContext,
} from "src/electricSheep/tips"

// Who gets the tour: someone logged in and online, once the page has mounted and their settings
// are known. Never on the server and never on the first client render: the public pages are
// server-rendered without a user, and the offline snapshot can restore one before hydration.
// It asks for the user without suspending (a sheep must not blank a public page while it loads).
export function useTour(enabled = true): TipContext | null {
  const session = useSession()
  const online = useOnlineStatus()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const asked = enabled && mounted && online && session.userId !== null
  const [user] = useQuery(getCurrentUser, null, {
    suspense: false,
    enabled: asked,
    notifyOnChangeProps: ["data"],
  })
  const optedIn = !!user?.electricSheep
  const advancedCharting = !!user?.advancedCharting
  const trackSleepingTime = !!user?.trackSleepingTime
  const known = asked && !!user
  return useMemo(
    () => (known ? { optedIn, advancedCharting, trackSleepingTime } : null),
    [known, optedIn, advancedCharting, trackSleepingTime]
  )
}

// The card a link moved the sheep to (`?id=`), for someone on the tour: on the hand-written pages
// the sheep then leaves its usual spot and stands under that card. Logged-out visitors keep the
// page as the server renders it, a linked card or not.
export function useSheepMoved(isCard: (id: string) => boolean, enabled = true): string | null {
  const router = useRouter()
  const id = router.isReady ? linkedCardId(router.query) : null
  const named = enabled && id !== null && isCard(id)
  const tour = useTour(named)
  return tour && named ? id : null
}

// never the same tip twice in a row, from one page to the next either: the first tip of a page
// is not the last one of the page before
let lastTip: Tip | null = null
// The tip whose own link was just followed: the sheep of the page it leads to says it first
// (maintainer, 2026-12-11: "for every page jump show the last tip which lead there"). Hardcoded
// words, nothing of anybody's: it only has to be dropped where it does not belong.
let carried: CarriedTip | null = null

// One line of the sheep's own, as its bubble's one paragraph (a tip, the welcome, what a card of
// Settings is for): words, links, the card button's icon where it is named, and the journal's own
// icons right after the words they belong to (decoration: the word is there to be read). A link
// that leads to where the reader already is shows as plain words (maintainer, 2026-12-11: a tip
// about the Stats page, on the Stats page). `tour`: a tip of the tour, which goes along with its
// own link.
export function TipLine({ tip, tour = false }: { tip: Tip; tour?: boolean }) {
  const router = useRouter()
  return (
    <Typography variant="body2">
      {tip.map((part, index) =>
        typeof part === "string" ? (
          <Fragment key={index}>{part}</Fragment>
        ) : "link" in part ? (
          leadsHere(part.href, router.pathname, router.query) ? (
            <Fragment key={index}>{part.link}</Fragment>
          ) : (
            <Link
              key={index}
              href={part.href}
              onClick={(event) => {
                if (tour && leavesThisTab(event)) carried = { tip, to: part.href.pathname }
              }}
            >
              {part.link}
            </Link>
          )
        ) : "icon" in part ? (
          <SpeechBubbleIcon key={index} />
        ) : (
          <span key={index} aria-hidden data-tip-glyph className={`lucidicon-${part.glyph} ml-1`} />
        )
      )}
    </Typography>
  )
}

// The tips of whoever is on the tour, one at a time: `tip` is null until one is asked for
export function useTips(tour: TipContext | null): {
  tip: Tip | null
  next: () => void
  clear: () => void // back to no tip: the next one asked for is a new one
} {
  const pool = useMemo(() => (tour ? tipPool(tour) : []), [tour])
  const [tip, setTip] = useState<Tip | null>(null)
  // what this sheep shows: its next tip is another one, whatever a second sheep of the page
  // picked in between (an empty list's own, which has no card to say it on)
  const shown = useRef<Tip | null>(null)
  const next = useCallback(() => {
    if (pool.length === 0) return
    // the tip that led here, once; on any other page it is nobody's
    const led = carriedTo(carried, Router.pathname)
    carried = null
    lastTip = led ?? nextTip(pool, shown.current ?? lastTip, Math.random())
    shown.current = lastTip
    setTip(lastTip)
  }, [pool])
  const clear = useCallback(() => {
    shown.current = null
    setTip(null)
  }, [])
  return { tip, next, clear }
}

export interface TipSheepProps {
  // The line that belongs to this spot (the FAQ's, the end of the Privacy Policy, Stats' line
  // about the charts in view): shown first, and all a logged-out visitor sees. Without one the
  // sheep starts with a tip, and a logged-out visitor sees no sheep here.
  first?: ReactNode
  firstKey?: string // names `first` where it changes over time (Stats): a new one shows again
  // This spot says its own line and never a tip (Settings: what the card above is for). The
  // sheep is then not clickable: there is no next tip to show.
  fixed?: boolean
  gap?: SheepGap
  shifted?: boolean // what it stands on is 16px wider than the column (an expanded card)
  className?: string
}

// The sheep outside lists: standing on (or hanging from) what is right above, its bubble always
// open. For someone on the tour a click on the sheep shows the next tip; nothing folds. Opted in,
// the bubble has the chat box too, and holds the conversation while there is one (the sheep is
// not clickable then: there is no tip to turn). For everyone else it is the hardcoded sheep it
// always was: the same markup, not clickable.
export function TipSheep({ first, firstKey, fixed, gap = 16, shifted, className }: TipSheepProps) {
  const tour = useTour()
  const { tip, next, clear } = useTips(tour)
  const copilot = useCopilot(tour)
  const [showFirst, setShowFirst] = useState(true)
  const hasFirst = first !== undefined && first !== null

  // the spot's own line comes back whenever it changes, and the tip that was showing is done
  // with: the next stretch without a line of its own (plenty of dreams on Stats) gets a new one
  useEffect(() => {
    setShowFirst(true)
    clear()
  }, [firstKey, clear])
  // with no line of its own (or once that line is gone) the sheep starts with a tip
  useEffect(() => {
    if (tour && !hasFirst && !fixed && tip === null) next()
  }, [tour, hasFirst, fixed, tip, next])

  if (!tour) {
    return hasFirst ? (
      <SheepSays gap={gap} className={className}>
        {first}
      </SheepSays>
    ) : null
  }
  const own = hasFirst && (showFirst || !!fixed)
  if (!copilot.talking && !own && tip === null) return null // a tip is on its way
  const talk = sheepTalk(copilot, own ? first : tip && <TipLine tip={tip} tour />, "says")
  return (
    <SheepSays
      tip
      kind={talk.kind}
      footer={talk.footer}
      gap={gap}
      shifted={shifted}
      className={className}
      onSheepClick={
        copilot.talking || fixed
          ? undefined
          : () => {
              setShowFirst(false)
              next()
            }
      }
    >
      {talk.children}
    </SheepSays>
  )
}

// A sheep in its usual spot on a page whose cards can be linked: gone from there while a link has
// moved it to one of them (that card then shows it, see LinkedCard). A component of its own on
// purpose: whether it was moved is only known after mount, and a page that updated itself for
// that would re-render the parts of it that are still being hydrated (React then drops the
// server's HTML there and logs an error). Here only the sheep updates.
export function MovableSheep({
  isCard,
  ...props
}: { isCard: (id: string) => boolean } & TipSheepProps) {
  const moved = useSheepMoved(isCard)
  return moved ? null : <TipSheep {...props} />
}

// The sheep of a hand-written page (the FAQ, the Privacy Policy, the Terms of Service)
export function PageSheep({ page, ...props }: { page: CardPage } & TipSheepProps) {
  return <MovableSheep isCard={(id) => !!findCard(page, id)} {...props} />
}

export default TipSheep
