import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type RefObject,
} from "react"
import { Card, CardContent, Paper, TextField, Typography } from "@mui/material"
import { cardMatches, filterWords } from "src/core/cardFilter"

// A box over a hand-written page's cards that hides the cards without the words typed (the FAQ's,
// "type to find a question..."; maintainer, 2026-12-22). It looks like the Symbols page's box, but
// it is a filter, not a jump: nothing opens, the cards go as you type. Every `LinkedCard` inside
// the provider reads its own text (question and answer, as the reader sees them) and hides itself
// when it does not have every word (`src/core/cardFilter.ts`); outside a provider a card never
// hides. Nothing goes into the address, and nothing is sent anywhere: it is the page's own text.

interface Words {
  words: readonly string[]
  // a card says whether it shows, while something is typed
  report: (id: string, shown: boolean) => void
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
  const report = useCallback(
    (id: string, shown: boolean) =>
      setSeen((before) => (before[id] === shown ? before : { ...before, [id]: shown })),
    []
  )
  const forCards = useMemo(() => ({ words, report }), [words, report])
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
  useEffect(() => {
    if (!words || !report) return
    if (words.length === 0) {
      setOut(false)
      return
    }
    const shown = cardMatches(ref.current?.textContent ?? "", words)
    setOut(!shown)
    report(id, shown)
  }, [id, ref, words, report])
  return out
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
