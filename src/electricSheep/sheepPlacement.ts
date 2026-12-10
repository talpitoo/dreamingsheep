// Where the electric sheep stands in a list of cards: one sheep per list, never more.

// at rest it stands on the second-to-last card (the last one, when it is the only one)
export function restingCardId(ids: number[]): number | null {
  if (ids.length === 0) return null
  return ids[Math.max(ids.length - 2, 0)] ?? null
}

// In order: on the card it is talking about (the one whose bubble is open), else on the card a
// link names (`?id=`, which "more…" sets too), else at rest. A card that is not on this page of
// the list is no place to stand. So "more…" on another card moves a sheep that is only giving
// tips, and leaves one that is talking about a dream with that dream.
export function sheepCard(
  ids: number[],
  about: number | null,
  linked: number | null
): number | null {
  if (ids.length === 0) return null
  if (about !== null && ids.includes(about)) return about
  if (linked !== null && ids.includes(linked)) return linked
  return restingCardId(ids)
}

// The card the sheep stands on is shown expanded (maintainer, 2026-12-10: "the sheep is always
// attached to the expanded card"). "less" folds a card by taking its name out of the address,
// which only folds it when the sheep then leaves it: not the card the conversation is about, and
// not the one the sheep rests on. Where "less" would change nothing, it is not offered.
export function foldsWithoutLink(ids: number[], about: number | null, id: number): boolean {
  return sheepCard(ids, about, null) !== id
}
