// Where the electric sheep stands in a list of cards: one sheep per list, never more.

// at rest it stands on the second-to-last card (the last one, when it is the only one)
export function restingCardId(ids: number[]): number | null {
  if (ids.length === 0) return null
  return ids[Math.max(ids.length - 2, 0)] ?? null
}

// on the card whose reading was opened last, back to rest once that card is gone from the list
export function sheepStandsAt(ids: number[], calledTo: number | null): number | null {
  if (calledTo !== null && ids.includes(calledTo)) return calledTo
  return restingCardId(ids)
}
