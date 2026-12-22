// The FAQ's box, "type to find a question...": which cards keep showing for the words typed. Pure,
// so the page and its tests agree. A card shows when its text (question and answer) has every
// word typed, in any order, the start of a word included (a card stays while its word is being
// typed), whatever the capitals and the accents ("deja vu" finds "déjà vu").

// lowercase, accents off, curly quotes straight, every run of blanks one blank
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/\s+/g, " ")
}

// the words typed into the box, folded: none for an empty box
export function filterWords(query: string): string[] {
  return foldText(query)
    .split(" ")
    .filter((word) => word !== "")
}

// does a card with this text show for these words (none: every card does)
export function cardMatches(text: string, words: readonly string[]): boolean {
  if (words.length === 0) return true
  const folded = foldText(text)
  return words.every((word) => folded.includes(word))
}
