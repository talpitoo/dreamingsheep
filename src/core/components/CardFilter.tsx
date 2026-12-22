import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"
import { Card, CardContent, Paper, TextField, Typography } from "@mui/material"
import { useRouter } from "next/router"
import { cardMatches, filterWords, wordRanges } from "src/core/cardFilter"
import { linkedCardId } from "src/core/cardLink"

// A box over a hand-written page's cards that hides the cards without the words typed (the FAQ's,
// "type to find a question..."; maintainer, 2026-12-22). It looks like the Symbols page's box, but
// it is a filter, not a jump: nothing opens, the cards go as you type. Every `LinkedCard` inside
// the provider reads its own text (question and answer, as the reader sees them) and hides itself
// when it does not have every word (`src/core/cardFilter.ts`); outside a provider a card never
// hides. Nothing goes into the address, and nothing is sent anywhere: it is the page's own text.
// The words typed are marked where they stand in the cards that show (maintainer, 2026-12-22): the
// CSS Custom Highlight API, styled by `::highlight(card-filter)` in src/styles/index.css. It paints
// ranges of the text and changes nothing in the page, so the cards' text (what the filter and the
// electric sheep read) stays as it is; a browser without it shows no marks.

// the name of the marks, in CSS too
const MARKS = "card-filter"

// the API, which TypeScript 5.1's DOM types do not have yet (Chrome 105, Safari 17.2, Firefox 140)
interface HighlightRegistry {
  set(name: string, highlight: object): void
  delete(name: string): void
}
function highlights(): { registry: HighlightRegistry; make: (ranges: Range[]) => object } | null {
  if (typeof window === "undefined") return null
  const registry = (window.CSS as unknown as { highlights?: HighlightRegistry } | undefined)
    ?.highlights
  const Highlight = (window as unknown as { Highlight?: new (...ranges: Range[]) => object })
    .Highlight
  if (!registry || !Highlight) return null
  return { registry, make: (ranges) => new Highlight(...ranges) }
}

// where the words stand in an element's text, a DOM Range each (the text inside an icon's svg,
// its name for a screen reader, is not on the screen)
function rangesIn(element: HTMLElement, words: readonly string[]): Range[] {
  const ranges: Range[] = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text
    if (text.parentElement?.closest("svg")) continue
    for (const [start, end] of wordRanges(text.data, words)) {
      const range = document.createRange()
      range.setStart(text, start)
      range.setEnd(text, end)
      ranges.push(range)
    }
  }
  return ranges
}

interface Words {
  words: readonly string[]
  // a card says whether it shows, while something is typed
  report: (id: string, shown: boolean) => void
  // and where the words stand in it (none: no marks)
  mark: (id: string, ranges: Range[]) => void
}
interface Box {
  query: string
  setQuery: (query: string) => void
  filtering: boolean
  total: number
  shown: number
}

const WordsContext = createContext<Words | null>(null)
const BoxContext = createContext<Box | null>(null)

export function CardFilterProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("")
  const words = useMemo(() => filterWords(query), [query])
  // which cards show, as they said the last time something was typed. Nothing is said while the
  // box is empty: the page renders once on hydration, and a state change here then would render
  // the whole page again
  const [seen, setSeen] = useState<Record<string, boolean>>({})
  // A link to a card the words hide empties the box (a link of the electric sheep's, mostly, on
  // the page itself): the card the address comes to name is shown, expanded and scrolled to, with
  // every other card back. While the address keeps naming a card, typing may hide it as any
  // other. The box is emptied during the render that names the card, so the card is already shown
  // when it scrolls into view (`useLinkedCard`); `useFilteredOut` follows the words at once
  const router = useRouter()
  const named = router.isReady ? linkedCardId(router.query) : null
  const [lastNamed, setLastNamed] = useState(named)
  if (named !== lastNamed) {
    setLastNamed(named)
    if (named !== null && words.length > 0 && seen[named] === false) setQuery("")
  }
  const report = useCallback(
    (id: string, shown: boolean) =>
      setSeen((before) => (before[id] === shown ? before : { ...before, [id]: shown })),
    []
  )
  // every card's marks, one Highlight for all of them
  const marks = useRef(new Map<string, Range[]>())
  const mark = useCallback((id: string, ranges: Range[]) => {
    const api = highlights()
    if (!api) return
    if (ranges.length > 0) marks.current.set(id, ranges)
    else if (!marks.current.delete(id)) return
    const all = [...marks.current.values()].flat()
    if (all.length > 0) api.registry.set(MARKS, api.make(all))
    else api.registry.delete(MARKS)
  }, [])
  useEffect(() => () => highlights()?.registry.delete(MARKS), [])
  const forCards = useMemo(() => ({ words, report, mark }), [words, report, mark])
  const values = Object.values(seen)
  const forBox: Box = {
    query,
    setQuery,
    filtering: words.length > 0,
    total: values.length,
    shown: values.filter(Boolean).length,
  }
  return (
    <WordsContext.Provider value={forCards}>
      <BoxContext.Provider value={forBox}>{children}</BoxContext.Provider>
    </WordsContext.Provider>
  )
}

// A card's side of it: true while the card is filtered out. `ref` is the card itself, whose text
// is read once its words have changed (a hidden card keeps its text: it is only not shown)
export function useFilteredOut(id: string, ref: RefObject<HTMLElement>): boolean {
  const filter = useContext(WordsContext)
  const [out, setOut] = useState(false)
  const words = filter?.words
  const report = filter?.report
  const mark = filter?.mark
  useEffect(() => {
    if (!words || !report || !mark) return
    if (words.length === 0) {
      setOut(false)
      mark(id, [])
      return
    }
    const card = ref.current
    const shown = cardMatches(card?.textContent ?? "", words)
    setOut(!shown)
    report(id, shown)
    mark(id, shown && card ? rangesIn(card, words) : [])
  }, [id, ref, words, report, mark])
  // a card that goes takes its marks along
  useEffect(() => () => mark?.(id, []), [id, mark])
  // an empty box shows every card from its first render, not one effect later
  return (words?.length ?? 0) > 0 && out
}

// the box: the Symbols page's look (its "custom only" corner says how many cards show instead)
export function CardFilterBox({ placeholder, label }: { placeholder: string; label: string }) {
  const box = useContext(BoxContext)
  if (!box) return null
  return (
    <Paper className="mb-14 p-2 px-3.5 flex flex-wrap items-center" data-card-filter="">
      <TextField
        className="grow min-w-48"
        type="search"
        value={box.query}
        onChange={(event) => box.setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") box.setQuery("")
        }}
        placeholder={placeholder}
        variant="standard"
        InputProps={{ disableUnderline: true }}
        inputProps={{ "aria-label": label }}
      />
      <Typography variant="body2" className="ml-2 whitespace-nowrap" aria-live="polite">
        {box.filtering ? `${box.shown} of ${box.total}` : ""}
      </Typography>
    </Paper>
  )
}

// in place of the cards when none has the words typed
export function CardFilterEmpty({ says }: { says: (query: string) => ReactNode }) {
  const box = useContext(BoxContext)
  if (!box || !box.filtering || box.total === 0 || box.shown > 0) return null
  return (
    <Card className="bg-mui-secondary-light mb-4" data-card-filter-empty="">
      <CardContent>
        <Typography variant="body1">{says(box.query.trim())}</Typography>
      </CardContent>
    </Card>
  )
}
