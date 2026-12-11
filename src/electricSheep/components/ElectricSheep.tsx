import Image from "next/image"
import sheepElectric from "public/assets/sheep-electric.png"
import classnames from "src/utils/classnames"

// The drawing file is upright (the blog shows it as it is), with transparent margins of 172, 187,
// 192 and 215 px (left, top, right, bottom) of 1300: every percentage below comes from those.
// Standing (md up) it lies on its side, turned a quarter to the left, so its base rests against
// the card's left edge; hanging (below md) it is upside down, its base against the bottom edge.
const DRAWING_TURN = "-rotate-90"
const HANGING_TURN = "rotate-180"
// Standing: the turned drawing's margins at the card (215 px right, 172 px bottom): shifting by
// them puts its base on the card's left edge and its lowest point on the card's bottom. The two
// knobs to tune by hand, kept here only. (`translate` applies after the turn, in the page's axes.)
const DRAWING_OFFSET = "translate-x-[16.54%] translate-y-[13.23%]"
// Hanging: shifted up by the turned drawing's top margin (the file's bottom one, 215 px) inside a
// frame exactly as tall as the drawing (1300 - 187 - 215 = 898 px): the frame's top is the base,
// and the caller pulls the frame up to the edge it hangs from (`HANGS_FROM`).
const HANGING_OFFSET = "-translate-y-[16.54%]"
const HANGING_FRAME = "aspect-[1300/898]"
// Where a click lands: the drawing only, the file's four transparent margins cut off (a clip
// turns with the element), else the image's box would catch clicks on the card's left strip, on
// the gap and on the bubble around it. Follows the file, not the knobs.
// `transform-gpu`: older Chromium (the e2e suite's 105) does not hit-test an element turned by the
// `rotate` property at all unless it has a layer of its own; current browsers do either way.
const DRAWING_HIT_AREA = "[clip-path:inset(14.38%_14.77%_16.54%_13.23%)] transform-gpu"

export interface ElectricSheepProps {
  // standing (md up, the default): in the left margin of its `relative` parent, which it stands
  // on; hanging (below md): a block of its own, right under what it hangs from
  pose?: "standing" | "hanging"
  // set only while there is something to show or hide; without it clicks pass through
  onClick?: () => void
  className?: string // the width (`w-1/4`); for the hanging pose also the pull-up (`HANGS_FROM`)
}

// The sheep. On a card, standing, it is rendered as the card's sibling (MUI's Card clips its
// overflow), inside the card's wrapper; hanging, the card's bubble renders it over itself. Both
// poses can be in the page, CSS shows one (`data-electric-sheep` says which). On a card, clicking it
// hides what the card has open (an answer, a shrug) or, with nothing open, shows the next tip: it
// never asks, sending a dream stays a click on the card's labeled button. That button stays the control for
// keyboards and screen readers: the sheep is aria-hidden and out of the tab order, a mouse
// shortcut and not a second button.
export function ElectricSheep({ pose = "standing", onClick, className }: ElectricSheepProps) {
  const clickable = !!onClick
  const image = (poseClasses: string) => (
    <Image
      src={sheepElectric}
      alt=""
      aria-hidden
      data-electric-sheep={pose}
      draggable={false}
      width={192}
      height={192}
      onClick={clickable ? onClick : undefined}
      className={classnames(
        "max-w-none h-auto select-none",
        clickable ? "cursor-pointer" : "pointer-events-none",
        poseClasses,
        DRAWING_HIT_AREA
      )}
    />
  )
  if (pose === "hanging")
    return (
      <div className={classnames("md:hidden relative", HANGING_FRAME, className)}>
        {image(classnames("absolute top-0 left-0 w-full", HANGING_TURN, HANGING_OFFSET))}
      </div>
    )
  return image(
    classnames(
      "hidden md:block absolute right-full bottom-0",
      DRAWING_TURN,
      DRAWING_OFFSET,
      className
    )
  )
}

export default ElectricSheep
