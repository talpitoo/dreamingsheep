// The one layout of a sheep and its bubble, shared by the cards' bubbles and the hardcoded sheep.
// `gap` is the px between what the sheep is on (a card, a chart row) and the bubble under it.
export type SheepGap = 12 | 16 | 24

// md up the sheep stands in the column's left margin, on what is above: a zero-height marker,
// lifted by the gap, holds it
export const STANDS_ON: Record<SheepGap, string> = { 12: "-top-3", 16: "-top-4", 24: "-top-6" }
// below md it hangs from the bottom edge of what is above: its frame is pulled up across the gap
export const HANGS_FROM: Record<SheepGap, string> = { 12: "-mt-3", 16: "-mt-4", 24: "-mt-6" }
// a card's own bubble opens the gap under the card itself
export const GAP_ABOVE: Record<SheepGap, string> = { 12: "mt-3", 16: "mt-4", 24: "mt-6" }
// md up: shifted left by half the sheep's width (a quarter of the column), so it sits under the
// standing sheep; below md: 16px in on both sides (a little narrower than the cards), under the
// hanging sheep with room for the caret (10px) and 2px of air
export const BUBBLE_UNDER_SHEEP = "mx-4 mt-3 md:mt-0 md:-ml-[12.5%] md:mr-[12.5%]"
