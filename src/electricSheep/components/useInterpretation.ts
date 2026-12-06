import { useCallback, useEffect, useRef, useState } from "react"
import { useMutation } from "src/core/rpc-client"
import { isBrowserOnline } from "src/core/offline/onlineStatus"
import type { forgetDreamInterpretation, interpretDream } from "src/dreams/client"
import type { forgetSymbolInterpretation, interpretSymbol } from "src/symbols/client"
import {
  buttonMode,
  CLOSED,
  nextBubble,
  type BubbleEvent,
  type BubbleState,
  type ButtonMode,
} from "src/electricSheep/bubbleState"
import {
  interpretationPartial,
  interpretationText,
  type InterpretResult,
  type ReadingPartial,
  type SheepSilence,
} from "src/electricSheep/interpretation"

export interface InterpretationControls {
  mode: ButtonMode
  open: boolean
  reading: string | null
  partial: ReadingPartial | null
  silence: SheepSilence | null
  onButtonClick: () => void
  onSheepClick: () => void // shows or hides what is there; never asks
  onClose: () => void
  onForget: () => Promise<void>
}

// One card's button and bubble. State lives here only (no storage, no query-cache writes): the
// reading shown is always the row's own `interpretation`, refreshed through the list's refetch.
export function useInterpretation({
  id,
  stored,
  enabled,
  interpret,
  forget,
  onChanged,
  onCalled,
  lastOpened,
  openOnLoad,
}: {
  id: number
  stored: unknown // the row's `interpretation`
  enabled: boolean // the user's flag is on, the browser is online, the card is not being edited
  interpret: typeof interpretDream | typeof interpretSymbol
  forget: typeof forgetDreamInterpretation | typeof forgetSymbolInterpretation
  onChanged: () => unknown // the list's refetch; awaited
  onCalled: (id: number) => void // tells the list where the sheep goes
  lastOpened: number | null // the card of the list whose bubble opened last (what onCalled set)
  openOnLoad: string | null // the list's load key when this card opens its saved interpretation
}): InterpretationControls {
  const [interpretMutation] = useMutation(interpret)
  const [forgetMutation] = useMutation(forget)
  const [state, setState] = useState<BubbleState>(CLOSED)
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

  const reading = interpretationText(stored)
  const partial = interpretationPartial(stored)
  const hasReading = reading !== null
  const open = enabled && state.open

  // offline, edit mode or the flag switched off: an open bubble or dialog goes away
  useEffect(() => {
    if (!enabled) dispatch({ type: "closed" })
  }, [enabled, dispatch])

  // the sheep follows the reading that was opened last
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open && !wasOpen.current) onCalled(id)
    wasOpen.current = open
  }, [open, id, onCalled])

  // one bubble open per list: when another card's opens, this one folds. Keyed on the change, so
  // this card's own opening (which reports itself a render later) never closes it
  useEffect(() => {
    if (lastOpened !== null && lastOpened !== id) dispatch({ type: "openedElsewhere" })
  }, [lastOpened, id, dispatch])

  // a freshly loaded day or page opens its bottom-most saved interpretation: once per load
  // (a card in edit mode, deep-linked, stays closed: it must not pop open when the edit ends)
  const latest = useRef({ hasReading, enabled })
  latest.current = { hasReading, enabled }
  useEffect(() => {
    if (openOnLoad !== null && latest.current.enabled)
      dispatch({ type: "show", hasReading: latest.current.hasReading })
  }, [openOnLoad, dispatch])

  async function ask() {
    if (inFlight.current) return
    inFlight.current = true
    let event: BubbleEvent
    try {
      // the promise is always caught: a 403, a 401 or a dropped connection is the unavailable shrug
      const result: InterpretResult = await interpretMutation({ id })
      if (result.ok && mounted.current) await onChanged()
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
    if (stateRef.current.open) dispatch({ type: "closed" })
    else dispatch({ type: "show", hasReading })
  }

  function onClose() {
    dispatch({ type: "closed" })
  }

  async function onForget() {
    if (!isBrowserOnline()) return
    await forgetMutation({ id })
    if (!mounted.current) return
    await onChanged()
    if (mounted.current) dispatch({ type: "closed" })
  }

  return {
    mode: buttonMode(state, { enabled, hasReading }),
    open,
    reading,
    partial,
    silence: state.silence,
    onButtonClick,
    onSheepClick,
    onClose,
    onForget,
  }
}
