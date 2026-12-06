import Image from "next/image"
import sheepElectric from "public/assets/sheep-electric.png"
import classnames from "src/utils/classnames"

// The drawing file is upright (the dialog and the blog show it as it is); on the card it lies on
// its side, turned a quarter to the left, so its base rests against the card's left edge.
const DRAWING_TURN = "-rotate-90"
// The turned drawing's transparent margins (215 px right, 172 px bottom of 1300): shifting by them
// puts its base on the card's left edge and its lowest point on the card's bottom. The two knobs
// to tune by hand, kept here only. (`translate` applies after the turn, in the page's own axes.)
const DRAWING_OFFSET = "translate-x-[16.54%] translate-y-[13.23%]"
// Where a click lands: the file's own transparent margins cut off (in the upright file they are
// at the bottom and the left; a clip turns with the element), else the image's box would catch
// clicks on the card's left strip and on the gap and bubble below. Follows the file, not the knob.
// `transform-gpu`: older Chromium (the e2e suite's 105) does not hit-test an element turned by the
// `rotate` property at all unless it has a layer of its own; current browsers do either way.
const DRAWING_HIT_AREA = "[clip-path:inset(0_0_16.54%_13.23%)] transform-gpu"

export interface ElectricSheepProps {
  // set only while there is something to show or hide; without it clicks pass through
  onClick?: () => void
  className?: string
}

// The sheep, from md up, standing on whatever its `relative` parent is: on a card it is rendered
// as the card's sibling (MUI's Card clips its overflow), inside the card's wrapper; the caller
// passes the width classes. On a card, clicking it shows or hides what the card has to say (its
// interpretation, a shrug, the teaser): it never asks, sending a dream stays a click on the card's
// labeled button. That button stays the control for keyboards and screen readers: the sheep is
// aria-hidden and out of the tab order, a mouse shortcut and not a second button.
export function ElectricSheep({ onClick, className }: ElectricSheepProps) {
  const clickable = !!onClick
  return (
    <Image
      src={sheepElectric}
      alt=""
      aria-hidden
      data-electric-sheep
      draggable={false}
      width={192}
      height={192}
      onClick={clickable ? onClick : undefined}
      className={classnames(
        "hidden md:block absolute right-full bottom-0 max-w-none h-auto select-none",
        clickable ? "cursor-pointer" : "pointer-events-none",
        DRAWING_TURN,
        DRAWING_OFFSET,
        DRAWING_HIT_AREA,
        className
      )}
    />
  )
}

export default ElectricSheep
