import type { ReactNode } from "react"
import { Card } from "@mui/material"
import { EXPANDED } from "src/core/cardLink"
import { useLinkedCard } from "src/core/hooks/useLinkedCard"
import classnames from "src/utils/classnames"

export interface LinkedCardProps {
  id: string // the card's slug: `src/core/cards.ts`, or a post's slug on the blog index
  className?: string
  children: ReactNode
}

// A card of a hand-written page that a link can lead to (`/<page>?id=<slug>`): it scrolls into
// view and takes the expanded state, the width of a card in edit mode, for as long as the address
// names it. For logged-out visitors too: these are public pages, and a link is a link.
export function LinkedCard({ id, className, children }: LinkedCardProps) {
  const link = useLinkedCard(id)
  return (
    <Card
      ref={link.ref}
      data-card-id={id}
      data-card-expanded={link.linked ? "" : undefined}
      className={classnames("transition-margin", link.linked && EXPANDED, className)}
    >
      {children}
    </Card>
  )
}

export default LinkedCard
