// Where the electric sheep stands in a list of cards: one sheep per list, never more.

// at rest it stands on the second-to-last card (the last one, when it is the only one)
export function restingCardId(ids: number[]): number | null {
  if (ids.length === 0) return null
  return ids[Math.max(ids.length - 2, 0)] ?? null
}

// The card of this list that the address names (`?id=`), or null. By the very text a card link
// is made of, as `isLinkedCard` reads it (cardLink.ts): "0x3" and "3.0" are a 3 to Number() and
// nobody's link, and a card that does not expand for an address must not get the sheep for it.
export function namedCard(ids: number[], linked: string | null): number | null {
  if (linked === null) return null
  return ids.find((id) => String(id) === linked) ?? null
}

// On the card the address names (`?id=`): the card's own speech bubble button and its "… more"
// set that, and so does a link to it. Else at rest. A card that is not on this page of the list
// is no place to stand. Nothing else moves it (maintainer, 2026-12-11): the page's one chat goes
// with it from card to card, and "less" folds a card without sending the sheep away.
export function sheepCard(ids: number[], linked: number | null): number | null {
  if (ids.length === 0) return null
  if (linked !== null && ids.includes(linked)) return linked
  return restingCardId(ids)
}

// The sheep of a hand-written page (the FAQ, the Privacy Policy, the Terms of Service, the blog
// index), seen from one of its cards. `linked`: the address names this card; `elsewhere`: it
// names another card of the page; `spot`: this card is the sheep's usual spot on the page;
// `tour`: whoever looks is on the tour (logged in, online); `line`: the spot has a line written
// for it, which is all a logged-out visitor sees (without one they see no sheep there).
//
// `brought`: a link has the tour's sheep under this card. `rests`: the sheep is in its usual
// spot under this card. A link takes only the tour's sheep away: a visitor's page stays as the
// server renders it. `wide`: the card takes the expanded state: the address names it, or a sheep
// really stands under it (maintainer, 2026-12-11: a card with the sheep on it is the wide one on
// every page, as in a list).
export function cardSheep({
  linked,
  elsewhere,
  spot,
  tour,
  line,
}: {
  linked: boolean
  elsewhere: boolean
  spot: boolean
  tour: boolean
  line: boolean
}): { brought: boolean; rests: boolean; wide: boolean } {
  const brought = linked && tour
  const rests = spot && !brought && !(tour && elsewhere)
  return { brought, rests, wide: linked || (rests && (tour || line)) }
}
