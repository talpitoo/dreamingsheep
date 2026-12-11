import { useCallback, useEffect, useRef, type RefObject } from "react"
import { useRouter } from "next/router"
import { isLinkedCard, withCard } from "src/core/cardLink"
import { whenVisible } from "src/core/whenVisible"

export interface LinkedCard {
  ref: RefObject<HTMLDivElement> // what scrolls into view when the card becomes the linked one
  linked: boolean // the address names this card: show it in the expanded state
  expand: () => void // "more…": name this card in the address
  // the same without scrolling to it: the caller looks after what should come into view
  expandInPlace: () => void
  fold: () => void // "less": name none
}

// One card's side of a card link (`src/core/cardLink.ts`): is it the one the address names, and
// scroll to it each time it becomes that. Only one card can be named, so only one is expanded.
// "more…" and "less" rewrite the address in place: no step in the browser's history, and no jump
// to the top of the page. A card that "more…" names still comes into view from its own top, like
// a linked one; `expandInPlace` names it without that.
export function useLinkedCard(id: string | number): LinkedCard {
  const router = useRouter()
  const ref = useRef<HTMLDivElement>(null)
  // statically optimized pages have an empty query until the router is ready
  const linked = router.isReady && isLinkedCard(router.query, id)

  const inPlace = useRef(false)
  useEffect(() => {
    const arrived = linked && !inPlace.current
    inPlace.current = false
    if (!arrived) return undefined
    // in a tab that is not looked at (a link opened in a new tab) once it is: `whenVisible`
    return whenVisible(() => ref.current?.scrollIntoView({ behavior: "smooth" }))
  }, [linked])

  const name = useCallback(
    (card: string | number | null) => {
      void router.replace(
        { pathname: router.pathname, query: withCard(router.query, card) },
        undefined,
        {
          shallow: true,
          scroll: false,
        }
      )
    },
    [router]
  )
  const expand = useCallback(() => name(id), [name, id])
  const expandInPlace = useCallback(() => {
    inPlace.current = true
    name(id)
  }, [name, id])
  const fold = useCallback(() => name(null), [name])

  return { ref, linked, expand, expandInPlace, fold }
}

export default useLinkedCard
