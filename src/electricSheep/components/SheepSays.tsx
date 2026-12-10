import type { ReactNode } from "react"
import classnames from "src/utils/classnames"
import { ElectricSheep } from "src/electricSheep/components/ElectricSheep"
import { SheepBubble, type SheepBubbleProps } from "src/electricSheep/components/SheepBubble"
import {
  BUBBLE_UNDER_SHEEP,
  HANGS_FROM,
  STANDS_ON,
  type SheepGap,
} from "src/electricSheep/components/sheepLayout"

export interface SheepSaysProps {
  children: ReactNode
  footer?: ReactNode // a line under the text (`SheepCaption`), the tour's chat box
  kind?: SheepBubbleProps["kind"] // what the bubble holds, when it is not a line: a conversation
  gap?: SheepGap // px between what is above and this, from the caller's layout
  className?: string
  tip?: boolean // on the tour (TipSheep): marked `data-sheep-tip`, the bubble shows a tip
  onSheepClick?: () => void // the tour's "next tip"; without it the sheep is not clickable
  shifted?: boolean // what it stands on is 16px wider than the column (an expanded card)
}

// A sheep on whatever is right above, saying something hardcoded: the same size and bubble as on
// the dream and symbol cards, nothing sent anywhere. Not clickable, unless it is giving the tour
// (TipSheep), where a click shows the next tip. From md up it stands in the
// margin, one gap up; below md it hangs from the bottom edge above, over the bubble. Both poses are
// rendered and CSS picks one (the FAQ and the home page are server-rendered: a media query hook
// would not match on hydration).
export function SheepSays({
  children,
  footer,
  kind = "says",
  gap = 16,
  className,
  tip,
  onSheepClick,
  shifted,
}: SheepSaysProps) {
  return (
    <div data-sheep-says data-sheep-tip={tip ? "" : undefined} className={className}>
      <div className={classnames("relative h-0", STANDS_ON[gap])}>
        <ElectricSheep
          className={classnames("w-1/4", shifted && "md:mr-4")}
          onClick={onSheepClick}
        />
      </div>
      <ElectricSheep
        pose="hanging"
        className={classnames("w-1/4", HANGS_FROM[gap])}
        onClick={onSheepClick}
      />
      <SheepBubble kind={kind} footer={footer} className={BUBBLE_UNDER_SHEEP}>
        {children}
      </SheepBubble>
    </div>
  )
}

export default SheepSays
