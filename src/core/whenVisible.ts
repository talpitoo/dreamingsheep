// What is meant to be seen happening waits for the tab to be looked at. A link opened in a new
// tab loads in the background, and a hidden tab that is asked to scroll smoothly does not do it
// then (maintainer, 2026-12-11, Firefox: the linked card was expanded, the page still at its
// top; a reload scrolled). So the scroll to a linked card is asked for once the tab shows.
// Returns what takes the wait back.
export interface TabVisibility {
  visibilityState: string
  addEventListener(type: "visibilitychange", listener: () => void): void
  removeEventListener(type: "visibilitychange", listener: () => void): void
}

export function whenVisible(run: () => void, tab: TabVisibility = document): () => void {
  if (tab.visibilityState !== "hidden") {
    run()
    return () => undefined
  }
  const onChange = () => {
    if (tab.visibilityState === "hidden") return
    tab.removeEventListener("visibilitychange", onChange)
    run()
  }
  tab.addEventListener("visibilitychange", onChange)
  return () => tab.removeEventListener("visibilitychange", onChange)
}

export default whenVisible
