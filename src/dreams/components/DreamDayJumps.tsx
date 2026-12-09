import { Fragment, type ReactNode } from "react"
import { useRouter } from "next/router"
import { useQuery } from "src/core/rpc-client"
import { useOnlineStatus } from "src/core/offline/onlineStatus"
import { DREAM_DAY_AROUND_KEY, getDreams } from "src/dreams/client"
import { Routes } from "src/routes"
import classnames from "src/utils/classnames"
import {
  dreamDayAroundParams,
  dreamDayOf,
  type DreamDayDirection,
} from "src/dreams/utils/dreamDays"

export interface DayAround {
  day: string | null | undefined // the nearest day with a dream that way; null: none; undefined: not asked yet
  fresh: boolean // the answer is this day's own, not the last one kept on screen while it loads
  // …and it is not being asked again: an answer kept from an earlier visit of the day shows at
  // once (fresh), but a dream added since is only in the one on its way
  settled: boolean
}

// Asked as soon as a day shows, so a tab knows where it goes before it is clicked. The query key
// is its own: under getDreams' key, `take` would put it in the offline snapshot
// (persistedQueries' isAllowlisted), crowding out the cached days. The dreams page's list asks
// the same two (one request each, the key is shared) to tell an empty journal from an empty day.
export function useDreamDayAround(
  dateIso: string,
  direction: DreamDayDirection,
  zone: string,
  online: boolean
): DayAround {
  const [data, { isPreviousData, isFetching, isSuccess }] = useQuery(
    getDreams,
    dreamDayAroundParams(dateIso, direction, zone),
    {
      queryKey: [DREAM_DAY_AROUND_KEY, direction, dateIso],
      suspense: false,
      keepPreviousData: true,
      enabled: online,
    }
  )
  if (!data) return { day: undefined, fresh: false, settled: false }
  const dreamAt = data.dreams[0]?.dreamAt
  return {
    day: dreamAt ? dreamDayOf(dreamAt, zone) : null,
    fresh: !isPreviousData,
    settled: !isPreviousData && !isFetching && isSuccess,
  }
}

// A tab like the wake-up/bedtime fields' labels: 12px text on white, rounded, 16px thick: on a
// phone that is all the room beside the calendar. Square on the side against the calendar and
// tucked 3px over its edge, so tab and calendar read as one white shape (each tab's className).
const TAB =
  "absolute m-0 border-0 bg-white rounded px-px py-[5px] text-xs leading-[14px] [font-family:inherit] text-black/60 enabled:cursor-pointer enabled:hover:text-mui-primary"
// Its text, turned: writing-mode plus a half turn reads bottom to top, as at -90°, yet the box
// stays upright and anchors like any box. On a span, not on the button: older browsers (the e2e
// suite's Chrome 105 among them) keep a button's own writing-mode horizontal, whatever the CSS.
const TURNED = "block [writing-mode:vertical-rl] rotate-180 whitespace-nowrap"

function JumpTab({
  name,
  around,
  className,
  children,
}: {
  name: "previous" | "next"
  around: DayAround
  className: string
  children: ReactNode
}) {
  const router = useRouter()
  const day = around.day
  return (
    <button
      type="button"
      data-day-jump={name}
      // navigates on this day's own answer only (the one kept on screen may be another day's)
      disabled={!around.fresh || !day}
      onClick={() => day && router.push(Routes.DreamsPage({ date: day }))}
      className={classnames(TAB, className)}
    >
      {/* greyed when there is no dream that way (the text only: the white stays), kept so while
      the next day's answer loads */}
      <span className={classnames(TURNED, day === null && "opacity-40")}>{children}</span>
    </button>
  )
}

// The dreams calendar's two day jumps, glued outside its white box: the nearest day with a dream
// before the day shown (left edge, 16px up from the bottom) and after it (right edge, 16px down
// from the top). They ask the server, so offline they are not there. Rendered in a `relative` box
// exactly as tall as the calendar and outside the clip that trims the calendar's sides on a 320px
// screen.
export function DreamDayJumps({ dateIso, zone }: { dateIso: string; zone: string }) {
  const online = useOnlineStatus()
  const before = useDreamDayAround(dateIso, "before", zone, online)
  const after = useDreamDayAround(dateIso, "after", zone, online)
  if (!online) return null
  return (
    <Fragment>
      <JumpTab
        name="previous"
        around={before}
        className="right-full bottom-4 rounded-r-none -mr-[3px]"
      >
        <span aria-hidden="true">{"«"}</span> go to previous day with a dream
      </JumpTab>
      <JumpTab name="next" around={after} className="left-full top-4 rounded-l-none -ml-[3px]">
        go to next day with a dream <span aria-hidden="true">{"»"}</span>
      </JumpTab>
    </Fragment>
  )
}

export default DreamDayJumps
