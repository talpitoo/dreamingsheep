// The FAQ's box, "type to find a question...": which cards keep showing for the words typed. Pure,
// so the page and its tests agree. A card shows when its text (question and answer) has every
// word typed, in any order, the start of a word included (a card stays while its word is being
// typed), whatever the capitals and the accents ("deja vu" finds "déjà vu").

// lowercase, accents off, curly quotes straight, every run of blanks one blank
export function foldText(text: string): string {
  return foldLetters(text).folded
}

// foldText letter by letter, remembering where each letter of the folded text came from: it
// stands for the text's letters from `from[i]` to `to[i]` (UTF-16 offsets, as a DOM Range counts).
// An accent written as a letter of its own goes with the letter before it, a run of blanks with
// its one blank
function foldLetters(text: string): { folded: string; from: number[]; to: number[] } {
  let folded = ""
  const from: number[] = []
  const to: number[] = []
  let at = 0
  for (const letter of text) {
    const end = at + letter.length
    const one = /\s/.test(letter)
      ? " "
      : letter
          .normalize("NFD")
          .replace(/\p{M}/gu, "")
          .toLowerCase()
          .replace(/[‘’‛′]/g, "'")
          .replace(/[“”„″]/g, '"')
    if (to.length > 0 && (one === "" || (one === " " && folded.endsWith(" ")))) {
      to[to.length - 1] = end
    } else {
      for (let unit = 0; unit < one.length; unit++) {
        from.push(at)
        to.push(end)
      }
      folded += one
    }
    at = end
  }
  return { folded, from, to }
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

// where the words typed stand in a text, as [start, end) offsets into the text as it is (not
// folded): what the page marks while the box filters. Every place of every word, in the text's
// order, ranges that touch or overlap made one
export function wordRanges(text: string, words: readonly string[]): [number, number][] {
  if (words.length === 0) return []
  const { folded, from, to } = foldLetters(text)
  const found: [number, number][] = []
  for (const word of words) {
    if (word === "") continue
    for (let at = folded.indexOf(word); at >= 0; at = folded.indexOf(word, at + 1)) {
      found.push([from[at]!, to[at + word.length - 1]!])
    }
  }
  found.sort((one, other) => one[0] - other[0] || one[1] - other[1])
  const ranges: [number, number][] = []
  for (const [start, end] of found) {
    const last = ranges[ranges.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else ranges.push([start, end])
  }
  return ranges
}
