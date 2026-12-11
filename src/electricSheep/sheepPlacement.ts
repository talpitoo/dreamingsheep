// Where the electric sheep stands in a list of cards: one sheep per list, never more.

// at rest it stands on the second-to-last card (the last one, when it is the only one)
export function restingCardId(ids: number[]): number | null {
  if (ids.length === 0) return null
  return ids[Math.max(ids.length - 2, 0)] ?? null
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
