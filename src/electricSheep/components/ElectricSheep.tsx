import Image from "next/image"
import sheepElectric from "public/assets/sheep-electric.png"
import classnames from "src/utils/classnames"

// The drawing's transparent margins (219 px right, 262 px bottom of 1300): shifting by them puts
// the sheep's legs on the card's left edge. The two knobs to tune by hand, kept here only.
const DRAWING_OFFSET = "translate-x-[16.85%] translate-y-[20.15%]"

// The sheep on the card, from md up. Rendered as a sibling of the card (MUI's Card clips its
// overflow), inside the card's `relative` wrapper; the caller passes the width classes.
export function ElectricSheep({ className }: { className?: string }) {
  return (
    <Image
      src={sheepElectric}
      alt=""
      aria-hidden
      data-electric-sheep
      width={192}
      height={192}
      className={classnames(
        "hidden md:block absolute right-full bottom-0 max-w-none h-auto pointer-events-none select-none",
        DRAWING_OFFSET,
        className
      )}
    />
  )
}

export default ElectricSheep
