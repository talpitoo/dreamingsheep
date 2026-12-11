import { useEffect } from "react"
import { useRouter } from "next/router"
import { linkedCardId } from "src/core/cardLink"
import { MAX_VIEW_CARDS, type About } from "src/electricSheep/conversation"
import { usePageView } from "src/electricSheep/pageView"
import { foldsWithoutLink, sheepCard } from "src/electricSheep/sheepPlacement"
import { useTips, useTour } from "src/electricSheep/components/TipSheep"
import { useCopilot, type Copilot } from "src/electricSheep/components/useCopilot"
import type { Tip } from "src/electricSheep/tips"

export interface SheepCardProps {
  // The electric sheep stands on this card, which is then shown expanded: as wide as a card in
  // edit mode, with everything a resting card cuts or leaves out
  hasSheep: boolean
  // Taking this card's name out of the address ("less") would fold it: false where the sheep
  // stays on it anyway (its conversation's card, its resting place), so "less" is not offered
  folds: boolean
  // What the sheep's bubble says while nothing is said to it: a tip of the tour. null on every
  // other card, and until the first tip is picked.
  tip: Tip | null
  // the sheep's click: the next tip, while a tip shows; nothing while it talks (never a way to ask)
  onSheepClick: (() => void) | undefined
  copilot: Copilot // the tab's conversation: the same one for every card
  asking: boolean // the answer on its way is about this card
  onAsk: () => void // this card's speech bubble button: a new conversation about it
}

// One sheep per list, for everyone on the tour (logged in and online, opted in or not): on the
// card the conversation is about, else on the linked card, else at rest on the second-to-last one
// (sheepCard). Its card is the expanded one, and its bubble is always open: the conversation
// while there is one, otherwise a tip, and a click on the sheep shows the next tip. Offline there
// is no sheep, and only a linked card is expanded.
export function useSheepPlacement({
  cards,
  kind,
}: {
  cards: number[] // the cards of the page, in order
  kind: About["kind"] // what they are: a conversation about a dream is no symbol's
}): (id: number) => SheepCardProps {
  const router = useRouter()
  const tour = useTour()
  const { tip, next } = useTips(tour)
  const copilot = useCopilot(tour)

  // the first tip, once it is known who is asking and there is a card to say it on (an empty
  // list's sheep is not this one: TipSheep, on the card that says the list is empty)
  const hasCards = cards.length > 0
  useEffect(() => {
    if (tour && hasCards && tip === null) next()
  }, [tour, hasCards, tip, next])

  const { talking, startAbout } = copilot
  const { about, pending } = copilot.conversation
  // the card a button started the conversation about, for as long as it lasts: the sheep is there
  // from the click, not from the answer
  const talkingAbout = talking && about?.kind === kind ? about.id : null
  const named = router.isReady ? linkedCardId(router.query) : null
  const sheepAt = tour
    ? sheepCard(cards, talkingAbout, named === null ? null : Number(named))
    : null

  // What a typed message takes along of this list (pageView.ts): which cards are on screen and
  // the one the sheep stands on, expanded in front of whoever types. By id only: the server
  // reads the rows. Nothing while there is no sheep (offline, logged out, not known yet).
  const inView = cards.slice(0, MAX_VIEW_CARDS)
  usePageView(
    "cards",
    tour
      ? {
          card: sheepAt === null ? null : { kind, id: sheepAt },
          ...(kind === "dream" ? { dreams: inView } : { symbols: inView }),
        }
      : null
  )

  return (id) => ({
    hasSheep: sheepAt === id,
    folds: !tour || foldsWithoutLink(cards, talkingAbout, id),
    tip: sheepAt === id ? tip : null,
    onSheepClick: talking ? undefined : next,
    copilot,
    asking: pending && talkingAbout === id,
    onAsk: () => startAbout({ kind, id }),
  })
}
