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

export type LoadDecision = { sheepAt: number; open: "reading" | "teaser" }

// What a freshly loaded day or page shows: the bottom-most saved interpretation, open, with the
// sheep on it; with none (or for someone who has not opted in) the teaser on the resting card
export function onLoad(
  cards: { id: number; hasReading: boolean }[],
  optedIn: boolean
): LoadDecision | null {
  if (cards.length === 0) return null
  const withReading = optedIn ? cards.filter((card) => card.hasReading) : []
  const last = withReading[withReading.length - 1]
  if (last) return { sheepAt: last.id, open: "reading" }
  const resting = restingCardId(cards.map((card) => card.id))
  return resting === null ? null : { sheepAt: resting, open: "teaser" }
}
