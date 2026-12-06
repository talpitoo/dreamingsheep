# The electric sheep as the site's oracle: load-time bubbles, a teaser, static sheep

Follow-up to [2026-12-05-electric-sheep-design.md](2026-12-05-electric-sheep-design.md), same PR (#48).
Agreed with the maintainer on 2026-12-06; marked **(my call)** where the builder decided.

## Why

Today the sheep rests on the second-to-last card with every bubble folded, which reads as
arbitrary ("this n-1 visibility is weird"). The maintainer wants the sheep to be visibly _doing_
something on load, to remind users of the bubble button, and to grow into the site's assistant
("the MS Office paper clip"): a recognisable character that can also point users at the many
settings that are off by default (electric sheep, advanced charting, sleep tracking).

## Goals

1. **Dreams page (a day) and symbols page (each pagination page), on load, desktop only (md+):**
   - some cards carry a saved interpretation → the **bottom-most** of them opens, the sheep stands
     on it;
   - none do → the sheep stands where it rests today (second-to-last card, the only card when
     there is one) with a **teaser** bubble open. That card's button stays the outlined "ask" icon.
     Asking there replaces the teaser with the interpretation. Opening any other card's bubble
     removes the teaser for good (the sheep moves there, as today). Coming back to that card later
     is the normal behavior: the teaser only appears on load.
   - not opted in to the electric sheep → the sheep and a teaser still appear (on the resting card),
     and the teaser says to switch the sheep on in Settings (a link). There is no bubble button for
     them, as today.
2. **Clicking the sheep only shows or hides what is already there** (a saved interpretation, a
   shrug, the teaser). It never asks: sending a dream to Claude stays a click on the labeled button.
3. **Bubble look (desktop):** background `#e6e5e5` (theme `secondary.main`, the navbar's,
   `bg-mui-secondary`), the caret the same. The phone dialog is unchanged.
4. **Caption** under a real interpretation: "interpreted by the electric sheep, a dream oracle AI ·
   take it lightly".
5. **Static sheep + bubble** (`SheepSays`): hardcoded text, nothing sent anywhere, not clickable,
   desktop only, same size and layout as on the cards:
   - **Stats**, between the 2nd and 3rd chart rows, in both the static and the advanced view: one
     line picked from the data in view (how many dreams, the range, whether filters are on), plus a
     Settings tip while advanced charting is off (or, once it is on, while sleep tracking is off).
   - **FAQ**, under "What is the electric sheep?": "like this, tada!" style; for everyone, logged
     out too, so plain text only.
   - **Settings**, under the electric sheep card: "it will look like this" style; hidden while that
     card is being edited (it widens by 16 px, as dream cards hide their sheep in edit mode)
     **(my call)**.
6. **One sheep size everywhere:** 25 % of the content column, the bubble shifted left by half of
   it (`md:-ml-[12.5%] md:mr-[12.5%]`). Every page here uses the same `md={8}` column, so the size
   is the same on every page and scales the same way. This retires the dreams page's 18.75 %
   between md and lg (the old "half the page's main sheep" rule) — the maintainer asked for one
   size.

## Non-goals

- Search results: unchanged (the sheep rests, nothing opens on load, no teaser) **(maintainer)**.
- Phones (below md): nothing opens on load, no teaser, no static sheep. The bubble is a dialog
  there, and dialogs popping on load would be awful **(maintainer)**.
- A page-wide assistant layer (one sheep owned by the page). Worth it once the sheep acts across
  pages; not now.
- Copy polish: the maintainer will fine-tune every new line later. They live in `copy.ts`.

## Anti-goals

- Anything that sends data on its own. The teaser and static bubbles are hardcoded; the sheep's
  click never asks.
- Anything private on a public page: the FAQ bubble has no link, no user data, no session use.
- A teaser or auto-open that comes back after the user acted (refetch after an edit, a new dream,
  a delete): only a new day or a new pagination page counts as a load.

## Constraints

- Frozen dependencies; no `sx`; Tailwind for layout. Hardcoded bubble text may contain a `Link`
  (logged-in pages only); a real interpretation stays a plain text node.
- Offline: the dreams/symbols sheep, teaser and bubbles stay hidden (the feature's rule). Stats and
  Settings render only a notice offline anyway. The FAQ sheep is page content and shows offline
  too **(my call)**.
- The e2e suite must keep passing; several sheep tests change meaning (rest, reload, switched off).

## Approaches

1. **Build on the existing pieces (picked).** The lists already decide where the sheep stands; a
   pure, unit-tested function decides what happens on load. The teaser is a mode of the existing
   bubble. The caret card becomes its own presentational component, so `SheepSays` (static sheep +
   bubble) can be dropped under any card. The stats line comes from a second pure function.
2. A page-wide assistant layer owning one sheep per page: closer to the paper-clip vision, but it
   rewires every page now, and the lists would still need their own logic. Later, if ever.
3. Copy the sheep/bubble markup into each page: the offsets are fiddly, copies would drift. Out.

## Design

### Load decision (pure, `src/electricSheep/sheepPlacement.ts`)

`onLoad(cards: { id: number; hasReading: boolean }[], optedIn: boolean)` →
`{ sheepAt: number; open: "reading" | "teaser" } | null`:

- no cards → null;
- opted in and some card has a reading → the last such card, `"reading"`;
- otherwise → `restingCardId(ids)`, `"teaser"`.

### Lists (`DreamList`, `SymbolsList`)

- New prop on `DreamList`: `loadKey?: string`. The dreams page passes the day (plus the query)
  **only when the data is the day's own and fresh** (`!isPreviousData && !isFetching`: a reload
  first renders the device's offline snapshot, which can be stale; found by the e2e); search
  passes nothing, so it never decides. `SymbolsList` computes its own key from the page number and
  the custom-only filter, on the same condition, and not while a deep link looks for its page.
  Both lists share the list side as one hook, `useSheepPlacement` **(my call)**.
- When `loadKey` is set and differs from the last key decided for, the list runs `onLoad` on the
  current rows, on desktop and online only: sets `calledTo` (the sheep's spot) and either asks the
  card to open its reading (`openOnLoad`) or sets `teaserAt`.
- `onCalled` (a bubble opened) also clears `teaserAt`. `lastOpened` keeps folding other bubbles.
- Not opted in: the sheep renders (online, desktop) at `teaserAt`, which only ever comes from a
  load decision.

### Card + hook

- `useInterpretation` gets `openOnLoad: boolean`; when it turns true and the card has a reading,
  the bubble opens (new state-machine event `{ type: "show" }`: closed + reading → open; anything
  else unchanged).
- The hook exposes `onSheepClick`: open → close; closed with a reading → open; otherwise
  nothing (the card toggles its teaser). Never asks.
- The card shows the teaser bubble when it is `teaserAt`, nothing else is shown, and the teaser has
  not been folded by a sheep click.

### Bubbles (`src/electricSheep/components/`)

- `SheepBubble`: the presentational caret card (`bg-mui-secondary`, caret same colour, 8 px radius,
  14 px text, one drop shadow), children = content, optional footer.
- `InterpretationBubble` uses `SheepBubble` on desktop for a real interpretation (caption + forget)
  and for the teaser (no caption, no forget). The teaser is desktop only.
- `SheepSays({ children, gap?, className? })`: desktop only, in CSS (the FAQ is server-rendered);
  a zero-height `relative` marker, lifted by the gap, holding a non-clickable `ElectricSheep`
  (25 % of the column, its lowest point on the previous element's bottom), then `SheepBubble`
  shifted left like the card bubbles. `gap` is what the caller's layout leaves: 16 px (FAQ cards),
  12 px (Settings cards), 24 px (the stats grid).
- `ElectricSheep`: `onClick` optional (no click → not clickable). The card passes one only while
  there is something to show or hide. The wrapper of a hardcoded sheep carries `data-sheep-says`;
  every bubble carries `data-sheep-bubble="interpretation" | "teaser" | "says"` (for the e2e).

### Stats line (pure, `src/electricSheep/statsLines.ts`) **(thresholds and copy my call)**

`statsSheepLines({ count, range, filtersActive, advancedCharting, trackSleepingTime })` →
`{ line: string; tip: "advancedCharting" | "sleepTracking" | null }`:

- `count === 0`: filters on → "nothing matches these filters…"; range not `all` → "no dreams in
  this range…"; else → "no dreams yet…";
- `count < 5`: filters on → "only a handful match, loosen the filters…"; range `day`/`week` → "a
  narrow window, try month or all…"; else → "the charts get more colourful with every dream…";
- `count < 20` → "patterns are starting to show…";
- otherwise → one of a few fun lines, picked by `count % n` (stable, no flicker on re-render).
- `tip`: `advancedCharting` off → advanced charting; else `trackSleepingTime` off → sleep chart;
  else none. The tip renders as a second paragraph with a Settings link. (The sleep chart sits
  above the charts, so its tip says "up top".)

### Copy (`src/electricSheep/copy.ts`)

New: `BUBBLE_CAPTION` (goal 4), `TEASER_COPY.{dream,symbol,optIn}` (the dream and symbol teasers
show the button's own outlined speech bubble icon inline), `STATS_COPY`, `FAQ_SHEEP`,
`SETTINGS_SHEEP.{on,off}` (opted in: "this is how it looks", not yet: "tick the box and it will
look like this") **(my call)**. First drafts in the site's voice; the maintainer polishes later.

## Testing

- Unit: `onLoad`, the `show` event, `statsSheepLines` (every branch).
- E2E (placeholder mode): dreams page — teaser on the resting card when nothing is read, teaser gone
  when another card opens, asking on the teaser card replaces it, reload opens the bottom-most
  interpretation, switched off shows the opt-in teaser and no buttons, phones open nothing; symbols
  page — the same on load; stats/FAQ/Settings — a `data-sheep-says` bubble on desktop (FAQ logged
  out), Settings' hidden while editing. Existing sheep tests updated where their meaning changed.
- Accessible-names spec keeps passing (sheep stay aria-hidden; links have text).

## Left to the builder

Exact copy, the stats thresholds' fine print, the caret/bubble spacing on each page, and the order
of tasks.
