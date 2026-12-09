import { useCallback, useEffect, useRef, useState } from "react"
import {
  onLoad,
  sheepStandsAt,
  teaserOn,
  toggledTeaser,
  type TeaserState,
} from "src/electricSheep/sheepPlacement"

export interface SheepCardProps {
  hasSheep: boolean // the electric sheep stands on this card
  onCalled: (id: number) => void // this card's bubble opened
  lastOpened: number | null // the card whose bubble opened last: only its bubble stays open
  openOnLoad: string | null // the load this card opens its saved interpretation for
  teaser: boolean | null // null: not the sheep's card; true: the teaser shows; false: folded
  onToggleTeaser: () => void // the sheep's click on a card with nothing of its own to show
}

// One sheep per list: where it stands, and what a freshly loaded day or page opens (online only,
// on every width): the bottom-most saved interpretation, or the teaser on the resting card. Decided
// once per load key: a refetch (an edit, an ask, a delete, a new dream) keeps the key, so nothing
// opens again and a teaser that went away stays away (going offline sends it away too: the
// connection coming back is not a fresh load). Without a key (search results) nothing is decided:
// the sheep rests on the second-to-last card, as it always did. Wherever it stands, its click
// folds the teaser out and back when its card has nothing of its own to show (teaserOn).
export function useSheepPlacement({
  cards,
  optedIn,
  online,
  loadKey,
}: {
  cards: { id: number; hasReading: boolean }[] // the cards the sheep may stand on, in order
  optedIn: boolean // the user's electric sheep flag
  online: boolean
  loadKey?: string // set only while the rows are this load's own (not keepPreviousData's)
}): (id: number) => SheepCardProps {
  const [calledTo, setCalledTo] = useState<number | null>(null)
  const [teaser, setTeaser] = useState<TeaserState | null>(null)
  const [openAt, setOpenAt] = useState<{ at: number; key: string } | null>(null)
  const decidedFor = useRef<string | null>(null)

  useEffect(() => {
    if (!loadKey || loadKey === decidedFor.current) return
    decidedFor.current = loadKey
    setTeaser(null)
    setOpenAt(null)
    // offline the sheep is away (phones open the same as desktop: the bubble is inline there too)
    if (!online) return
    const decision = onLoad(cards, optedIn)
    if (!decision) return
    setCalledTo(decision.sheepAt)
    if (decision.open === "reading") setOpenAt({ at: decision.sheepAt, key: loadKey })
    else setTeaser({ at: decision.sheepAt, shown: true })
    // decided once per key, on the rows the key arrived with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadKey])

  // offline the sheep is away, the teaser included (its bubble would show without a sheep)
  useEffect(() => {
    if (!online) setTeaser(null)
  }, [online])

  const onCalled = useCallback((id: number) => {
    setCalledTo(id)
    setTeaser(null)
  }, [])
  const toggleTeaser = useCallback((id: number) => {
    setTeaser((current) => toggledTeaser(id, current))
    // the sheep stays with its teaser, whatever the list does next (a refetch, a deleted card)
    setCalledTo(id)
  }, [])

  const ids = cards.map((card) => card.id)
  // opted in, the sheep follows the bubble opened last; not opted in, it only comes with a teaser
  const sheepAt = !online
    ? null
    : optedIn
    ? sheepStandsAt(ids, calledTo)
    : teaser && ids.includes(teaser.at)
    ? teaser.at
    : null

  return (id) => ({
    hasSheep: sheepAt === id,
    onCalled,
    lastOpened: calledTo,
    openOnLoad: openAt?.at === id ? openAt.key : null,
    teaser: teaserOn(id, sheepAt, teaser),
    onToggleTeaser: () => toggleTeaser(id),
  })
}
