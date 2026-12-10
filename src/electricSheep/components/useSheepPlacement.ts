import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/router"
import { linkedCardId } from "src/core/cardLink"
import { sheepCard } from "src/electricSheep/sheepPlacement"
import { useTips, useTour } from "src/electricSheep/components/TipSheep"
import type { Tip } from "src/electricSheep/tips"

export interface SheepCardProps {
  hasSheep: boolean // the electric sheep stands on this card
  // What the sheep's bubble says while the card has nothing of its own open: a tip of the tour.
  // null on every other card, and until the first tip is picked.
  tip: Tip | null
  onNextTip: () => void // the sheep's click while a tip shows
  onCalled: (id: number) => void // this card's bubble opened
  onClosed: (id: number) => void // …and closed again
  lastOpened: number | null // the card whose bubble opened last: only its bubble stays open
}

// One sheep per list, for everyone on the tour (logged in and online, opted in or not): on the
// card it is talking about, else on the linked card, else at rest on the second-to-last one
// (sheepCard). Its bubble is always open: the card's own answer while there is one, otherwise a
// tip, and a click on the sheep shows the next tip. Offline there is no sheep.
export function useSheepPlacement({
  cards,
}: {
  cards: number[] // the cards of the page, in order
}): (id: number) => SheepCardProps {
  const router = useRouter()
  const tour = useTour()
  const { tip, next } = useTips(tour)
  const [talkingAt, setTalkingAt] = useState<number | null>(null)
  const [lastOpened, setLastOpened] = useState<number | null>(null)

  // the first tip, once it is known who is asking and there is a card to say it on (an empty
  // list's sheep is not this one: TipSheep, on the card that says the list is empty)
  const hasCards = cards.length > 0
  useEffect(() => {
    if (tour && hasCards && tip === null) next()
  }, [tour, hasCards, tip, next])

  const onCalled = useCallback((id: number) => {
    setTalkingAt(id)
    setLastOpened(id)
  }, [])
  const onClosed = useCallback((id: number) => {
    setTalkingAt((current) => (current === id ? null : current))
  }, [])

  const named = router.isReady ? linkedCardId(router.query) : null
  const sheepAt = tour ? sheepCard(cards, talkingAt, named === null ? null : Number(named)) : null

  return (id) => ({
    hasSheep: sheepAt === id,
    tip: sheepAt === id ? tip : null,
    onNextTip: next,
    onCalled,
    onClosed,
    lastOpened,
  })
}
