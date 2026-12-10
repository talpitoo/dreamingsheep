import { KeyboardArrowDown, KeyboardArrowUp } from "@mui/icons-material"
import classnames from "src/utils/classnames"

export interface MoreLessProps {
  expanded: boolean
  onMore: () => void
  onLess: () => void
  className?: string
}

// "more…" on a card that has more to show than fits, "less" while it shows it all: a text link
// with a caret, nothing more. What it does is the caller's: on the dream and symbol cards it
// names the card in the address, which expands it exactly as a link to it does.
export function MoreLess({ expanded, onMore, onLess, className }: MoreLessProps) {
  return (
    <button
      type="button"
      data-card-more
      onClick={expanded ? onLess : onMore}
      className={classnames(
        "inline-flex items-center m-0 p-0 border-0 bg-transparent cursor-pointer text-sm [font-family:inherit] text-mui-primary hover:underline",
        className
      )}
    >
      {expanded ? "less" : "more…"}
      {expanded ? <KeyboardArrowUp fontSize="small" /> : <KeyboardArrowDown fontSize="small" />}
    </button>
  )
}

export default MoreLess
