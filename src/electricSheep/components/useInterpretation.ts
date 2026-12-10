import { useCallback, useEffect, useRef, useState } from "react"
import { useMutation } from "src/core/rpc-client"
import { isBrowserOnline } from "src/core/offline/onlineStatus"
import type { interpretDream } from "src/dreams/client"
import type { interpretSymbol } from "src/symbols/client"
import {
  buttonMode,
  CLOSED,
  nextBubble,
  type BubbleEvent,
  type BubbleState,
  type ButtonMode,
} from "src/electricSheep/bubbleState"
import type {
  InterpretResult,
  ReadingPartial,
  SheepSilence,
} from "src/electricSheep/interpretation"

export interface InterpretationControls {
  mode: ButtonMode
  open: boolean
  waiting: boolean // open with nothing in it yet: the ask is on its way
  reading: string | null
  partial: ReadingPartial | null
  silence: SheepSilence | null
  onButtonClick: () => void
  onSheepClick: () => void // shows or hides what is there; never asks
}

// One card's button and bubble. Nothing the sheep says is stored anywhere (issue #49): the answer
// lives in this card's state, so it is there to show and hide until the card goes away.
export function useInterpretation({
  id,
  enabled,
  interpret,
  onCalled,
  onClosed,
  lastOpened,
}: {
  id: number
  enabled: boolean // the user's flag is on, the browser is online, the card is not being edited
  interpret: typeof interpretDream | typeof interpretSymbol
  onCalled: (id: number) => void // this card's bubble opened: the sheep comes
  onClosed: (id: number) => void // …and closed: the sheep is free to go
  lastOpened: number | null // the card of the list whose bubble opened last (what onCalled set)
}): InterpretationControls {
  const [interpretMutation] = useMutation(interpret)
  const [state, setState] = useState<BubbleState>(CLOSED)
  const [answer, setAnswer] = useState<{ text: string; partial: ReadingPartial | null } | null>(
    null
  )
  // the machine steps on the latest state, not on the one a click handler closed over
  const stateRef = useRef(state)
  // a card can go away (deleted, another page) while a request is in flight
  const mounted = useRef(true)
  // one request at a time, whatever the state says (a card that went offline and back mid-request)
  const inFlight = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const dispatch = useCallback((event: BubbleEvent) => {
    const next = nextBubble(stateRef.current, event)
    stateRef.current = next
    if (mounted.current) setState(next)
    return next
  }, [])

  const reading = answer?.text ?? null
  const partial = answer?.partial ?? null
  const hasReading = reading !== null
  const open = enabled && state.open

  // offline, edit mode or the flag switched off: an open bubble goes away
  useEffect(() => {
    if (!enabled) dispatch({ type: "closed" })
  }, [enabled, dispatch])

  // the sheep follows the reading that was opened last
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open && !wasOpen.current) onCalled(id)
    if (!open && wasOpen.current) onClosed(id)
    wasOpen.current = open
  }, [open, id, onCalled, onClosed])

  // one bubble open per list: when another card's opens, this one folds. Keyed on the change, so
  // this card's own opening (which reports itself a render later) never closes it
  useEffect(() => {
    if (lastOpened !== null && lastOpened !== id) dispatch({ type: "openedElsewhere" })
  }, [lastOpened, id, dispatch])

  async function ask() {
    if (inFlight.current) return
    inFlight.current = true
    let event: BubbleEvent
    try {
      // the promise is always caught: a 403, a 401 or a dropped connection is the unavailable shrug
      const result: InterpretResult = await interpretMutation({ id })
      if (result.ok && mounted.current) setAnswer({ text: result.text, partial: result.partial })
      event = { type: "answered", result }
    } catch {
      event = { type: "failed" }
    } finally {
      inFlight.current = false
    }
    if (mounted.current) dispatch(event)
  }

  function onButtonClick() {
    const before = stateRef.current
    // the live value: the rendered one can be a render behind the connection
    const next = dispatch({ type: "click", hasReading, online: isBrowserOnline() })
    if (!before.asking && next.asking) void ask()
  }

  // the sheep's click: a mouse shortcut to show or hide, never a way to send a dream
  function onSheepClick() {
    dispatch({ type: "sheepClick", hasReading })
  }

  return {
    mode: buttonMode(state, { enabled, hasReading }),
    open,
    waiting: open && state.asking,
    reading,
    partial,
    silence: state.silence,
    onButtonClick,
    onSheepClick,
  }
}
