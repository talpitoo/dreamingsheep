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
`{ line: string | null; tip: "advancedCharting" | "sleepTracking" | null }`:

- `count === 0`: filters on → "nothing matches these filters…"; range not `all` → "no dreams in
  this range…"; else → "no dreams yet…";
- `count < 5`: filters on → "only a handful match, loosen the filters…"; range `day`/`week` → "a
  narrow window, try month or all…"; else → "the charts get more colourful with every dream…";
- `count < 20` → "patterns are starting to show…";
- otherwise → `null`, and the sheep says one of `plentyLines(…)` instead: "did you know…?" tips
  about the journal's own features (the one about the home screen with a link to "Use case four:
  Dreaming offline", "read more on the blog"; the one about View as list only while
  advanced charting is on, the one about the sleep chart's smooth box only while bedtime tracking
  is on). `StatsSheep` picks one at random when plenty begins and keeps it while plenty lasts,
  whatever the range or the filters; when the count drops below 20 and comes back, or on another
  visit, it picks again, never the line shown just before (kept in memory only, so a full reload
  may repeat it). **(maintainer, 2026-12-08: it was one of three lines by `count % n`, the same one
  every visit; later the same day: tips only, the fun lines went)**
- `tip`: `advancedCharting` off → advanced charting; else `trackSleepingTime` off → sleep chart;
  else none. The tip renders as a second paragraph with a Settings link.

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

## Round 2 (2026-12-06): phones, the landing page, the navbar search

The maintainer, after seeing round 1:

1. **The navbar search's magnifier becomes a button.** Typing and pressing Enter stays; clicking
   the icon now submits too (same PR).
2. **The sheep and its bubble on phones too, hanging.** Below `md` the sheep is glued to the bottom
   edge of what it belongs to, at its left, turned 180° so it hangs from it; the bubble follows
   below with no left shift, only 16px in on both sides (a little narrower than the cards), moved
   down so the sheep has room and the caret sits just under it. The static sheep (Stats, FAQ,
   Settings) show this way on phones. The same layout **replaces the phone dialog** everywhere, so
   phones get the same onboarding as desktop: a fresh load opens the bottom-most interpretation or
   the teaser there too. (Asked whether i agree: yes. A dialog was the reason nothing opened on
   load on phones; an inline bubble removes it.)
3. **The landing page (logged out) gets a sheep** under the "Join us…" card, saying the site's
   numbers that used to open that card ("Last month we've collected N dreams…", or "No dreams last
   month" when there are none), with the same logic. Its footer, in a darker grey where the caption
   would be, introduces it ("i'm the electric sheep, a dream oracle, your assistant", or similar)
   and **does not mention AI**: new visitors should not take the journal for another AI journal;
   Settings, the Privacy Policy, the Terms and the FAQ describe the AI.

Decisions:

- **On phones a card's sheep hangs only while its bubble shows something** (an interpretation, a
  shrug, the teaser) **(my call)**: a sheep hanging under a closed card would wedge ~60px between
  cards and move the list each time it moves. Its click hides the bubble, and the sheep goes with
  it. On desktop nothing changes: the sheep stands in the margin of the card opened last.
- **Geometry.** The drawing file has transparent margins of 172 / 187 / 192 / 215 px (left, top,
  right, bottom, of 1300). Hanging = `rotate-180`, shifted up by the turned top margin (the file's
  bottom one, 16.54%) inside a frame exactly as tall as the drawing (`aspect-[1300/898]`), pulled
  up across the gap so the base touches the edge above. Its click area is the drawing only: the
  clip now cuts all four margins (it cut two), on both poses. The bubble below it gets `mx-4 mt-3`
  (the caret's 10px plus a little air); on phones the caret moves under the drawing's middle
  (`calc(12.69% - 22px)`: the drawing's centre is at 12.69% of the column, the bubble starts 16px
  in, the caret is 20px wide).
- **Both poses are in the page, CSS picks one** (`hidden md:block` / `md:hidden`): the FAQ and the
  landing page are server-rendered. `data-electric-sheep` says which (`standing` / `hanging`).
- **The phone dialog goes**, with its copy (`DIALOG`) and the cards' `onClose`. The bubble text is
  14px on every width, like the desktop bubble.
- **Footer text**: one darker grey for every bubble's footer (`text-gray-600`, about 6:1 on the
  bubble), the interpretation caption included **(my call)**: the old `text-gray-400` was 2:1 on
  the navbar grey.
- **Landing copy**: the numbers' sentence moves as it is (body text 14px like every bubble);
  the signature is `LANDING_SHEEP_SIGNATURE` in `copy.ts` **(wording my call, a first draft)**.
- **The search button** is a `LabeledIconButton` ("search dreams") in the field's end adornment
  calling the same submit as Enter, its 8px padding cancelled by `-mx-2` so the icon and the
  field's width stay exactly as they were (`edge="end"` widened the field by 4px and nudged the
  whole nav, measured before/after); no `<form>` wrapper (it would reshuffle the menu's flex/grid
  items for no gain).
- The blog post's "on a narrow one it opens in a dialog" and the rules in `CLAUDE.md` follow.

## Round 3 (2026-12-06): a sheep on more pages

The maintainer, after round 2 (all in the same PR):

1. **Stats**: the sheep moves from under the time/type row to under the symbols/recall row (glued to
   the symbols card). Layout only.
2. **Blog**: one hardcoded sheep under the "Support us on Patreon" card, wherever the pagination
   puts it, with a funny line that makes it clear this is a pet project whose hosting comes out of
   the maintainer's pocket.
3. **Symbols**: a user without a single custom symbol (a fresh sign-up, but not only) sees pages of
   built-in symbols and no sheep at all. Then the resting card (the second-to-last, as for the
   teaser) gets a bubble explaining that these are the built-in symbols, chosen in Settings, and
   that you can make your own.
4. **Privacy Policy**: a sheep under the "Contact" card: the official policy ends here, what follows
   ("The Fun Stuff") is just a fun interpretation.
5. **Terms of Service**: left to me; with one there, every page has a sheep, to grow later into an
   assistant (layout only for now).
6. Not the sheep, same PR: two "day with a dream" buttons on the dreams calendar, see
   `2026-12-06-dream-day-jumps-design.md`.

Decisions:

- **Stats**: the `StatsSheep` row comes after the symbols/recall row, in both grids (static and
  advanced). From `sm` up the symbols chart is the left card of that row, so the standing sheep
  leans on it; below `sm` the two cards stack and it hangs from the recall card, the last one
  **(my call: "below the row" taken literally)**.
- **Public pages** (blog, privacy, terms) follow the FAQ and home sheep: plain text, no link,
  nothing about the visitor, and **no word about AI** **(my call, by the home page's reasoning)**.
  Copy in `copy.ts`: `BLOG_PATREON_SHEEP`, `PRIVACY_SHEEP`, `TERMS_SHEEP` **(wording my call, first
  drafts)**.
- **Blog**: rendered after the card whose slug is `support-us-on-patreon`, on whichever page it
  lands. The line nods to the post's own scenario of the site becoming lucid and paying its own
  hosting.
- **Privacy**: between "Contact" and "The Fun Stuff"; it says that only the part above is the
  policy. The "Last updated" dates stay: no policy text changes.
- **Terms**: one sheep under "10. Contact", the end of the terms: there is no fun version of these
  **(placement my call)**.
- **Symbols, "not a single custom symbol"** means the user has none at all, not "none on this
  page": a user with custom symbols on another page sees no explanation **(my reading)**.
  `getSymbolsWithUsage` counts them (`customCount`, one more COUNT in its parallel batch), so the
  answer always comes with the page it is about **(my call: a second client query would go stale
  after a create or a delete)**. A response without it (an older offline copy) counts as unknown;
  offline the sheep is away anyway. With none, every card of the page may carry the sheep, and the
  load decision is unchanged (`onLoad`: no built-in has an interpretation, so it is the teaser on
  the resting card); that teaser is `TEASER_COPY.builtIn`, a link to Settings ("Predefined
  symbols") and a pointer to "New symbol". It shows whether or not the user opted in **(my call: it
  is about symbols, not the AI)**; online only, once per page load, like every teaser.

## Round 4 (2026-12-09): after the first days of v6.1.0

The maintainer's list after using the released sheep (the follow-up PR to #48).

- **A sheep is never dead.** On search results the sheep rests and nothing opens on its own, so on
  a card without an interpretation its click did nothing ("it is not working like usually the
  toggling"; it looked like a pagination bug, and was the same on every page). Now the sheep's
  card always has the teaser: shown, or folded and a click away (`teaserOn`, `toggledTeaser`).
  The card's own bubble (an interpretation, a shrug) still comes first. What opens on its own is
  unchanged **(the rule is my call; the bug report is the maintainer's)**.
- **Stats: "patterns are starting to show" is said of the whole journal only** (the "all" range,
  no filter). With 5 to 19 dreams in a narrower range or behind a filter the journal may be a full
  one, so the sheep says a did-you-know tip there, as with plenty **(my call: the page does not
  know how big the journal is, and one more query for a line of copy is not worth it)**.
- **A welcome on an empty journal**: the dreams page's "No dreams on this day yet." card gets a
  hardcoded sheep with links to the symbols page, Settings, the FAQ and the blog
  (`WELCOME_SHEEP`, `WelcomeSheep.tsx`). "Empty journal" is an empty day with no dream on any other
  day (the day jumps' own two lookups, shared by query key) and none waiting to sync; online only
  **(the detection is my call; the maintainer asked for "freshly signed up users")**.
- **A line that names the button shows it**: the FAQ's sheep and the Settings preview carry the
  card button's outlined speech bubble icon inline, as the teasers do (`AroundSpeechBubble`). The
  blog post's own text is left as it is **(my call: an article, not a placeholder)**.
- Outside the sheep, same PR: the landing page's two posts are hand-picked (`LANDING_BLOGS`),
  part 2 of the backstory points to part 3, and the Predefined symbols card on Settings says what
  the built-in symbols are for.
- **The bubble opens with the click, and waits** (the maintainer's idea, the same day the request
  went to effort `medium` and an answer started taking 4 to 9 seconds instead of 2): the page
  loader turns in the bubble until the answer or the shrug takes its place, and the button keeps
  its hourglass ("both"). The sheep walks over, and the other bubbles and the teaser fold, at the
  click. **My calls:** while it thinks the sheep is not clickable (the ask cannot be taken back);
  a waiting bubble folded by another card's goes on asking and its answer opens it again, as an
  ask in flight always did; the waiting bubble has no caption and no footer, and at 116px it is
  about as tall as a short answer, so the page moves once for those.
