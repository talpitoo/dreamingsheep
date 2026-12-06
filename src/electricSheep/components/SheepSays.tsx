import type { ReactNode } from "react"
import classnames from "src/utils/classnames"
import { ElectricSheep } from "src/electricSheep/components/ElectricSheep"
import { SheepBubble } from "src/electricSheep/components/SheepBubble"

// the gap above, the one the caller's layout leaves after what the sheep stands on
const STANDS_ON = { 12: "-top-3", 16: "-top-4", 24: "-top-6" }

export interface SheepSaysProps {
  children: ReactNode
  gap?: keyof typeof STANDS_ON // px between what is above and this, from the caller's layout
  className?: string
}

// A sheep standing on whatever is right above, one gap up, saying something hardcoded: the same
// size and bubble as on the dream and symbol cards (a quarter of the column, the bubble shifted
// left by half of that), never clickable, nothing sent anywhere. Desktop only, in CSS (the FAQ is
// server-rendered: a media query hook would not match on hydration).
export function SheepSays({ children, gap = 16, className }: SheepSaysProps) {
  return (
    <div data-sheep-says className={classnames("hidden md:block", className)}>
      <div className={classnames("relative h-0", STANDS_ON[gap])}>
        <ElectricSheep className="w-1/4" />
      </div>
      <SheepBubble kind="says" className="-ml-[12.5%] mr-[12.5%]">
        {children}
      </SheepBubble>
    </div>
  )
}

export default SheepSays
