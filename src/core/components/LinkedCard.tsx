import { Fragment, type ReactNode } from "react"
import { Card } from "@mui/material"
import { EXPANDED } from "src/core/cardLink"
import { useLinkedCard } from "src/core/hooks/useLinkedCard"
import { TipSheep, useTour } from "src/electricSheep/components/TipSheep"
import type { SheepGap } from "src/electricSheep/components/sheepLayout"
import classnames from "src/utils/classnames"

export interface LinkedCardProps {
  id: string // the card's slug: `src/core/cards.ts`, or a post's slug on the blog index
  className?: string
  // how the sheep stands under this card when a link moves it here: the gap the card leaves
  // below itself, and the sheep's own spacing. The default suits a card with `mb-4`.
  // `says` is the one line it has there instead of the tour's tips (Settings: what the card is for)
  sheep?: { gap: SheepGap; className?: string; says?: ReactNode }
  children: ReactNode
}

// A card of a hand-written page that a link can lead to (`/<page>?id=<slug>`): it scrolls into
// view and takes the expanded state, the width of a card in edit mode, for as long as the address
// names it. For logged-out visitors too: these are public pages, and a link is a link. For
// someone on the sheep's tour the sheep comes along: it stands under the linked card, with a tip
// (or with the card's own line, where the page gives it one).
export function LinkedCard({
  id,
  className,
  sheep = { gap: 16, className: "mb-4" },
  children,
}: LinkedCardProps) {
  const link = useLinkedCard(id)
  const tour = useTour(link.linked)
  return (
    <Fragment>
      <Card
        ref={link.ref}
        data-card-id={id}
        data-card-expanded={link.linked ? "" : undefined}
        className={classnames("transition-margin", link.linked && EXPANDED, className)}
      >
        {children}
      </Card>
      {link.linked && tour && (
        <TipSheep
          gap={sheep.gap}
          shifted
          className={sheep.className}
          first={sheep.says}
          fixed={sheep.says !== undefined}
        />
      )}
    </Fragment>
  )
}

export default LinkedCard
