import { forwardRef, type CSSProperties } from "react"
import classnames from "src/utils/classnames"

export interface MoreLessProps {
  expanded: boolean
  onMore: () => void
  onLess: () => void
  // in the grey of a symbol's note, where that is the text it ends
  muted?: boolean
  className?: string
  // a place measured at runtime: where a cut text's last word ends
  style?: CSSProperties
}

// "… more" where a card has more to show than fits, "less" while it shows it all. It reads as the
// end of the text it belongs to, not as a control of its own (maintainer, 2026-12-10): the
// text's own colour, a little smaller, no caret, underlined only under the pointer. The ellipsis
// is its own, so the text before it is cut without one. What it does is the caller's: on the
// dream and symbol cards it names the card in the address, which expands it exactly as a link to
// it does.
export const MoreLess = forwardRef<HTMLButtonElement, MoreLessProps>(function MoreLess(
  { expanded, onMore, onLess, muted, className, style },
  ref
) {
  return (
    <button
      ref={ref}
      style={style}
      type="button"
      data-card-more
      aria-expanded={expanded}
      onClick={expanded ? onLess : onMore}
      className={classnames(
        "m-0 p-0 border-0 bg-transparent cursor-pointer text-sm [font-family:inherit] hover:underline",
        // one colour utility at a time: of two, the stylesheet's order would pick, not this list
        muted ? "text-gray-400" : "text-inherit",
        className
      )}
    >
      {expanded ? "less" : "…\u00a0more"}
    </button>
  )
})

export default MoreLess
