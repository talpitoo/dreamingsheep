import type { InterpretResult, SheepSilence } from "./interpretation"

// The button and bubble of one card, as a pure state machine. The reading itself is not in here:
// it always comes from the list's own data, so this only knows whether it is shown.
export type BubbleState = { open: boolean; asking: boolean; silence: SheepSilence | null }

export const CLOSED: BubbleState = { open: false, asking: false, silence: null }
const ASKING: BubbleState = { open: false, asking: true, silence: null }
const OPEN: BubbleState = { open: true, asking: false, silence: null }

export type BubbleEvent =
  | { type: "click"; hasReading: boolean; online: boolean }
  | { type: "answered"; result: InterpretResult }
  | { type: "failed" }
  | { type: "closed" } // the sheep's click on an open bubble, a forgotten reading, the card going offline or into edit mode
  | { type: "openedElsewhere" } // another card of the same list opened its bubble: one at a time
  | { type: "show"; hasReading: boolean } // a freshly loaded page opens its saved interpretation

export function nextBubble(state: BubbleState, event: BubbleEvent): BubbleState {
  switch (event.type) {
    case "click":
      if (state.asking) return state
      if (state.open) return CLOSED
      if (event.hasReading) return OPEN
      return event.online ? ASKING : state
    // an answer that arrives after the bubble was closed (offline, edit mode) is dropped: the list's
    // refetch already brought the reading, the button offers to show it
    case "answered":
      if (!state.asking) return state
      return event.result.ok ? OPEN : { open: true, asking: false, silence: event.result.reason }
    case "failed":
      return state.asking ? { open: true, asking: false, silence: "unavailable" } : state
    case "closed":
      return CLOSED
    // an ask in flight is left alone: its answer then opens this bubble and closes the other one
    case "openedElsewhere":
      return state.open ? CLOSED : state
    case "show":
      return !state.open && !state.asking && event.hasReading ? OPEN : state
  }
}

export type ButtonMode = "hidden" | "ask" | "asking" | "toggle"

export function buttonMode(
  state: BubbleState,
  ctx: { enabled: boolean; hasReading: boolean }
): ButtonMode {
  if (!ctx.enabled) return "hidden"
  if (state.asking) return "asking"
  if (ctx.hasReading) return "toggle"
  return "ask"
}
