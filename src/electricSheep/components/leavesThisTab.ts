import type { MouseEvent } from "react"

// A click that takes this tab to the link's address: the plain one. With a modifier key or
// another button the browser opens the address elsewhere, and this page stays as it is.
export function leavesThisTab(event: MouseEvent): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
  )
}
