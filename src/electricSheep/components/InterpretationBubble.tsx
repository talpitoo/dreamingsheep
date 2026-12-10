import type { ReactNode } from "react"
import classnames from "src/utils/classnames"
import { ElectricSheep } from "src/electricSheep/components/ElectricSheep"
import { SheepBubble } from "src/electricSheep/components/SheepBubble"
import { sheepTalk } from "src/electricSheep/components/SheepThread"
import {
  BUBBLE_UNDER_SHEEP,
  GAP_ABOVE,
  HANGS_FROM,
  type SheepGap,
} from "src/electricSheep/components/sheepLayout"
import type { Copilot } from "src/electricSheep/components/useCopilot"

export interface InterpretationBubbleProps {
  gap: SheepGap // px between the card and its bubble: the list's own rhythm
  // the hanging sheep's click (below md): what the card's standing sheep does from md up
  onSheepClick?: () => void
  tip: ReactNode // what the sheep says while nothing is said to it: a tip of the tour
  copilot: Copilot // the tab's conversation, and the chat box for those who opted in
}

// The bubble of the list's one sheep, under the card it stands on, on every width: a tip of the
// tour while there is no conversation, the conversation otherwise (the answer to a card's button
// first, the page loader turning until it is there: an interpretation takes 4 to 9 seconds, and
// the eye is already where it will appear), and under either the chat box for those who opted
// in. From md up the card's own sheep stands in the margin above it; below md the sheep hangs
// from the card's bottom edge over the bubble, and is rendered here: it comes and goes with the
// bubble (a sheep under a card without one would wedge itself between the cards).
export function InterpretationBubble({
  gap,
  onSheepClick,
  tip,
  copilot,
}: InterpretationBubbleProps) {
  if (!copilot.talking && !tip) return null // the first tip is on its way
  const talk = sheepTalk(copilot, tip, "tip")
  return (
    <div className={GAP_ABOVE[gap]}>
      <ElectricSheep
        pose="hanging"
        className={classnames("w-1/4", HANGS_FROM[gap])}
        onClick={onSheepClick}
      />
      <SheepBubble kind={talk.kind} footer={talk.footer} className={BUBBLE_UNDER_SHEEP}>
        {talk.children}
      </SheepBubble>
    </div>
  )
}

export default InterpretationBubble
