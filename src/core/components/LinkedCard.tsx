import { Fragment, type ReactNode } from "react"
import { useRouter } from "next/router"
import { Card } from "@mui/material"
import { EXPANDED, linkedCardId } from "src/core/cardLink"
import { useLinkedCard } from "src/core/hooks/useLinkedCard"
import { useFilteredOut } from "src/core/components/CardFilter"
import { TipSheep, useTour } from "src/electricSheep/components/TipSheep"
import type { SheepGap } from "src/electricSheep/components/sheepLayout"
import { cardSheep } from "src/electricSheep/sheepPlacement"
import { usePageView } from "src/electricSheep/pageView"
import classnames from "src/utils/classnames"

export interface LinkedCardProps {
  id: string // the card's slug: `src/core/cards.ts`, or a post's slug on the blog index
  className?: string
  // how the sheep stands under this card when a link moves it here: the gap the card leaves
  // below itself, and the sheep's own spacing. The default suits a card with `mb-4`.
  // `says` is the one line it has there instead of the tour's tips (Settings: what the card is for)
  sheep?: { gap: SheepGap; className?: string; says?: ReactNode }
  // The sheep's usual spot on the page is under this card (the FAQ's card about it, the end of
  // the Privacy Policy, a post of the blog index): it stands there until a link moves it to
  // another card of the page. `isCard` tells that page's cards by their slugs. `first` is the
  // line written for the spot: shown first, and all a logged-out visitor sees (without one they
  // see no sheep here). `className` is the resting sheep's own spacing.
  rests?: { isCard: (id: string) => boolean; first?: ReactNode; className?: string }
  children: ReactNode
}

// A card of a hand-written page that a link can lead to (`/<page>?id=<slug>`): it scrolls into
// view and takes the expanded state, the width of a card in edit mode, for as long as the address
// names it. For logged-out visitors too: these are public pages, and a link is a link. For
// someone on the sheep's tour the sheep comes along: it stands under the linked card, with a tip
// (or with the card's own line, where the page gives it one).
//
// The card the sheep stands under is in the expanded state as well, linked or not (maintainer,
// 2026-12-11: a card with the sheep on it is the wide one on every page, as in a list): so is
// the page's `rests` card while the sheep is in its usual spot. Still grey: these cards have no
// edit mode. Who is on the tour is only known after mount, so a card that has to know (a linked
// one, the sheep's spot) renders once more then: the card alone, not the page around it, whose
// other parts may still be hydrating.
export function LinkedCard({
  id,
  className,
  sheep = { gap: 16, className: "mb-4" },
  rests,
  children,
}: LinkedCardProps) {
  const router = useRouter()
  const link = useLinkedCard(id)
  const tour = useTour(link.linked || rests !== undefined)
  const named = router.isReady ? linkedCardId(router.query) : null
  const {
    brought,
    rests: resting,
    wide,
  } = cardSheep({
    linked: link.linked,
    elsewhere: !!rests && named !== null && !link.linked && rests.isCard(named),
    spot: rests !== undefined,
    tour: tour !== null,
    line: rests?.first !== undefined && rests.first !== null,
  })
  // What a typed message says of where the sheep stands (pageView.ts): the slug of this card
  // while the sheep is under it, and whether a link brought it. The page's own text, nothing of
  // the journal: the server knows the card's words already.
  usePageView("site", brought || resting ? { site: { id, linked: brought } } : null)
  // the FAQ's box (CardFilter): a card without the words typed goes, and the sheep under it with
  // it. Elsewhere there is no box and a card never goes
  const filteredOut = useFilteredOut(id, link.ref)
  return (
    <Fragment>
      <Card
        ref={link.ref}
        data-card-id={id}
        data-card-expanded={wide ? "" : undefined}
        data-filtered-out={filteredOut ? "" : undefined}
        className={classnames(
          "transition-margin",
          wide && EXPANDED,
          className,
          filteredOut && "hidden"
        )}
      >
        {children}
      </Card>
      {brought && !filteredOut && (
        <TipSheep
          gap={sheep.gap}
          shifted
          className={sheep.className}
          first={sheep.says}
          fixed={sheep.says !== undefined}
        />
      )}
      {/* in its usual spot. A logged-out visitor's never leaves it: their page stays as the
          server renders it, a linked card or not */}
      {resting && !filteredOut && (
        <TipSheep shifted className={rests?.className} first={rests?.first} />
      )}
    </Fragment>
  )
}

export default LinkedCard
