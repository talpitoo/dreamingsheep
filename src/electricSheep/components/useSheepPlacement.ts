import { useEffect, useState } from "react"
import { useRouter } from "next/router"
import { linkedCardId } from "src/core/cardLink"
import type { LinkedCard } from "src/core/hooks/useLinkedCard"
import { MAX_VIEW_CARDS, type About } from "src/electricSheep/conversation"
import { usePageView } from "src/electricSheep/pageView"
import { namedCard, sheepCard } from "src/electricSheep/sheepPlacement"
import { useTips, useTour } from "src/electricSheep/components/TipSheep"
import { useCopilot, type Copilot } from "src/electricSheep/components/useCopilot"
import type { Tip } from "src/electricSheep/tips"

export interface SheepCardProps {
  // The electric sheep stands on this card, which is then as wide as a card in edit mode, and
  // shows everything a resting card cuts or leaves out until its own "less" folds that away (the
  // sheep and its bubble stay)
  hasSheep: boolean
  // The sheep was brought to this card: the address names it (the card's speech bubble button,
  // its "… more" or a link). For those who opted in its bubble then offers to interpret the card
  // (what is typed is about it either way: the address says so). false at rest, and once a click
  // on the sheep set the offer aside.
  called: boolean
  // What the sheep's bubble says while nothing is said to it and it was not brought here: a tip
  // of the tour. null on every other card, and until the first tip is picked.
  tip: Tip | null
  // the sheep's click: the next tip, while a tip shows, and while it offers to interpret its
  // card, setting the offer aside; nothing while it talks (never a way to ask)
  onSheepClick: (() => void) | undefined
  offerAgain: () => void // the card's speech bubble button: an offer set aside is made again
  copilot: Copilot // the tab's conversation: the same one for every card
}

// One sheep per list, for everyone on the tour (logged in and online, opted in or not): on the
// card the address names (a card's speech bubble button and its "… more" set that, and so does a
// link), else at rest on the second-to-last one (sheepCard). Its card is the wide one, and its
// bubble is always open: the page's conversation while there is one, wherever the sheep goes;
// otherwise, on a card it was brought to, the offer to interpret it (for those who opted in);
// otherwise a tip, and a click on the sheep shows the next tip. A click while it offers sets the
// offer aside and goes on with the tips, the sheep staying on its card (maintainer, 2026-12-13:
// back to the tips without leaving the card); the card's speech bubble button offers again.
// Offline there is no sheep, and only a linked card is expanded.
export function useSheepPlacement({
  cards,
  kind,
}: {
  cards: number[] // the cards of the page, in order
  kind: About["kind"] // what they are
}): (id: number) => SheepCardProps {
  const router = useRouter()
  const tour = useTour()
  const { tip, next, clear } = useTips(tour)
  const copilot = useCopilot(tour)

  // the first tip, once it is known who is asking and there is a card to say it on (an empty
  // list's sheep is not this one: TipSheep, on the card that says the list is empty)
  const hasCards = cards.length > 0
  useEffect(() => {
    if (tour && hasCards && tip === null) next()
  }, [tour, hasCards, tip, next])
  // A list that lost its cards (a search that finds nothing) has no card to say a tip on, and the
  // empty page's own sheep gives the tips meanwhile. Back with cards this one starts anew, after
  // whatever was said last: the tip it held before may be the very one the other just showed.
  useEffect(() => {
    if (!hasCards) clear()
  }, [hasCards, clear])

  const { talking, enabled } = copilot
  const named = namedCard(cards, router.isReady ? linkedCardId(router.query) : null)
  const sheepAt = tour ? sheepCard(cards, named) : null
  // brought here, not resting: the address names the very card it stands on
  const called = sheepAt !== null && sheepAt === named
  // the card whose offer a click on the sheep set aside; another card named, or none, has its own
  const [setAside, setSetAside] = useState<number | null>(null)
  useEffect(() => {
    setSetAside(null)
  }, [named])
  const offering = enabled && called && setAside !== sheepAt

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
    called: called && sheepAt === id && setAside !== id,
    tip: sheepAt === id ? tip : null,
    // no tip to turn while it talks; while it offers, the offer is set aside for the next tip
    onSheepClick: talking
      ? undefined
      : offering
      ? () => {
          setSetAside(sheepAt)
          next()
        }
      : next,
    offerAgain: () => setSetAside(null),
    copilot,
  })
}

// What comes into view when a card's speech bubble button called the sheep, and when its "less"
// folded the text above the click: the card with the sheep's bubble under it when both fit into
// the window, else the bubble alone (a dream taller than the window: the click was for the sheep)
function showSheep(item: HTMLElement | null) {
  const bubble = item?.querySelector("[data-sheep-bubble]")
  if (!item || !bubble) return
  const fits = item.getBoundingClientRect().height <= window.innerHeight
  ;(fits ? item : bubble).scrollIntoView({ behavior: "smooth", block: "nearest" })
}
// how long a card takes to reach its new width (the margin's transition is the Card's own 300ms)
const CARD_SETTLED_MS = 350

export interface SheepCardFold {
  wide: boolean // as wide as a card in edit mode: the address names it, or the sheep stands on it
  shown: boolean // wide, and showing everything a resting card cuts or leaves out
  more: () => void // "… more": everything, and the sheep comes over
  call: () => void // the speech bubble button: the same, its bubble into view, its offer again
  edit: () => void // the pencil: the sheep comes over too, and nothing scrolls
  less: () => void // "less": folds what "… more" brought, and leaves the sheep where it is
}

// One card's own side of it (a dream's and a symbol's alike). A link to the card (`?id=`), its
// "… more" and its speech bubble button all name it in the address, which makes it wide and
// brings the sheep; so is the card the sheep rests on. A wide card shows everything until its own
// "less" folds that away again: the content only, the card stays wide and the sheep stays on it
// (maintainer, 2026-12-11), both brought into view where the fold left them above the window.
// Without a sheep (offline) "less" takes the card's name out of the address, as it always did.
//
// The pencil names the card in the address too (maintainer, 2026-12-11: opening a card for
// editing brings the sheep like its button and its "… more" do), where the click was: the form
// is what the click was for.
//
// `startOver`: the page's chat is forgotten when "… more", the speech bubble button or the
// pencil brings the sheep here from another card (maintainer, 2026-12-11): what was said under
// that card, an interpretation of it above all, is not about this one. Not on the card it
// already stands on. `offerAgain`: on the card it stands on, the speech bubble button makes the
// offer that a click on the sheep set aside (`SheepCardProps`).
export function useSheepCardFold(
  link: LinkedCard,
  hasSheep: boolean,
  startOver: () => void,
  offerAgain: () => void
): SheepCardFold {
  const wide = link.linked || hasSheep
  const [folded, setFolded] = useState(false)
  // The speech bubble button was pressed for the sheep: once it stands here, the sheep's bubble
  // is what comes into view, wherever on a long card the button was (a link to the card, and its
  // "… more", lead to the card's top instead: useLinkedCard). At once, and again when the page
  // has stopped moving: this card and the one the sheep left wrap their text anew as they change
  // width, so what was measured at the click is not where things end up. The same after "less"
  // under the sheep: it is at the end of a text, and what it folds is above it, so on a long
  // dream the card and the sheep would be left far above the window.
  const [showing, setShowing] = useState(false)
  const { ref } = link
  useEffect(() => {
    if (!showing || !hasSheep) return
    showSheep(ref.current)
    const settled = window.setTimeout(() => {
      showSheep(ref.current)
      setShowing(false)
    }, CARD_SETTLED_MS)
    return () => window.clearTimeout(settled)
  }, [showing, hasSheep, ref])

  useEffect(() => {
    if (wide) return
    setFolded(false) // the next time it is wide, it shows everything again
    setShowing(false) // and a call the sheep has left again is over
  }, [wide])
  // A link that comes to name the card shows it whole, as on any page: also where the sheep
  // rested on it and "less" had folded its text (the sheep kept it wide all along, so the reset
  // above never ran). A "less" after that folds it again: the link itself has not changed.
  const { linked } = link
  useEffect(() => {
    if (linked) setFolded(false)
  }, [linked])

  return {
    wide,
    shown: wide && !folded,
    more: () => {
      setFolded(false)
      if (!hasSheep) startOver()
      if (!link.linked) link.expand()
    },
    call: () => {
      setFolded(false)
      offerAgain()
      if (!hasSheep) startOver()
      if (!link.linked) link.expandInPlace()
      setShowing(true)
    },
    edit: () => {
      if (!hasSheep) startOver()
      if (!link.linked) link.expandInPlace()
    },
    less: () => {
      if (!hasSheep) return link.fold()
      setFolded(true)
      setShowing(true)
    },
  }
}
