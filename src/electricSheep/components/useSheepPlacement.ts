import { useCallback, useEffect, useRef, useState } from "react"
import { useMediaQuery } from "@mui/material"
import { useTheme } from "@mui/material/styles"
import { onLoad, sheepStandsAt } from "src/electricSheep/sheepPlacement"

export interface SheepCardProps {
  hasSheep: boolean // the electric sheep stands on this card
  onCalled: (id: number) => void // this card's bubble opened
  lastOpened: number | null // the card whose bubble opened last: only its bubble stays open
  openOnLoad: string | null // the load this card opens its saved interpretation for
  teaser: boolean | null // null: not the teaser's card; true: the teaser shows; false: folded
  onToggleTeaser: () => void // the sheep's click on the teaser's card
}

// One sheep per list: where it stands, and what a freshly loaded day or page opens (desktop and
// online only): the bottom-most saved interpretation, or the teaser on the resting card. Decided
// once per load key: a refetch (an edit, an ask, a delete, a new dream) keeps the key, so nothing
// opens again and a teaser that went away stays away. Without a key (search results) nothing is
// decided: the sheep rests on the second-to-last card, as it always did.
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
  const theme = useTheme()
  // noSsr: the lists only render client-side, resolve the breakpoint on the first render
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true })
  const [calledTo, setCalledTo] = useState<number | null>(null)
  const [teaser, setTeaser] = useState<{ at: number; shown: boolean } | null>(null)
  const [openAt, setOpenAt] = useState<{ at: number; key: string } | null>(null)
  const decidedFor = useRef<string | null>(null)

  useEffect(() => {
    if (!loadKey || loadKey === decidedFor.current) return
    decidedFor.current = loadKey
    setTeaser(null)
    setOpenAt(null)
    // phones: nothing opens on load (the bubble is a dialog there); offline the sheep is away
    if (!isDesktop || !online) return
    const decision = onLoad(cards, optedIn)
    if (!decision) return
    setCalledTo(decision.sheepAt)
    if (decision.open === "reading") setOpenAt({ at: decision.sheepAt, key: loadKey })
    else setTeaser({ at: decision.sheepAt, shown: true })
    // decided once per key, on the rows the key arrived with
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadKey])

  const onCalled = useCallback((id: number) => {
    setCalledTo(id)
    setTeaser(null)
  }, [])
  const onToggleTeaser = useCallback(() => {
    setTeaser((current) => current && { ...current, shown: !current.shown })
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
    teaser: teaser?.at === id ? teaser.shown : null,
    onToggleTeaser,
  })
}
