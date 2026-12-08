# Dream day jumps: design

2026-12-06, in the electric sheep PR (#48) at the maintainer's request.

## Why

Someone coming back after months has no way to their dreams but Search, or clicking back through
the calendar month by month until highlighted days show up. **(maintainer)**

## What (maintainer)

Two buttons on the dreams page's calendar, "< go to previous day with a dream" and "go to next day
with a dream >". Completely custom CSS, like the wake-up/bedtime field labels (12px text, white,
rounded corners), absolutely positioned and glued to the calendar's outer edges, on phones too:
previous on the left edge at the bottom, next on the right edge at the top, both turned −90° so the
text runs vertically. From the day shown, each looks back (forward) for the nearest day with a dream
and opens it.

After the first look (the same day): each tab square on the side against the calendar and tucked
3px over its edge (`border-top/bottom-right-radius: 0; margin-right: -3px` on previous, mirrored on
next); a greyed tab fades its text only, never its white; « and » (the raquo family) in place of
< and >.

The next day (2026-12-07): each tab 16px in from its corner of the calendar instead of flush with
it (`bottom-4` on previous, `top-4` on next).

## Decisions

- **No new endpoint.** `getDreams` with `{ where: { dreamAt: { lt: <the day's start> } }, orderBy: { dreamAt: "desc" }, take: 1 }`, and `gte: <the next day's start>` with `asc` **(my call:
  `src/CLAUDE.md` says reuse `getDreams` before writing an endpoint)**. Day boundaries are the
  dreams list's own (midnight in the browser's zone); the dream found gives the day in the same
  zone. Pure helpers in `src/dreams/utils/dreamDays.ts`, unit-tested across a DST change.
- **Asked as soon as a day shows** (two small requests per day), so a button knows where it goes
  before it is clicked. A direction with no dream at all greys its button and disables it ("next"
  on today, most of the time) **(my call: hiding it would change the calendar's outline)**; the
  grey is `opacity-40` on the text's span, so the white tab stays as it is **(maintainer)**. While
  the next day's answer loads, a button keeps the last one on screen but does not navigate.
- **Kept out of the offline snapshot.** Their query key is their own (`dreamDayAround`):
  `isAllowlisted` would keep any `getDreams` that has a `take`, and these would crowd out the
  cached day lists.
- **Offline both are hidden**, like the symbols page's jump box: they need the server **(my
  call)**. With a search (`?q=`) there is no calendar, so no buttons either.
- **Layout.** The calendar's white box fills its column, and the column clips horizontally (at
  320px the 320px picker is wider than the column, its sides are clipped). The clip moves from the
  column to a wrapper around the calendar; the buttons sit outside it, in a `relative` box exactly
  as tall as the calendar: previous `right-full bottom-4`, next `left-full top-4`, 16px in from the
  corners **(maintainer, 2026-12-07; first flush with them)**. On phones the
  room beside the white box is the container's 16px padding, so a button is 16px thick: 12px text
  on a 14px line, 1px padding across and 5px along (the label's `1px 5px`) **(my call)**. The turn
  is `writing-mode: vertical-rl` plus a half turn: the text reads bottom to top, as at −90°, but
  the box itself is upright, so it anchors like any box. It is on a span inside the button, not
  on the button: older browsers keep a button's own `writing-mode` horizontal whatever the CSS
  says (the e2e suite's Chrome 105 does; the first build had a 182px-wide horizontal button
  there). Rounded 4px like the labels on the outer side only: the side against the calendar is
  square and tucked 3px over its edge (`rounded-r-none -mr-[3px]`, mirrored on next), painted above
  it, so tab and calendar read as one white shape **(maintainer)**. The arrows are part of the
  given text and `aria-hidden`: « and » **(maintainer)**. After the turn, the previous button's «
  points down at its bottom end, the next button's » up at its top end.
- **Tests**: unit for the helpers; `test/e2e/day-jumps.e2e.test.ts` with two fixture dreams in an
  otherwise empty stretch of 2020, opening the day between them: previous and next land on them;
  "next" is greyed (its text fades, the tab keeps opacity 1 and its white) and disabled on today
  when no dream is after today; the geometry at 1280, 375 and 320 (tucked 3px over the edges,
  square there and rounded outside, 16px in from the corners, at most 16px thick, nothing of the
  page over them
  edge to edge, "«" at the bottom end and "»" at the top end, no horizontal scroll); offline, gone.
