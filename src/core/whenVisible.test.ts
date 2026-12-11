import { describe, expect, it } from "vitest"
import { whenVisible } from "./whenVisible"

// A document as far as `whenVisible` looks at one: is it looked at, and who listens for that
function tab(state: "visible" | "hidden") {
  const listeners = new Set<() => void>()
  const turn = (to: "visible" | "hidden") => {
    doc.visibilityState = to
    for (const listener of [...listeners]) listener()
  }
  const doc = {
    visibilityState: state,
    addEventListener: (_type: string, listener: () => void) => void listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => void listeners.delete(listener),
    lookAt: () => turn("visible"),
    lookAway: () => turn("hidden"),
    listening: () => listeners.size,
  }
  return doc
}

// A link opened in a new tab loads in the background, and a hidden tab that is asked to scroll
// smoothly does not (maintainer, 2026-12-11, Firefox: on the page "but without scrollto")
describe("whenVisible", () => {
  it("runs at once in a tab that is looked at, and listens for nothing", () => {
    const doc = tab("visible")
    let runs = 0
    whenVisible(() => runs++, doc)
    expect(runs).toBe(1)
    expect(doc.listening()).toBe(0)
  })

  it("in a background tab it waits, and runs once when the tab is looked at", () => {
    const doc = tab("hidden")
    let runs = 0
    whenVisible(() => runs++, doc)
    expect(runs).toBe(0)
    doc.lookAt()
    expect(runs).toBe(1)
    // once: looking away and back is not another arrival
    expect(doc.listening()).toBe(0)
    doc.lookAway()
    doc.lookAt()
    expect(runs).toBe(1)
  })

  it("a change that leaves the tab hidden runs nothing", () => {
    const doc = tab("hidden")
    let runs = 0
    whenVisible(() => runs++, doc)
    doc.lookAway()
    expect(runs).toBe(0)
    expect(doc.listening()).toBe(1)
  })

  it("what it returns takes the wait back", () => {
    const doc = tab("hidden")
    let runs = 0
    const stop = whenVisible(() => runs++, doc)
    stop()
    doc.lookAt()
    expect(runs).toBe(0)
    expect(doc.listening()).toBe(0)
  })
})
