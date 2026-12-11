import type { ParsedUrlQuery } from "querystring"

// A link to a card: `?id=<card>` on every page. A number on the dreams and symbols pages (the
// row's id), a slug on the others (the registry in `src/core/cards.ts`, a post's slug on the blog
// index). The card it names is shown in the expanded state: as wide as a card in edit mode,
// without being in edit mode. Editing stays a click on the pencil.
export const CARD_PARAM = "id"

// The expanded state's whole look: the width of a card in edit mode (the cards already carry
// `transition-margin`). Still on the cards' grey: white is for edit mode only.
export const EXPANDED = "-mx-4"

// The card the address names, or null: a missing, an empty or a repeated `id` names none
export function linkedCardId(query: ParsedUrlQuery): string | null {
  const value = query[CARD_PARAM]
  if (typeof value !== "string") return null
  const id = value.trim()
  return id === "" ? null : id
}

export function isLinkedCard(query: ParsedUrlQuery, id: string | number): boolean {
  return linkedCardId(query) === String(id)
}

// The same query naming this card, or (null) no card; every other key is kept
export function withCard(query: ParsedUrlQuery, id: string | number | null): ParsedUrlQuery {
  const { [CARD_PARAM]: _dropped, ...rest } = query
  return id === null ? rest : { ...rest, [CARD_PARAM]: String(id) }
}

// A link that leads to where its reader already is: this page as a whole, the card the address
// names already, a search, a range or a day the address already says all of, or (on a blog post)
// that post's own card on the blog index. Such a link says nothing: the electric sheep's tips
// show it as plain words, its answers leave it out.
export function leadsHere(
  href: { pathname: string; query?: Record<string, string | number | undefined> },
  pathname: string,
  query: ParsedUrlQuery
): boolean {
  const { [CARD_PARAM]: card, ...rest } = href.query ?? {}
  const said = Object.entries(rest).filter(([, value]) => value !== undefined)
  if (href.pathname !== pathname) {
    return said.length === 0 && card !== undefined && pathname === `${href.pathname}/${card}`
  }
  if (!said.every(([key, value]) => query[key] === String(value))) return false
  return card === undefined || isLinkedCard(query, card)
}
