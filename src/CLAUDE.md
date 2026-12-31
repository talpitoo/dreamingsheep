# src/ — app architecture & conventions

Plain **Next.js 16 pages router** on Node 22 (Blitz removed 2026-08 — design in
[docs/superpowers/specs/2026-08-02-blitz-removal-design.md](../docs/superpowers/specs/2026-08-02-blitz-removal-design.md)).
Domain-driven layout: `src/<entity>/{queries,mutations,components,validations.ts}`.
Shared UI + the owned RPC/session core in `src/core/` and `src/auth/session/`.
See root [CLAUDE.md](../CLAUDE.md) for the frozen-deps policy.

## RPC pattern (owned core, Blitz-shaped)

- Queries/mutations are plain files served over `POST /api/rpc/<filename>` by
  `src/pages/api/rpc/[endpoint].ts`:
  `resolver.pipe(resolver.zod(Schema), resolver.authorize(), async (input, ctx) => …)`
  with `resolver` from `src/core/resolver`.
  **Every file in a `queries/`/`mutations/` folder is a public HTTP endpoint** —
  even a bare exported function; it must carry `resolver.authorize()` and do its
  own scoping, because client-supplied `where`/`id` inputs are attacker-controlled —
  **and it must be registered in `src/core/rpc-registry.ts`** (a unit test,
  `rpc-registry.test.ts`, fails the build-time suite if the two drift).
- **Every dream/symbol/sleepingTime query AND mutation is scoped to the
  logged-in user** — e.g. `getDreams` ANDs `{ userId }` onto the filter, `deleteDream`
  deletes `{ id, userId }`, `updateDream` checks ownership first. Symbols
  visibility rule: `builtIn: true` (shared, toggled per-user via `relatedTo`)
  OR `authorId = userId` (private creations); user symbols can never become
  built-in (`createSymbol`/`updateSymbol` force `builtIn: false`), and built-ins
  can never be edited/deleted via RPC. `getUsers` is ADMIN-only.
- The **only** legitimate cross-user aggregation is the public homepage's stats,
  computed server-side in `src/pages/index.tsx` `getServerSideProps` (counts +
  a raw SQL top-3 of built-in symbols) — **never pass dream rows as page props**;
  they end up serialized in the public HTML (see issue #11). The
  `test/e2e/isolation.e2e.test.ts` suite guards these rules with two users.
- Client side: `useQuery` / `usePaginatedQuery` / `useMutation` / `invalidateQuery`
  from `src/core/rpc-client` (Blitz-shaped tuples, suspense on by default,
  superjson wire format so `Date` params survive). Components never import
  resolver files — they import the typed stubs from `src/<entity>/client`
  (`src/auth/client-mutations` for auth). Session state: `useSession()` /
  `getAntiCSRFToken()` from `src/auth/client`.
- `getDreams` accepts a Prisma-shaped `{ where, orderBy, skip, take }` built on
  the **client** (see search page) — reuse it before writing a new endpoint.
- A resolver never passes a client-supplied `include` or `select` to Prisma (a nested include is
  not covered by the `userId` scope on the top-level `where`); `getDreams` fixes its include on
  the server. A mutation that links rows by a client-supplied id (a dream's symbols) links only
  rows the user may use (`allowedSymbolIds`); `updateUser` relates only built-in or own symbols,
  and a mutation never returns `hashedPassword` (`updateUser` uses the `getCurrentUser` select).
  `updateUser` writes no email: the address is confirmed by mail at signup and is a disabled
  field in Settings, so the `UpdateUser` schema has none and a request cannot name one.
- A resolver never passes a client-supplied `where` or `orderBy` to Prisma as it came. It goes
  through `src/core/clientFilter.ts` first (`dreamWhere`, `symbolWhere`, `sleepingTimeWhere`,
  `clientOrderBy`): a filter may name the model's own columns only, because a relation filter is
  not covered by the `userId` scope either (the row count would answer questions about other
  users' rows). Two relations have a rule, the two the app sends: a dream's `symbols` by the
  symbols' own columns, and a symbol's `relatedTo`, which always means the session user. Anything
  else is a 400 (`ClientFilterError`). The column list comes from the Prisma schema, so a new
  relation is closed until it gets a rule there; a new endpoint that takes a `where` uses these
  helpers. `getUsers` (ADMIN-only) is the one exception.
- `handleRpc` (`src/core/rpc-server.ts`) checks what a request carries before any endpoint runs.
  A number past `Number.MAX_SAFE_INTEGER` (or an infinite one), wherever it is in the request, is
  a 400 (`NumberOutOfRangeError`): an id, a `skip`, a page taken from an address (Search's
  `?page=`) or a number inside a client filter never reaches Prisma that large. A request that
  holds more than `MAX_VALUES` (100,000) values, each counted as often as it is reached (superjson
  can put one object in several places of a request, even inside itself), is a 413
  (`RequestTooLargeError`). No id, count, page or mood of this app comes near the first, and its
  largest request (the Settings row with its symbols) holds a few thousand values; an endpoint's
  own schema still checks the rest (a whole number, its range).
- Zod schemas for form/mutation payloads live in `src/<entity>/validations.ts`.

## Pages (src/pages/)

- Every page follows the same skeleton: a `BlitzPage`-typed component (the
  historical alias of `AppPage` from `src/core/types`) +
  `Page.authenticate = true|false` + `Page.getLayout = <Layout title=…>` +
  `Suspense fallback={<LoadingSpiral />}`. The `_app` AuthGuard honors
  `authenticate`/`redirectAuthenticatedTo` and keeps private page bodies
  client-only (server-side query data is `undefined` by design). Route helpers
  come from `src/routes.ts` (hand-written manifest, tested against the pages dir).
- Shared visual pattern: sheep PNG (`public/assets/sheep-<page>.png`) in a
  `md={2}/md={8}` MUI Grid, then `<PageTitle image={title<Page>} text="…" />`
  (`src/core/components/PageTitle.tsx`): an `h1.heading` (or a `div` on blog
  articles) with the handwritten title PNG (`title-<page>.png`) + `sr-only` text,
  and the text shown instead whenever the image fails or arrives as the offline
  worker's 1×1 stand-in — a title that cannot draw itself writes itself. Without an image the
  title is its text (an error page's status: only the 404 has a drawing, `title-404.png`).
- **The error pages** (the 404, `_error`, and the two crash fallbacks in `_app`) share
  `CustomErrorContainer` (`src/core/components/`): the error sheep and the site's name, the
  status code as the `PageTitle` (handwritten on the 404, `titlePicture`; any other status is
  its digits), a grey card (a title and whatever the page says) and, under
  it, the `WayBackSheep` (`src/electricSheep/components/`): a hardcoded line with links back
  (`ERROR_SHEEP` in `copy.ts`: the home page, the FAQ and the blog for a visitor; the journal
  and Search for someone logged in, decided after mount). No query, no tips, no chat box, so it
  also works on a page that crashed. **A link out of the app's error boundary leads somewhere**
  (`AppErrorBoundary` in `_app`): the boundary keeps what it caught until it is told to let go,
  so the address is its reset key (the sheep's links, the top bar and the footer changed the
  address and left the error page standing, the login a private page shows a visitor too), and
  a reset forgets the queries that failed (`resetQueries`), or the way back to the crashed page
  would show its error from the cache. E2E: `test/e2e/public.e2e.test.ts` ("a page that could
  not be shown"). The container is `my-auto` in Layout's column: the page is
  centered between the top (bar) and the footer when the window has room, and keeps its own
  padding at the top for a visitor, who has no top bar. `noindex` comes with the container.
- **The footer's stripe says which page is shown** (maintainer, 2026-12-19: logged out it is all
  the navigation there is): `activeFooterLink(pathname)` (`src/core/layouts/footerNav.ts`) names
  the link, "Home" on `/` and on the journal, "Blog" on the index and on every post, none on a
  page the stripe does not link to. That link has the colour of the stripe's own words instead
  of a link's red (`text-inherit`, `data-here`), and nothing else marks it: a white card behind
  it and bold were built first and taken out the same day. The separators are slashes.
  `aria-current="page"` only where the link is this very address. The stripe ends with `top^`
  (maintainer, 2026-12-31): a button that looks like a link and scrolls the page to its top, so
  no `#top` ever stays in an address. **The stripe is a component
  of its own (`FooterStripe`) and `Footer` has no state and reads no router**: the quote above
  the stripe is a Suspense boundary that waits for who is logged in, and a `Footer` that renders
  again while the page hydrates makes React throw that boundary's markup away ("This Suspense
  boundary received an update before it finished hydrating": the first version kept a
  measurement in `Footer`'s state and did that to every visitor's home page). E2E:
  `test/e2e/footer.e2e.test.ts`, the hydration with a late answer among it.
- **Under the stripe, the sustainability bar** (maintainer, 2026-12-22: "plain dollars, a plain
  progress bar"): on every page, for everyone, how much of what the site costs a month its
  patrons cover (a `<progress>`, `.sustainability-bar` in `index.css`), its sentence and a link
  to the post "Support us on Patreon". `SustainabilityBar` in `Footer.tsx`, no state, like the
  stripe. The two numbers, in whole dollars, are `src/core/sustainability.ts`: the whole editing
  interface, and a release shows a change. E2E: the same file.
- Key pages: `dreams/` (journal + calendar), `search/` (advanced search),
  `stats/` (charts), `settings/`, `symbols/`, `blog/` + `faq/` (hardcoded TSX
  content, playful lowercase-"i" copy; the electric sheep's bubble is the exception, see below).
- **Card links**: `?id=<card>` on every page names one card (`src/core/cardLink.ts`): a row's
  id on the dreams, search and symbols pages, a slug on the hand-written ones (the registry
  `src/core/cards.ts`: every card of the FAQ, the Privacy Policy, the Terms of Service and
  Settings, with the one sentence the electric sheep knows about it; `cards.test.ts` fails when a
  page and the registry name different cards), a post's slug on the blog index. The named card
  scrolls into view (in a tab that is not looked at, a link opened in a new tab, once it is:
  `whenVisible`, since a hidden tab does not scroll smoothly when asked) and takes the
  **expanded state**: as wide as a card in edit mode (`EXPANDED`),
  still grey, never opened for editing (white is for edit mode and the new dream / new symbol
  forms only: maintainer, 2026-12-11). `useLinkedCard` is one card's side of it, `LinkedCard`
  the card of a hand-written page (`data-card-id`, `data-card-expanded`). The card the electric
  sheep stands on is in that state too, on every page: in a list `useSheepCardFold`'s `wide`, on
  a hand-written page the `LinkedCard` with `rests` (the sheep's usual spot: that card renders
  the resting sheep itself, `cardSheep` in `sheepPlacement.ts` says which card has the sheep and
  is wide), on Settings `cardLook` in `UpdateUserForm`. A lone card stays as it is (the card
  that says a list is empty, a blog post), and so do Stats and the home page. A card's own "… more" /
  "less" (`MoreLess`) names it in the address too, in place: no step in the browser's history, no
  jump to the top of the page. A card that its "… more" names comes into view from its own top,
  like a linked one (`useLinkedCard` scrolls to whatever becomes the named card; the speech
  bubble button is the one that does not, below). It reads as the end of the text it belongs to, not as a button (maintainer, 2026-12-10):
  that text's colour, a little smaller, no caret; on a dream in place of the cut's ellipsis,
  right after the last word of a third line that ends midway and laid over the end of a full one
  (`lastLineEnd` in `DreamList` measures where the text ends, again when the card's width
  changes; the room "… more" needs there is its words' own, without the padding it carries at
  the right edge), on a symbol right after its one-line note (alone when there is
  no note: its dreams are the more), and "less" after the last word of the whole text: of a
  symbol's note too, or after the last of its dreams when it has no note, never down in the row
  of a card's buttons ("concatenated just like the more link, so not in the footer"). Only one
  card can be named, so only one is expanded. In a list that is the electric sheep's card (below):
  for everyone on the tour one card of a list is expanded without a link, the one the sheep rests
  on. There "less" folds the card's text and nothing else (`useSheepCardFold` in
  `useSheepPlacement.ts`; maintainer, 2026-12-11: "the sheep + bubble would stay attached to the
  card regardless if it is folded or not"): the card keeps its width, the sheep, its bubble and
  its name in the address, and its "… more" unfolds it again; so does a link that comes to name
  it. What "less" folds is above the click, so the folded card and the sheep's bubble are
  brought into view (`showSheep`), or on a long dream they would be left above the window. On a dream it is offered where the
  text is longer than the three lines a resting card shows, on a symbol where there is a note or
  dreams to fold. Without a sheep (offline) "less" takes the card's name out of the address, as
  it always did. A slug is an address:
  once released it does not change. E2E: `test/e2e/card-links.e2e.test.ts`.
- **The FAQ's box** (maintainer, 2026-12-22: "type to find a question..."): the Symbols page's
  box to look at, but a filter, not a jump: the cards without every word typed go as you type
  (`CardFilter.tsx`; the rules, pure and unit-tested, in `src/core/cardFilter.ts`: any order, the
  start of a word too, capitals, accents and curly quotes do not count). Every `LinkedCard` inside
  `CardFilterProvider` reads its own text (`textContent`: question and answer as shown) and hides
  itself, the sheep under it with it; outside a provider a card never hides, so the other
  hand-written pages are as they were. The cards keep being written by hand inside their
  `LinkedCard` (`siteText.ts` reads them from the source). Nothing in the address, nothing sent;
  `PAGE_NOTES` tells the sheep about the box. A card says whether it shows only while something is
  typed: a state change in the provider while the page hydrates would render the page again
  (Gotchas). The corner says "3 of 16" while filtering, and a card says so when nothing is left
  (`CardFilterEmpty`); Escape empties the box, and so does a link to a card the words hide (the
  electric sheep's, on the page itself: the card is shown, expanded and scrolled to; the box is
  emptied in the render that names it, so it is shown when it scrolls). **The words typed are marked** in the cards left
  (maintainer, 2026-12-22: "primary bg and white text", so a word inside a link shows too) with
  the CSS Custom Highlight API: ranges registered as `card-filter` (`CSS.highlights`), drawn by
  `::highlight(card-filter)` in `index.css`, so the page's text and React's markup stay as they
  are. `wordRanges` (`cardFilter.ts`, unit-tested) finds them with the same folding as the
  filter, accents and all. A browser without the API (the e2e suite's Chrome 105) filters
  without marks. The FAQ's pictures: `scripts/faq-pictures.mjs`. E2E:
  `test/e2e/public.e2e.test.ts`.
- **A symbol's picture on its card** (maintainer, 2026-12-20; the user's own symbols, the only ones
  with an upload): a small square at the card's left (`SymbolCard`'s `thumb`), resting and
  expanded alike. From `sm` up it is 85px and stands beside the name and the row under it (the
  note and the buttons resting, the whole note expanded; the dreams and the buttons then take the
  card's width); below `sm` it is 56px beside the name only, the name at the top (`self-start`),
  so the buttons keep the card's width. Edit mode shows the picture whole in the form instead, so
  the square goes away there. A card without a picture is laid out as before.
- **The landing page's floating pictures** (maintainer, 2026-12-21: "a secondary parallax swiper
  on top of the devices slider, same prev/next controlling it but moves faster"; `SwiperFloaters`,
  `DEVICES_LAYER` from `md` up): cards of the app and the pages' sheep over the carousel's devices, in a band as
  wide as the window, not the container (`w-screen`, centred on the devices) and as tall as the
  carousel. The band cuts nothing and nothing fades (maintainer, 2026-12-30; its top and bottom
  40px faded out before): a picture that reaches past the carousel lies over what is above or
  below it until the next click, and `Layout`'s `overflow-x-hidden` cuts what leaves the window
  sideways. **The list is
  `src/core/components/floaters.ts`, and it is the whole editing interface**: a line is a picture
  with its place at rest (`x` in % of the window's width, so a wider window spreads them around
  the devices; `y` in % of the devices' height), its `zoom`, `blur`, `speed` and `turn`; a group
  of lines for each pair of the carousel; `WIDTH`, `PULL` (how quickly they follow a click) and
  `BOB` (how far they bob at rest) above it. Close ones are large, blurred and fast, far ones
  small and slow, and all of them are faster than the screenshots: at `speed` 1 a picture has
  just left the window when the next group is at rest. How it moves: the tablet's swiper says
  `realIndexChange`, `slidesGone` counts which way it went (the carousel loops: its last slide to
  its first is one forward), one number, the position in steps, glides there (`glide`, a spring
  that never swings past), and in each animation frame every picture is put where `stepsAway`
  says its group is, by `transform` (`src/core/helpers/parallax.ts`, unit-tested). Decoration and
  nothing else: made after mount and only in its layer's windows (not in the page a server sends,
  none of its pictures fetched elsewhere), `aria-hidden`, `pointer-events-none`, over the carousel
  and under the prev / next buttons, and with `prefers-reduced-motion` no gliding and no bobbing.
  **A light version below `md`** (maintainer, 2026-12-22; `SLIDES_LAYER`): the pages' sheep only,
  over the phone's carousel of slides, along its top and bottom and mostly off its middle, a group
  per slide (`PHONE_FLOATERS`, `PHONE_WIDTH` in the same file; `y` there is in % of the
  carousel's 5:7 box). **Two versions of the carousel, phone and desktop** (maintainer,
  2026-12-22: "just mobile/desktop"): the phone's slides, 480 x 672 at most, below `md`, the
  devices from `md` up; the small devices (320 x 240) between `sm` and `md` are gone. The phone
  carousel's first slide is `landing/slide-devices-scatter.png` (2026-12-22): the devices in the
  middle of a 5:7 picture, the charts and three more cards scattered around them, no sheep but the
  symbols list's (`ONLY=slide-devices-scatter`, `PHONE_SEED` picks the throw). The
  cards are `public/assets/landing/card-*.png`, the slides' scenes without the sheep
  (`scripts/ad-images.mjs`, `ONLY=card-`; the dream form's slide and the symbols list's float as
  they are); the sheep are `landing/small-sheep-*.png`, 480px copies of the pages' own (the same
  script, `ONLY=small-sheep-`, makes one for each that `floaters.ts` imports). **Lazy**
  (maintainer, 2026-12-21): the pictures move from the start, and each is fetched only once the
  band is near the window (half a window's height) and the picture is on screen, or its group is
  the one a click is going to (all of that group at the click); it fades in when it has arrived
  and stays. A visitor who never clicks fetches the first group's (about 0.9 MB), every group
  2.45 MB. A group's pictures have
  nothing to do with its pair of screenshots (maintainer, 2026-12-21: no symbols sheep because
  the symbols page is in view). E2E: `test/e2e/landing-floaters.e2e.test.ts`
  (it names no picture: the list is free to change).
- **Day jumps** on the dreams calendar (`src/dreams/components/DreamDayJumps.tsx`, design in
  [docs/superpowers/specs/2026-12-06-dream-day-jumps-design.md](../docs/superpowers/specs/2026-12-06-dream-day-jumps-design.md)):
  two white tabs glued outside its white box (square on that side, tucked 3px over its edge),
  "« previous day with a dream" on the left edge 16px up from the bottom, "next »" on the right
  edge 16px down from the top, their text running up the edge. Each is one
  `getDreams` lookup (`take: 1`; the day's bounds in the browser's zone, `dreamDayAroundParams` in
  `src/dreams/utils/dreamDays.ts`) asked as soon as a day shows, under a query key of its own; a
  tab is disabled until this day's own answer is in, greyed when there is nothing that way (its
  text only: the white stays), and hidden offline. The text is turned on a span inside the button: older browsers keep a button's
  own `writing-mode` horizontal. The page's `overflow-x-hidden` (it trims the calendar's sides at
  320px) wraps the calendar alone, so the tabs outside it are not cut. E2E:
  `test/e2e/day-jumps.e2e.test.ts`, `[data-day-jump="previous"]` / `"next"`.
- **Styling**: Tailwind classes for layout, spacing and responsive behaviour;
  `src/styles/Theme.ts` for how MUI components look; `style={}` only for values
  computed at runtime (one place: the measured scale in `SymbolsRadioList`).
  **`sx` is forbidden** — ESLint errors on it (issue #1). Breakpoints are MUI's own
  (`sm` 600 / `md` 900 / `lg` 1200); `xsmax:` is ≤ 320 **inclusive** and `hover:`
  applies on touch too, both via `@custom-variant`. The important modifier is a
  suffix: `min-w-[48px]!`. Utilities reach inside MUI portals (dialogs, menus,
  poppers) — they did not under the old `important: "#__next"` scoping.
- **Icon-only controls say what they do**: an icon button is a `LabeledIconButton`
  (`src/core/components/`; `label` is its aria-label and its MUI Tooltip), an icon-only toggle
  gets a `title` in its icon list (`MOOD_ICONS`), which `ToggleButtonField` turns into both.
  Lowercase labels ("edit dream", "delete symbol"). `test/e2e/accessible-names.e2e.test.ts`
  fails on any visible button or link without a name.
- **A video from YouTube is a `YouTubeVideo`** (`src/core/components/`): a box with the video's
  name and a play button, and only the press loads the privacy-enhanced player, which starts. The
  Privacy Policy names no YouTube, so no page asks YouTube for anything on its own load: no plain
  `<iframe>`, no thumbnail. `test/e2e/public.e2e.test.ts` ("videos from YouTube") checks both.
- When replacing an `sx`, do not assume it was doing anything: `sx` lands in
  `@layer mui` where a more specific MUI rule can outrank it, and a utility never
  loses that contest. Two `sx` props in this codebase were dead and would have come
  alive as classes. Check the computed value before and after.

## Forms (src/core/components/)

react-hook-form + zod through the shared `<Form>` wrapper (`Form.tsx`, exports
`FORM_ERROR`/`FORM_RESET`). Field building blocks: `LabeledTextField`,
`CheckboxField`, `ToggleButtonField` (icon toggle groups fed by
`FAVORITE_ICONS/TIME_ICONS/MOOD_ICONS/RECALL_ICONS/TYPE_ICONS` from
`src/core/helpers/icons.ts`), `SymbolsRadioList` (predefined symbols grid),
`src/dreams/components/SymbolsAutocomplete` (freeSolo symbol picker that can
create a symbol on the fly via `CreateInstantSymbolContext`).

- **Settings page pattern**: `src/users/components/UpdateUserForm.tsx` is a stack
  of `<Form id=…>` cards sharing one `editForm: FormType` state — a pencil
  IconButton switches a card into edit mode (and names it in the address, in place, so the
  electric sheep comes under it: `onClickEdit`; the effect that opens a _linked_ card leaves a
  card its own pencil opened alone, or a box ticked right after the click would not count),
  Cancel `reset()`s it. To add a
  setting: extend the `FormType` union, clone a card (the "bedtime" card is the
  simplest checkbox example), add the field to `UpdateUser` zod schema (optional: left out
  means "keep what is stored") + `updateUser` mutation + `settingsPayload` (the card's own
  field) + `getCurrentUser` select if needed page-side.
- **A Settings save stays on the page** (since 2026-12-19; a full reload before, from 2023-11).
  Three things replaced the reload. (1) A card sends its own fields only: its form holds the
  whole row as it was when the form was made, `settingsPayload(form, stored, edited, consent)`
  (`src/users/settingsPayload.ts`) picks `id` and the card's own field out of it (the
  username is the Account card's, and no other card sends one: every card did at first, and a
  tab that had not heard of a new name put the old one back; ids only for the symbols; the
  opt-in only after a click on its box, with `CONSENT_VERSION`), and `updateUser` leaves alone
  what a request does not name. (2)
  `refreshAfterSettingsSave` (`src/settings/afterSave.ts`) does to the query cache what the reload
  did: queries nothing reads and offline mode does not keep are removed, everything else is
  invalidated (what is on screen refetches; the card waits only for `getUser`, `getCurrentUser`
  and the picker's list, not for the export card's whole journal), and the dream form's picker
  list (`[AUTOCOMPLETE_SYMBOLS_QUERY_KEY]`) is fetched again at once, after a request for it
  that left before the save is cancelled. (3) The page counts its saves and hands the count to
  `UpdateUserForm` (`saves`), which keys the five `updateUser` forms by it: a form reads
  `initialValues` once, so after a save each is made anew from the row the server now has. A
  refetch at any other time (the window's focus) reaches the forms as `initialValues` and never
  an edit in progress. `SymbolsRadioList` shows the form's own value (`watch("relatedSymbols")`),
  not a copy of it in state: Cancel used to leave a cancelled click showing, and the next Update
  saved it. The Change password card has a mutation of its own and the same ending: its
  buttons wait for the change and for the page's refresh after it (`settling`, shared with the
  other cards), because until the card closes its fields hold the old current password. E2E:
  `test/e2e/settings-soft-save.e2e.test.ts` (one document per test; the picker's request held
  back where "at once" is the claim, and the refresh where the buttons have to wait).
- **The journal as a PDF** (Settings, "Your data"; `src/settings/components/ExportDreams`): the
  link makes the PDF and downloads it, at the click (maintainer, 2026-12-24; a dialog with the
  whole journal in it and a Download button of its own before). The PDF is markup printed by the
  server (`/api/settings/html-to-image`, puppeteer, A4) as the browser sends it, and the charts
  are drawn in the browser as wide as what holds them: the dialog was where they were drawn, so
  a PDF made on a phone had charts a few pixels wide. Now the pages are drawn off the screen
  while a PDF is being made, always 1152px wide (the dialog's width in a wide desktop window:
  the PDF is the one a desktop always got), and sent when Google's five charts have each said
  `ready` (`onDrawn`), or after twenty seconds as they are. The link is disabled with an hourglass
  meanwhile, and an alert says so when no PDF came back: the server said no, the connection went,
  or two minutes passed without an answer (`PDF_WAIT_MS`: the link has no Cancel, so a request
  that never ends must not hold it). Styles in the pages are inline
  (`helper.ts`): the server gets no stylesheet. E2E: `test/e2e/export-pdf.e2e.test.ts` (the
  first test lets the real endpoint print).
- **Symbol pickers key their options by id** (`SymbolsAutocomplete`, `SymbolJumpAutocomplete`:
  `key` after the spread of MUI's props). MUI's own key is the label, and names are not unique: a
  built-in symbol and one of the user's own by the same name, both switched on, were listed
  several times over.
- **Search pattern**: `src/pages/search/index.tsx` keeps all filters in URL query
  params (comma-joined, `encodeURI`d); `SearchList` translates them into a Prisma
  `where` with `AND`/`OR`/`in` clauses; `DreamSearchForm` is the collapsible
  advanced form. The time range is one of the filters, with Stats' own buttons and
  date pickers (`RangeButtons`, `RangeWindow`) and Stats' own address format
  (`rangeFromQuery` / `rangeToQuery` in `src/stats/helpers/range.ts`): "all" is the
  absence of a range on Search, and is always said in the "View stats" link (without
  one Stats would use the range it remembers). So a Search link and a Stats link
  with the same filters count the same dreams. **A filter applies as it is clicked**
  (maintainer, 2026-12-11, like on Stats): the range, a toggle, a symbol, each with the
  words that are in the box, in place (`router.replace`: five toggles are not five steps
  back). The words themselves wait for the search button or Enter (`router.push`), and
  nothing is searched while a from–to window has one of its two days
  (`searchesAtOnce` in `src/dreams/utils/searchAtOnce.ts`, called from the form's
  `SearchAtOnce`). Such a window is no range, in an address as on the search button: that
  search finds everything, and the form is filled with what was searched, so it says "all".
  The page's own symbols query keeps its previous data meanwhile, so the form (and its open
  panel) stays mounted across the round trip through the address. And
  the form is filled from the address only when the address is somebody else's (Back, a
  link, the navbar's search): one it asked for itself tells it nothing new, and filling it
  again took away what was typed meanwhile, the first letters of the next symbol right
  after one was picked (`askedFor` / `arrivedAt`, same file; browser-tested). The navbar's
  search is as it was.
- **A link to the page one is on** mounts nothing, so a page that reads its address on
  arrival has to read it again: `useSamePageArrivals` (`src/core/hooks/`) counts such
  arrivals (non-shallow route changes that end on the same pathname; the page's own
  shallow rewrites are not arrivals). Stats depends on it for its range and, with advanced
  charting, its filters: a "Stats: last week" link under an answer of the electric sheep,
  clicked on Stats, did nothing before.

## Stats & charts (src/stats/, src/pages/stats/)

- Data: one `getDreams` fetch (server-filtered by `dreamAt` range), then
  **client-side aggregation** in `setChartsData()`
  (`src/stats/helpers/chartsData.ts`; moment-based daily buckets,
  zero/middle-filling for gaps). No server-side groupBy for time series.
- `StatGoogleChart` (react-google-charts): chart type + options keyed by
  `type: "dream" | "mood" | "time" | "type" | "recall"`; `isPdf` variant renders
  bare (used by the PDF export in `src/settings/components/ExportDreams` /
  puppeteer) and says when Google has drawn it (`onDrawn`). Remounts on window resize via a
  `key` hack.
- `StatSymbolChart`: d3 bubble-pack of symbol usage.
- The range ToggleButtonGroup (`day`/`week`/`month`/`custom`/`all`, default
  `month`, defined in `src/stats/helpers/range.ts`) drives the query window and is
  remembered in `sessionStorage` — built for issues #6/#7. `custom` is a from–to
  window backed by two `DreamDatePicker`s (dream-highlighted, in a `Collapse`
  under the toggle card). One source of truth for the window:
  `resolveRangeBounds()` (query `{gte,lte}`, or null for `all`) and
  `resolveChartWindow()` (inclusive day span for the chart zero-fill) — used by
  the three query sites (`StaticStatsCharts`, `AdvancedStats`, `SleepChart`) and
  the two chart helpers (`chartsData`, `sleepChartData`). Preset math is identical
  to the old inline logic (guarded by `range.test.ts` + the helper tests).
- `DreamDatePicker`/`DreamCalendarDay` (`src/dreams/components/`): the
  dream-highlighted calendar day styling, shared by the dreams-page calendar and
  the stats from–to pickers (dream days tinted, today cyan, selected primary).
- **Advanced charting** (opt-in via `User.advancedCharting` on Settings): the
  Stats page _replaces_ the static grid with `AdvancedStats` — a search-page-style
  filter panel (live, debounced, no submit) toggled by the "Advanced" button next
  to the range buttons (MUI `Collapse` keeps the form mounted, so active filter
  values survive collapsing; panel state persists in `sessionStorage`), a
  "N matching dreams" caption, and the same six facet charts as the static grid,
  fed by the _filtered_ subset (reusing `StatGoogleChart`/`StatSymbolChart` +
  `setChartsData`). Filter values persist in `sessionStorage`; "View as list"
  deep-links to Search via the shared URL param format.
- **Calendar view** (maintainer, 2026-12-19: "like github's contribution chart"; advanced charting
  only): the dreams, mood and recall cards each have a "calendar" checkbox (the header of the
  symbols chart's "custom only"; `StatGoogleChart`'s `calendar` prop, which only `AdvancedStats`
  passes: the static grid and the PDF have none; a tip of the tour names it while advanced charting
  is on). The count's card says "dreams" (`title` in `StatGoogleChart`; `dream` stays its key: the
  storage key, `data-stat-calendar`). Ticked, the card shows `StatCalendar` instead of
  the chart: the same days (`setChartsData`'s `calendar`, one `CalendarDay` per day of the
  window), a square per day, a week per column, Monday on top, in the chart's own colour (`COLOR`:
  the mood chart's, and Google's first series colour for the other two). The strength of a square
  is its opacity (`squareOpacity`): dreams in four steps up to the range's busiest day, mood 1–5
  as 0.2–1, recall blurry / N/A / clear as 0.2 / 0.6 / 1; **a day without a dream is an empty
  square**, where the line charts draw the middle value. A day's recall is an average with N/A
  as the middle, so a blurry dream and a clear one come to the middle too: its square says
  "mixed", and "N/A" only when none of the day's dreams says (`CalendarDay.recalled`). Each box
  is remembered on its own for
  the tab (`statCalendarStorageKey`), and changes nothing but its own card: same query, same
  range, same filters. **One row of weeks, however long the range** (maintainer, 2026-12-19: a
  row per year was built first and taken out the same day): squares are 12 to 20px, as large as
  fits, and a range too long for its card scrolls sideways inside it, starting at the newest day,
  the weekday labels `sticky`, a slim scrollbar under the squares (`SCROLLBAR`: drawn by the page
  where a browser allows it, so it is there before anyone scrolls). The legend is at the right
  edge. `src/stats/helpers/calendar.ts` is the pure part (`calendarWeeks`: where each square
  goes; a month's name above the first column that starts in it, a January named by its year,
  a name left out where it would run into the next; `squareTitle` is a square's native tooltip,
  `calendarSummary` the sentence that names the whole picture, `role="img"`). Layout is one CSS
  grid; `style` holds only what is counted at runtime (the number of columns, the column and
  row of a square or a label, a colour), what is fixed is a class. The square of a day is
  `[data-day]` with `data-strength`, the newest one `[data-newest]`, the calendar
  `[data-stat-calendar="dream"|"mood"|"recall"]`. Nothing of it is sent to the electric sheep
  (`PAGE_NOTES` says what the checkbox is; the view block is as it was). E2E:
  `test/e2e/stats-calendar.e2e.test.ts`.
- **Sleep chart** (`SleepChart`, shown only when `User.trackSleepingTime` is on):
  full-width row in _both_ static and advanced views (below the filter panel in
  the advanced one); range-driven but independent of the dream filters. Two styles behind a "smooth" checkbox
  (persisted in `sessionStorage`): floating bars (CandlestickChart trick:
  low=open=bedtime, close=high=wake-up) or a mid-sleep line with interval-area
  band. Clock y-axis via `{v, f}` ticks; evening bedtimes are plotted as
  negative offsets from midnight (`sleepChartData.ts`). Rows are NIGHT-ANCHORED
  (spec: 2026-08-09-sleep-night-anchoring-design.md): row N's bedtime belongs to
  the night N→N+1 whatever the clock says (23:00 = before midnight, 02:00 = after);
  each chart column pairs day D's wake-up with day D−1's bedtime (legacy same-row
  entries as fallback); incomplete nights render as gaps. The bedtime "now" button
  files after-midnight presses (before noon) to the previous day's row with a 🌙
  toast — picker-typed values always respect the viewed page. Data via
  `getSleepingTimes` (fetched one extra day before the window so the first night
  finds its bedtime).

## Offline (src/core/offline/, src/dreams/offline/, public/sw.js)

Design and every review ruling:
[docs/superpowers/specs/2026-09-27-offline-pwa-design.md](../docs/superpowers/specs/2026-09-27-offline-pwa-design.md).
Rules of the road are in the root [CLAUDE.md](../CLAUDE.md#offline-mode-pwa--a-first-class-feature-never-a-side-effect);
this is how it is built.

- **Online status**: `useOnlineStatus()` / `isBrowserOnline()` (`onlineStatus.ts`) mirror
  `navigator.onLine` and the `online`/`offline` events — the only signal there is.
  `OfflineSupport` (mounted once in `_app`) toggles `html[data-offline]` (→ `img { filter: grayscale(1) }` in `index.css`), renders the corner ribbon and the one-slot notification
  snackbar (`offlineNotice.ts`); `OfflineBanner` renders in-flow under the header via `Layout`,
  `syncStatus.ts` carries the "log in again" state between them.
- **Query persistence** (`persistedQueries.ts`; pure encode/select/decode in `querySnapshot.ts`):
  allowlisted react-query results are mirrored into `localStorage` `ds.queries.<userId>` (budget
  1.5 MB, 256 KB per entry, newest 50, priority keys first, debounced 1 s, written only while the
  cookie still names that user) and hydrated at boot from the **cookie's** userId — not
  `useSession()`, whose store lags one render behind. Boot comes before React hydrates, so an
  allowlisted query (`getCurrentUser` first of all) can answer on the browser's first render while
  the server rendered the page without it: markup that depends on it waits for mount, or every
  logged-in load fails hydration (the footer's quote does, `Footer.tsx`). Allowlisted keys get
  `cacheTime: Infinity`
  so a cached day never silently expires offline, and `OfflineSupport` clears the QueryClient when
  the cookie user changes under an open tab. `getDreams` is kept only in its paginated form
  (`take` in the params): the whole-journal stats/search variants are never shown offline, and
  the dreams calendar's day jumps (`take: 1`) ask under a key of their own (`dreamDayAround`) so
  they never crowd the cached days out; a sync that sent a dream invalidates them along with
  `getDreams` (`DREAM_DAY_AROUND_KEY`, `src/dreams/client.ts`). The dreams page prefetches the symbol picker's list once per session so symbols can be attached
  offline even if the picker was never opened online. **react-query v4 offline semantics**: a paused query
  returns `data: undefined` WITHOUT suspending — every `useQuery` reachable offline needs the
  `hasCached` / `enabled: online || hasCached` guard and must tolerate `undefined`;
  `keepPreviousData` passes another day's data off as this one's (see `DreamsList`).
- **Outbox + sync** (`src/dreams/offline/`): `outbox.ts` keeps `ds.outbox.<userId>` (a superjson
  array of `PendingDream`; every write re-reads storage first; elements that lost their shape are
  dropped on read). Error classification in `syncOutbox`: `TypeError` → blocked;
  Authentication/CSRF → authRequired; Zod/403/404/other 4xx → parked with `lastError` (retry
  button on the pending card); 408/429/502–504 and a non-JSON 2xx/3xx (captive portal, proxy
  page) → blocked without spending attempts; anything else → up to 10 counted attempts. `syncRunner.ts`: `runSync` (per-tab guard + Web Lock
  `ds.outbox.sync.<userId>`, `ifAvailable`, 60 s retry while blocked online) and `syncNow`
  (pre-logout: waits for the lock, whole step bounded by 10 s). `sendFor` re-checks the cookie
  before every request, so a run can never post under another user's session.
  `usePendingDreams` + `PendingDreamList` render queued dreams on their day, `DreamsCalendar`
  merges their marks. The dreams page queues on `!isBrowserOnline()` and on a fetch `TypeError`.
- **Read-only offline**: `DreamList`/`SymbolCard` hide edit/delete; an edit already open stays,
  Update disabled, `onSubmit` refused; `CreateInstantSymbolDialog` the same with Add;
  `DeletionConfirmationDialog` disables its delete offline (a dialog opened online outlives the
  drop); `SymbolForm` hides the picture upload offline (it saves on its own); `SymbolsAutocomplete`
  offers no "create"; `SleepingTimeForm` is a disabled fieldset over cached values and its picker
  handlers (a portal, outside the fieldset) check `isBrowserOnline()`; the symbols page hides jump
  box/filter/new; the dreams calendar hides its day jumps (they ask the server); stats, settings
  and search render sheep + title + notice only.
- **Forgetting**: `forgetDeviceData(userId)` (`deviceData.ts`) clears the QueryClient, both
  localStorage keys, the tab's conversation with the electric sheep (`forgetConversation`: in
  memory and `ds.chat.<userId>` in sessionStorage) and tells the worker
  (`postMessage("ds-logout")`); used by `Header` logout
  (after a best-effort `syncNow`; refused offline, and refused with a notice while any dream is
  still unsynced — the dream's day offers retry/discard) and by account deletion in
  `UpdateUserForm` (only once the server confirmed). At boot,
  `forgetOtherUsersSnapshots` drops `ds.queries.*` of every other user (a session that ended
  without its logout purge) and `forgetOtherConversations` their `ds.chat.*` — outboxes stay,
  they are dreams waiting for that user's next login.
- **Service worker** (`public/sw.js`, registered by `swRegistration.ts` in production only):
  `ds-precache-v2` (`/dreams`, `/faq`, `/blog`, every post and cover name from
  `public/sw-precache.json` — written by `scripts/generate-sw-precache.mjs` at build time,
  git-ignored —, `sheep-offline.png`, `blog-offline.png`, the body's two blur placeholders and
  the icon font `lucidicon.ttf` — `OFFLINE_ASSETS`, served on an asset-cache miss by pathname);
  `ds-pages-v2` (visited same-origin
  pages, pathname-keyed, `ok && !redirected` only, wiped on `ds-logout` — sent by logout, account
  deletion and by `AuthGuard` whenever an authenticated page renders to nobody, so it only ever
  holds a logged-in session's shells and is the only cache the slow-link race reads); `ds-static`
  (content-hashed `/_next/static`, cache-first, unversioned on purpose); `ds-assets-v2`
  (stale-while-revalidate, cap 100). Navigations are network-first with a non-aborting 4 s race
  to the shell in `ds-pages-v2` only — a shell from a real navigation, whose chunks went through
  `cacheFirst`; the install-day precache is served offline only (after a deploy its chunks are
  gone from the server). The precache catch-up for new posts runs once per worker start. In
  development `swRegistration` unregisters any worker left by a local production run. Never cached: `/api/`, `/_next/data/`, `/` (a 307 for logged-in users),
  anything cross-origin (images only get a stand-in when their fetch fails). Stand-ins for
  uncached images: a cover name from the manifest or `blog-*` → `blog-offline.png`,
  `title-*`/`logo-*` → transparent 1×1 (page titles then write themselves as text, see
  `PageTitle`), everything else → `sheep-offline.png` — except CSS
  backgrounds (`background-*`, `button.jpg`; a worker cannot tell them from an `<img>`): the body's
  two blur placeholders are precached, anything else fails so the layer does not paint and the
  `background-color` shows (v6.0.0 painted the sheep across the canvas).
- **Known limits**: the first visit must be online; private windows forget everything; iOS may
  purge storage after ~7 days unused; sign-out is refused offline with a notice (the session
  cookie is HttpOnly, only the server can end a session — pending dreams stay); a
  crash between the server's success and the outbox removal can duplicate a dream (a
  `clientId @unique` column would close it); the outbox's synchronous read→write is not locked
  across tabs (accepted, see `outbox.ts`).

## Electric sheep (src/electricSheep/)

Rules in the root [CLAUDE.md](../CLAUDE.md#electric-sheep-the-dream-copilot-ai-opt-in--added-2026-12);
design in
[docs/superpowers/specs/2026-12-10-dream-copilot-design.md](../docs/superpowers/specs/2026-12-10-dream-copilot-design.md)
(issue #49). Wording: everything a user reads calls the answer to a card's button an
**interpretation** (maintainer, 2026-12-05) and the sheep "your dream copilot, not an oracle". In
code names and comments `reading` still means an interpretation (the `"reading"` budget,
`ATTEMPTS_PER_READING`, `ReadingPartial`, `PLACEHOLDER_READING`), and the system prompt in
`prompts.ts` still says "reading" to the model. How it is built:

- **Endpoints** (three, registry count is 35): `interpretDream` (`src/dreams/mutations/`) and
  `interpretSymbol` (`src/symbols/mutations/`), `{ id }` in and an `InterpretResult` out
  (`interpretation.ts`: the text, what was cut and the symbols it names, or a `SheepSilence`:
  `thin`, `limit`, `declined`, `unavailable`); `sayToElectricSheep`
  (`src/electricSheep/mutations/`), a typed message in and a `SayResult` out (a text with up to
  three links and the symbols it names, or a silence). All three check
  the opt-in first (`consent.ts`), are scoped to `ctx.session.userId` and write nothing, and
  nothing of what was sent reaches a log: a failure is one line without a word of it (the
  provider's, below; for a typed message also a failed read of the page or the card,
  `[electric-sheep] sight failure`). The opt-in itself is `updateUser`'s: a tick is stored only
  when the request names
  the label's current wording (`electricSheepConsent: CONSENT_VERSION`, sent by the Settings
  card; `optInToStore` in `src/users/validations.ts`), unticking always. There is nothing to forget on the server, so the two forget endpoints of v6.1 are gone,
  and with them the `interpretation` columns (the `dream_copilot` migration, see `db/CLAUDE.md`).
- **A card's button, server side**: `prompts.ts` builds the dream and symbol prompts from the
  caller's rows and holds the thresholds and the caps on every user-written field
  (`MIN_DREAM_DESCRIPTION_CHARS` 40, `MIN_SYMBOL_DREAMS` 3, `MAX_DREAM_CHARS` 8,192,
  `MAX_TITLE_CHARS` 300, `MAX_SYMBOL_NAME_CHARS` 100, `MAX_DREAM_SYMBOLS` 30, `MAX_ALSO_TAGGED` 10,
  `MAX_SYMBOL_NOTE_CHARS` 2,000); every cut drops a split surrogate (half an emoji would make the
  request invalid) and reports itself in `partial`, which travels with the answer and is said
  under it (`partialNote` in `copy.ts`). A symbol is read with its most recent dreams, whole (each
  cut at `MAX_DREAM_CHARS`, like a dream of its own), as many as fit into
  `SYMBOL_DREAMS_BUDGET_CHARS` (121,393 characters for all of them, their date/title/mood/tags
  lines included; at most `MAX_SYMBOL_DREAMS` 202, which is also what the mutation asks the
  database for): a budget in characters, not a number of dreams, so a journal of short entries is
  read far back. The dream the budget ends in is cut there, or left out when less than
  `MIN_SYMBOL_DREAM_PIECE_CHARS` (500) of it would fit. Both prompts end with `ANSWER_IN_ENGLISH`,
  an instruction of ours after the dreamer's text (a dream in another language pulls the answer
  into that language). Symbols travel into the builders as `{ id, name }`: names are not unique (a
  built-in and an own symbol can share one), so counts are looked up and the symbol itself is
  excluded by id, and an id is never printed. `journalNumbers.ts` counts what a dream is sent
  with, for the first `MAX_DREAM_SYMBOLS` symbols only.
- **A typed message, server side** (`chatPrompt.ts`, pure): `parseSayInput` checks what the browser
  sent: the text (1 to `MAX_MESSAGE_CHARS` 1,024 after trimming; longer is refused, the browser
  cuts), at most `MAX_EXCHANGES` (10) exchanges of texts up to `MAX_HISTORY_TEXT_CHARS` (4,096; all
  of them together cut to the most recent `MAX_HISTORY_CHARS` 24,576, counted as they go out:
  escaped), an answer among them with the labels of its links (`MAX_HISTORY_LINKS` 3 of
  `MAX_LINK_LABEL_CHARS` 300) and `moved` when its one link took them to a card of its own page by
  itself (`history(messages, page)`: so the sheep knows why they are where they are), a page of
  `LINK_PAGES` or none, a card as `{ kind, id }` or none (`Id`: a positive whole number an INT4
  column holds), and the browser's day (believed only within a day of the server's). Anything else
  is an `InvalidMessageError`, which carries nothing of what was sent. Two things are never a reason
  to refuse: the page in view (`parseView`: each part checked on its own, one that makes no sense is
  dropped: an id that is no `Id`, a moment that is no real one between 1900 and 2200, a range other
  than "all" without its `bounds`, as the server never cuts a range itself; `site`, the card of a
  hand-written page the sheep stands under, and `post`, the post on screen, are slugs, said by
  `whereLine` only when they name a card of that page or a post of the blog) and the time zone
  (`parseZone`: a name of 64 characters at most, else none). The system prompt (`chatSystemPrompt`)
  is the same for everyone: what each page is for and what its controls are called (`PAGE_NOTES`,
  written by hand; it changes in the same commit as a page's controls), every card of the registry
  with its `about` and, of the FAQ, the Privacy Policy and the Terms, its whole text, Settings'
  cards with the sheep's own line under each (its own card with the consent label), every post of
  the blog whole with its date (`SiteWords`: `siteText.ts` reads the pages' own source, the endpoint
  once per process in production; a card that cannot be read is its line only), the rules, and the
  voice it shares with `prompts.ts` (`SHEEP_VOICE`, `FIXED_LINES`). The rules say what the three
  blocks hold (`<journal>`, `<view>`, `<card>`), that all of it is a dream journal and none of the
  dreams happened (the bedtimes and wake-up times did), that a number comes from the site or not at all (it never counts dreams itself, and says
  how far back it looked), how to answer "which symbols is this dream missing" (the dream's text
  against their list of symbols; it cannot tag anything), that a card it only stands on is not a
  request to interpret it, that a link is for somewhere else than what is already on screen, and
  what it is not sent (the sleep chart as drawn, the email, the username; bedtimes only while
  bedtime tracking is on): that it explains how to
  find, step by step, by the controls' labels. Since round 1 of the persona run (2026-12-12,
  `db/demo/`) they also say what is sent with every message whatever the page, that a single link to
  a card of the page takes them there at once, to look past the tagged symbols for what recurs, and
  a few lines of voice (no dictionary "often tied to", "I" never "the sheep", dates as people say
  them). The user prompt (`buildChatPrompt`) puts what two messages share first: the journal, then
  the day and the page (with `whereLine`'s line, the site's own words), the view, the card, the
  conversation so far (each answer's `<links>` after it) and what was typed, each between tags, and
  a closer look asked for when `lookCloser` says the message is about patterns or about dreams
  without a tag (dream by dream, titles included, a few words a dream; the forms of one thing as
  one; the weekday numbers first for a question about when), and a line of ours when `zenQuestion`
  says it asks what the sheep is or what is real (the zen master answers, the system prompt says
  how; the line keeps the tree in the forest to every other answer, by the sheep's last one). The
  system prompt's zen master answers such a question in any words, without the line; the regular
  expression is narrow on purpose ("do you think I should tag this?" is not one). A card the sheep
  only rests on gets one line more right before our ask (`CARD_RESTS`): it stays out of an answer
  that is not about it (round 3: said only in the system prompt and next to the card, small talk
  still ended on "your dream is on the card in front of you"). What the dreamer
  wrote, typed or said before cannot close a tag or open one (`material`, in `prompts.ts`). The
  answer is asked for as JSON (`ANSWER_JSON_SCHEMA`: a text and link targets); `parseAnswer` never
  throws, and an answer that is not that JSON is shown as the text it is, without links.
- **The brain** (maintainer, 2026-12-10: the sheep should know the journal and "what you see and its
  properties"). `sheepSight.ts` reads it for every typed message, from the caller's own rows, and
  keeps none of it: four queries at once (the 202 most recent dreams, the facets of every dream, the
  user's own and switched-on symbols, two Settings switches; the bedtimes after the switches, and
  only while bedtime tracking is on), then the page in view and the card,
  each read `quietly`: a read that fails is one log line
  (`[electric-sheep] sight failure part=<view|card> error=<class name>`) and the message is
  answered without that part (a database error prints the filter it was given, and `rpc-server`
  logs every throw). All of it is read inside
  `consult`, after the day's reservation (below). `journal.ts` (pure) builds the `<journal>` block:
  `tally` counts every dream (by type, mood, recall, time of dreaming, favorites, month, symbol, and
  by weekday with the moods and types of each; never a word of a dream), `symbolLines` lists the
  symbols most used first (`JOURNAL_SYMBOLS_BUDGET_CHARS` 12,345, a note of their own cut at
  `MAX_LISTED_NOTE_CHARS` 314; what does not fit is counted, not listed; a symbol on no dream yet is
  a name in one closing line, unless it has a note of their own: then it is listed with it),
  while bedtime tracking is on `nightLines` (`nights.ts`) lists the most recent days with a bedtime
  or a wake-up time (`MAX_JOURNAL_NIGHTS` 89) on the user's own clock (`clockIn`, their time zone),
  with the hours asleep paired as the sleep chart pairs them (day D−1's bedtime with day D's
  wake-up; its fallback for rows written before night anchoring left out) and their averages,
  `dreamBlocks` prints the most recent dreams whole, newest first, until
  `JOURNAL_DREAMS_BUDGET_CHARS` (61,803) fills, `MAX_JOURNAL_DREAMS` (202) at most: the budget
  algorithm of a symbol's prompt (each dream cut at `MAX_DREAM_CHARS`, the last one cut where the
  budget ends, or left out under `MIN_SYMBOL_DREAM_PIECE_CHARS`), and the block says how far back it
  reaches. The budgets count characters, not tokens: a script that takes more tokens for a character
  makes a dearer message. `view.ts` (pure) builds the `<view>` block: the Dreams page's day with its
  dreams (a list found by words, `?q=`, has no day), Search's filters in the page's own words
  (`viewFilterWords`, over `filterWords` in `links.ts`: one line each, and a symbol id that is not
  on their list is said as such, so the words and the count agree), how many dreams they find and
  the ones on screen (`VIEW_DREAMS_BUDGET_CHARS` 20,202; a dream that is in the journal block
  already is a line and a pointer to it), the names of the symbol cards on screen, and on Stats the
  range and filters, the numbers the charts draw (by day too, up to 62 days) and the symbols chart's
  symbols (`MAX_VIEW_SYMBOLS` 80, built-in or custom, and whether "custom only" is on); the sleep
  chart is not sent, and the block says so. The card is `buildDreamAbout` / `buildSymbolAbout`
  (`prompts.ts`): the one the user brought the sheep to (`about`: the card the address names at the
  moment of sending, by its speech bubble button, its "… more" or a link), else the one the sheep
  rests on (`view.card`; `asked: false` says nobody asked about it); a built-in symbol too, with the
  site's own text; never a symbol's dreams. The thin rules are the buttons' own: as a card in front
  of the user a short dream or a rarely used symbol goes along. Every id the browser names is read
  again under `userId` (a symbol: the caller's own, or a built-in one), so what is not there or not
  theirs is no card and no dream on screen; Search's count and Stats' rows are asked with the page's
  own filter (`buildDreamSearchWhere` through `dreamWhere`, the range as the browser cut it at its
  own midnight, `bounds`), always `AND { userId }`. **A dream's day is the dreamer's**: a dream
  written for another day is stored at local midnight, which east of UTC is still the day before in
  UTC (west of it, some hours into the same day), so `dayIn(zone)` formats every day in the
  browser's time zone (absent or unknown: UTC); the zone never goes into a prompt. The buttons' own
  prompts still print the UTC day.
- **The page in view, browser side** (`pageView.ts`): what is on screen is registered by the
  components that show it, in memory only, and read at the moment of sending
  (`currentPageView()`). `usePageView(key, part)` is one component's word and takes it back on
  unmount: the lists (`useSheepPlacement`: the card the sheep stands on and the ids of the cards
  on screen, `MAX_VIEW_CARDS` 50), the dreams page (its day, unless its list is one found by
  words), Search (`filtersInView` of its address: only the filters that are set, the favorite
  filter as the page reads it (anything but `TRUE` finds the ones that are not), the range's
  bounds cut by `resolveRangeBounds`;
  null, and nothing sent, when they cannot be sent whole: search words or a list longer than the
  server takes, an id no symbol can have, a mood that is none: filters cut short would be another
  search than the page shows; both keep the day, or the filters, of the results still on screen
  while the next ones are on their way, `isPreviousData`, as `AdvancedStats` does), Stats (`StatsSheep`'s `filters`, from the static grid and from `AdvancedStats`)
  and the symbols
  chart (`customOnly`). Names only: ids, a day, filters. No text of a dream is ever in it.
- **Links** (`links.ts`): the model picks targets, it never writes an address, and of a link's
  words only what a search looks for (`q`: one line, `MAX_Q_CHARS` 100, quoted in the label).
  `LinkTarget` is the fixed list (a card of a hand-written page or a post's card on the blog
  index; a page; a search or Stats with the Search page's filters and a range; one of the user's
  symbols by name; a day of the journal). `resolveLinks` keeps what parses and exists (the card
  registry, the blog's posts read from disk, the user's own and switched-on symbols), builds
  address and label, and returns `MAX_LINKS` (3) at most. For a Search or Stats link the mutation
  then counts the caller's own dreams behind it and ends the label with that count (`dreamCount`);
  a count that fails is left out. Its range is cut at the dreamer's own midnight (`linkBounds`,
  the twin of `resolveRangeBounds` in the browser's time zone: the page the link leads to cuts
  it there, and the server's clock is not theirs; a range with no time zone to cut it in, or
  one that does not exist, gets no count). So a "lookup" is a number next to a link: no dream text reaches
  the model that way. A Stats target with filters becomes a Search link for someone without
  advanced charting (`LinkWorld.advancedCharting`): the static charts follow the range only.
- **Symbols named inside an answer** (`mentions.ts`, pure; maintainer, 2026-12-11: "if an
  existing symbol is mentioned, custom or built-in, include those as inline links in the
  middle of the sentence"). The model marks nothing: once an answer is there, `findMentions`
  looks for the names of the caller's own and switched-on symbols in its text (the list
  `resolveLinks` checks against: `ownAndSwitchedOn` in `symbolMentions.ts`, read by
  `sheepSight` for a typed message and by `mentionsIn` for an interpretation, where a read that
  fails costs the links only) and returns where each one stands: `{ start, end, symbol, icon }`,
  counted as a string counts. A name is a whole (never inside a longer word), whatever its
  capitals, a blank in it any run of blanks; each symbol once, where it is named first; of two
  names in one place the longer; of a built-in and an own symbol with one name the own one; no
  name under `MIN_MENTION_NAME_CHARS` (3); `MAX_MENTIONS` (12) at most. Names go into a
  pattern escaped (under the `u` flag only the signs a pattern reads as its own may be: a
  hyphen must not), and a name that makes no valid pattern is skipped. `icon` is the name of the
  row's lucidicon (`iconName`: nothing but a lucidicon's name ever, the tag where there is
  none). The browser cuts the text at those places (`mentionParts`, which leaves out whatever
  does not fit the text) and puts a link of ours around the words (`Answer` in
  `SheepThread.tsx`: `Routes.SymbolsPage({ id })`, the icon after the words, `aria-hidden`);
  where that link `leadsHere` the words are a plain span. A click on it is the answer's own
  link (`onFollow`). A link under the answer to a symbol linked inside it is left out
  (`saidInline`); `jumpTarget` still reads the links as the server sent them. A common word
  that is a symbol's name ("love", "fire") is linked wherever the answer uses it: the price of
  finding instead of asking the model, which would need a prompt and a schema change.
- **Asking** (`consult.ts`, `limiter.ts`, `provider.ts`): `consult` ties together the canned answer
  for demo accounts, the day's budget and the provider, with no await before the reservation
  (parallel asks cannot slip past a limit). The prompt may be a function, called only once the
  reservation is made: a typed message reads the journal there, so at the limit, and for a canned
  answer, nothing is read. Two budgets, `"reading"` and `"message"`, each with its attempt budget
  (`ATTEMPTS_PER_READING` 3 × the limit, never refunded). `provider.ts` is the one Anthropic call
  (plain `fetch`, never throws): `output_config.effort` `medium` unless told `low` (a typed message
  is `low`, one that `lookCloser` takes for a question about patterns or untagged dreams `medium`
  and `long`: `LONG_MAX_TOKENS` 8000 and `LONG_TIMEOUT_MS` 45 s instead of 4000 and 30 s), and a
  JSON schema when given one; a failure logs one `[electric-sheep] provider failure` line with
  status, error type, stop reason and request id, never text; a missing key in production logs
  `error=no_api_key`.
  Placeholder mode (`ELECTRIC_SHEEP_STUB=1`, no key outside production, a DEMO account in
  production) asks no AI: `PLACEHOLDER_READING` for a button, `placeholderAnswer` for a typed
  message (a fixed sentence and a search for the first word typed, so a link, its label and its
  count can be tested; the sentence ends with what went along, `sentAlong` in `copy.ts`: how many
  dreams of how many, how many symbols, the page in view, the card, which is how the endpoint tests
  see that nothing of another user's ever does; a DEMO account's canned answer in production has no
  such ending: nothing was read for it).
- **The conversation** lives in the tab and nowhere else. `conversation.ts` is its pure state
  machine, shared by client and server (types, limits, `history`, `cleanMessage`): events
  `asked` (the bubble's "interpret" link: nothing typed, an answer awaited, what was said stays),
  `said`, `answered`, `failed`
  (the `unavailable` shrug), `abandoned` and `forgotten`; `pending` guards one request at a time.
  One chat per page (maintainer, 2026-12-11): an interpretation is one more answer in it, which
  says the card it is `of` (so does its shrug), and the sheep carries it where it goes by itself
  (`jumpTarget`), by a link under an answer or with the list (another page of it, another day).
  Brought to another dream or symbol by that card's speech bubble button or its "… more", it
  starts over (maintainer, 2026-12-11: an interpretation of one card under another is
  confusing): `useSheepCardFold` calls the copilot's `forget` when its card is not the one the
  sheep stands on. The hand-written pages' cards do not: there the chat is about the site, and
  an answer often says which card to open.
  `conversationStore.ts` keeps the tab's one conversation in memory and mirrors it into
  `sessionStorage` under `ds.chat.<userId>` (the newest `MAX_STORED_MESSAGES` 100; whatever lost
  its shape reads as no conversation; never throws; the stored shape is `v: 3`, and an older one
  reads as no conversation; an answer's `mentions` are optional in it, and each one has to fit
  its text; a question at its end is left out: nobody will answer it), so a
  reload keeps it. A reload only (`takenUpAgain`, by the navigation's `type`; `arrivedBy` asks a
  browser that lists no navigation entry the older way, `performance.navigation`, and one that
  says neither starts over: a chat lost on a reload is the smaller mistake): a document the
  browser came back to, from another site too, does not take the stored conversation up again,
  and a page it restores whole from its back/forward cache forgets the one in memory
  (`pageshow`). The effect that reads the storage asks the cookie who is logged in, not
  `useSession()`: a component that hydrates later than another renders once with nobody, and
  taking that for a logout wiped the stored conversation. It carries the `page`
  it was started on (the router's pathname) and belongs to that page: `conversationOn` is what
  any other page has of it (nothing, with one exception), `asked` and `said` name their page,
  and what is typed on another page starts a new conversation whatever was pending on the one
  before. The exception (maintainer, 2026-12-11: "for every page jump show the last tip which
  lead there"): the answer whose own link is followed to another page goes along. `followed`
  remembers that answer and the pathname its link leads to (`following`, in memory only, and
  never for `STARTS_OVER_ON`, Settings: its sheep says what the cards are for); `arrived` on
  that page makes a conversation of that one answer (`broughtAlong`), which is stored like any
  other, has the caption, the ✕ and the box, and goes out as history with what is typed there.
  `arrived` on any other page forgets everything, as before. A
  conversation in which nothing was said yet is never stored, and a page going away with an
  answer on its way takes the question back (`pagehide` → `abandoned`): the browser reports the
  dying request as a failure, which would otherwise be stored as a shrug. A shrug is not sent
  along as history, nor is the question it answered. `silenceKind` says whether a shrug answered
  a typed message or an interpretation (by its `of`): the two have lines of their own in `copy.ts`
  (`silenceText`). `interpretedHere` says whether the chat holds an interpretation of a card
  already (a shrug is none).
- **`useCopilot(tour)`** (`components/useCopilot.ts`) is the conversation plus the two ways to
  move it on: `interpret` (the "interpret" link in the bubble: sends `{ id }`, nothing typed) and
  `say` (the chat
  box: the text, `history`, the page, the browser's day, the card the sheep was brought to, the
  page in view and the browser's time zone). That card is read at the moment of sending: the one
  the address names when the sheep stands on it, so after ✕ and after a reload a message is still
  about it, and at rest it is about none. A card's speech bubble button is neither of the two: it
  sends nothing. Both are a
  plain `rpcFetch` behind `enabled` (opted in), `isBrowserOnline()` and `pending`, read live at
  the click (`currentConversation`): a double press is one request. An answer that comes back
  after ✕, after a newer question or on another page is dropped (a ticket for the whole tab:
  `newQuestion`, `stillWanted`, `dropAnswers` in `conversationStore.ts`).
  `follow` is the third thing the hook does, and sends nothing: a plain click (`leavesThisTab`)
  on a link under an answer dispatches `followed`.
  Opting out in Settings forgets the tab's conversation, and so does arriving on any other page
  than its own (by a link of the app, by a full load, by Back; the `arrived` event, which keeps
  only a followed answer): that is `ConversationPage`,
  mounted once in `_app` and not with the sheep, so a page without a tour (the 404, whose sheep
  only shows the way back) counts too. After an answer
  whose one link names a card of this page (`jumpTarget`: same pathname, an `id`), the hook moves
  the address there itself (`Router.replace`, shallow, no scroll, no step in the history, like a
  card's own "more…"): the linked card expands, the sheep stands under it and the conversation
  is still in its bubble. Any other link waits for a click; one to another page ends the
  conversation but for its own answer. **A link that leads to where the reader already is is
  left out** under an answer (`leadsHere` in `src/core/cardLink.ts`: this page as a whole, the
  card the address names, a search, a range or a day the address already says all of): the
  sheep went there by itself, or the link was just followed.
- **The tour** (`tips.ts`, `components/TipSheep.tsx`): `useTour()` is who gets it: logged in,
  online, after mount, settings known (never on the server or on the first client render: public
  pages are server-rendered without a user, and the offline snapshot can restore one before
  hydration). `tipPool` picks the tips that apply (an invitation to switch something on only while
  it is off, the electric sheep's five ways so it comes up about one tap in five, a tip about a
  control only while it is there), `nextTip` never repeats the one shown just before, across pages
  too; a list that lost its cards (a search that finds nothing) starts anew when they are back
  (`clear`), after whatever the empty page's sheep said last. A tip is a line in parts (`Tip`,
  rendered by `TipLine`): text, links (to a page or a card, `?id=`), the card button's icon, and
  **glyphs**: the journal's own lucidicons right after the words they belong to (the tag of a custom
  symbol, the tags of a dream's symbols, the filled star, a face, an eye, a battery, a sun, the
  device of the home screen, a few built-in symbols: `TIP_GLYPHS`; maintainer, 2026-12-11: icons the
  user already knows from the UI). A glyph is decoration: `aria-hidden`, in the colour of the words,
  and `tipText` reads it as nothing. So is the card button's icon inline (`SpeechBubbleIcon`): not
  the controls' red, it is not something to click. A link that leads to where the tip is said shows
  as plain words (`leadsHere`: a tip about the Stats page, on the Stats page). **The tip whose own
  link was followed is the first tip on the page it leads to** (`carried` in `TipSheep.tsx`,
  `carriedTo`): once, after that spot's own line where it has one, and never on Settings. The
  welcome of an empty journal (`WELCOME_SHEEP`) and Settings' lines (`SETTINGS_HELP`) are lines in
  parts too, rendered by the same `TipLine`. Hardcoded: nothing is sent anywhere for a tip.
  **Everything in the bubble is ordinary English** (maintainer, 2026-12-11): a capital at the start
  of a sentence, a full stop at its end, "I" for the sheep, in the hardcoded lines (`copy.test.ts`
  and `tips.test.ts` check every one) and in what the model writes (`SHEEP_VOICE` in `prompts.ts`).
  The rest of the site keeps its lowercase "i", and so do the names of icon buttons
  (`BUTTON_LABELS`, the chat box's send and ✕), like every other one in the app.
- **Where the sheep is.** In a list of cards (the dreams page's day, Search results, the symbols
  page; `useSheepPlacement`, shared by `DreamList` and `SymbolsList`) there is one sheep:
  on the card the address names (`?id=`: a link, the card's own "… more", its pencil
  (`useSheepCardFold`'s `edit`: maintainer, 2026-12-11), or its speech bubble
  button, `SpeechBubbleButton`, on every dream and symbol card of someone who opted in, built-in
  symbols too), else at rest on the second-to-last
  card (`sheepCard` in `sheepPlacement.ts`; `namedCard` reads the address the way a card
  reads its own link, so `0x3` or `3.0` names no card). Nothing else moves it, and not
  "less". Where the card's own button, its "… more" or its pencil brought it from another card,
  the page's chat starts over (above); where it went by itself or by a link, the chat goes with it. Its card is the wide one, linked or not
  (maintainer, 2026-12-10: "the sheep is always attached to the expanded card"), and the sheep
  and its bubble stay while that card is edited or folded. The button names its card without
  the jump to the card's top (`expandInPlace` in `useLinkedCard`) and brings the sheep into view
  instead (`showSheep`): the card with the bubble under it when both fit into the window, else
  the bubble alone (on a dream taller than the window it would be off screen). At once, and
  again `CARD_SETTLED_MS` later: the card the sheep left and the one it came to wrap their text
  anew as they change width, so the page is still moving at the click. An empty
  list has it on the card that says so
  (`TipSheep`; on the dreams page of an empty journal it starts with the welcome,
  `WELCOME_SHEEP` through `TipLine`).
  Outside lists it is a `TipSheep`: on the FAQ, the Privacy Policy, the Terms of Service and
  the blog index (under the Patreon post's card) it is rendered by the card it rests under
  (`LinkedCard`'s `rests`, which is the wide card for as long); under a blog post, on Stats
  (`StatsSheep`) and on Settings (under the electric sheep card) by the page. Such a spot can have a line of its
  own (`first`: the FAQ's, Stats' line about the charts in view, Settings' line about the box),
  shown first and all a logged-out visitor sees; without one the sheep starts with a tip and a
  logged-out visitor sees no sheep there. On a page whose cards can be linked the sheep moves
  under the linked card (`LinkedCard`, Settings' `movedTo`); a logged-out visitor's sheep never
  moves (their page stays as the server renders it, so a linked card and the sheep's are both
  wide). **Settings has no
  tips** (maintainer, 2026-12-10; `TipSheep`'s `fixed`): under its own card the sheep says what
  the box switches on (`SETTINGS_SHEEP`), under any other card a link or that card's pencil
  moved it to what that card is for (`SETTINGS_HELP` in `copy.ts`, one line per card of the registry), and a click on it
  does nothing. So a tip links to a card of Settings only when it is about that one card. The home page's
  sheep is logged-out only (`SheepSays`).
- **What the bubble holds** (`sheepTalk` in `components/SheepThread.tsx`): the quiet line (a tip,
  or the spot's own line) while nothing is said; on a card the sheep was brought to, for those
  who opted in, the offer instead (`CardHint`, `CARD_HINT` in `copy.ts`: a line with the
  "interpret this dream" / "interpret this symbol" link in it, a plain line without one on a
  built-in symbol), which a click on the sheep sets aside for the next tip, the sheep staying on
  that card (maintainer, 2026-12-13: back to the tips without leaving the card; `setAside` in
  `useSheepPlacement`, cleared by the card's speech bubble button and by another card named,
  `offerAgain`); the conversation otherwise,
  with that link alone under it until this chat holds an interpretation of the card
  (`interpretedHere`; again after a shrug) (`SheepThread`:
  every message plain text nodes, the symbols an answer names linked inside it, the links under
  an answer, the note when something was cut, a
  shrug as its line, the page loader while an answer is on its way; from `md` up it scrolls
  inside itself, no taller than half the window, and on a phone the whole conversation shows and
  the bubble grows: no box scrolling inside the page). For those who opted in the footer has `BUBBLE_CAPTION` (once the
  sheep has said something) and the `ChatBox`: a form of its own, never inside another form, a
  16px field (anything smaller makes a phone zoom in), send, and ✕ while there is a conversation.
  While an answer is on its way every asking control is disabled and the "interpret" link is
  gone. The bubble never folds. In a list the bubble is
  `InterpretationBubble`, under the sheep's card on every width.
- **The drawing** (`components/ElectricSheep.tsx`) has two poses: **standing** from `md` up, in
  the card's left margin, turned a quarter (`DRAWING_TURN`, position knob `DRAWING_OFFSET`);
  **hanging** below `md`, turned upside down (`HANGING_TURN`) under the card's bottom edge, inside
  a frame as tall as the drawing (`HANGING_OFFSET`, `HANGING_FRAME`), over the bubble. Both poses
  are in the page and CSS picks one (the FAQ and the home page are server-rendered);
  `data-electric-sheep` says which. The drawing file is upright; its transparent margins
  (172/187/192/215 px of 1300, left/top/right/bottom) are what every offset and clip is computed
  from, and `DRAWING_HIT_AREA` clips the click area to the drawing. **A click on the sheep shows
  the next tip** while a tip or a card's offer shows (the offer it sets aside), and does nothing
  while it talks: it never asks (the sheep is
  `aria-hidden`; asking is a labeled button). `sheepLayout.ts` holds the shared layout classes:
  `STANDS_ON` / `HANGS_FROM` (lift the sheep onto, or pull it up to, what is above, by the gap),
  `GAP_ABOVE` and `BUBBLE_UNDER_SHEEP`. `SheepBubble.tsx` is the look: the navbar's grey
  `bg-mui-secondary`, a caret of the same colour (16px in from the top-left corner from `md` up,
  under the hanging drawing's middle below `md`), an 8px radius, 14px text on every width, and
  `SheepCaption`, the one darker grey (`text-gray-600`) for a footer's line. One sheep size
  everywhere: `w-1/4` of the column (the `md={8}` one from `md` up); the bubble is shifted left by
  half of that from `md` up and 16px in on both sides below it.
- **The hardcoded lines** (`copy.ts`, every UI string as a plain string, no JSX entities;
  `SheepSays.tsx` the sheep that says one): on the home page (logged out) under the "Join us"
  card, the site's numbers from `getServerSideProps` (last month's dreams, lucid ones, the top 3
  built-in symbols, unicorns so far; "No dreams last month" without any) and
  `LANDING_SHEEP_SIGNATURE` in the footer; on the FAQ under "What is the electric sheep?" (the
  card says AI, the bubble does not; its line shows the card button's icon inline,
  `AroundSpeechBubble`); on the blog index under the "Support us on Patreon" post's card, on
  whichever page of the index it lands (`BLOG_PATREON_SHEEP`); on the privacy policy between
  "Contact" and "The Fun Stuff"; on the terms of service under the last card. Plain text, no
  link, nothing about the visitor, no word about AI (see the root rules); shown offline too, they
  are page content. The error pages' sheep (`WayBackSheep`, `ERROR_SHEEP`) is the one with
  links, for a visitor too: the way back from a page that is not there. On Stats the line is about the charts in view (`statsSheepLines` in
  `statsLines.ts`, from the dream count, the range and the filters; the advanced view keeps the
  last ones while `isPreviousData`); with plenty of dreams in view (20 or more, or 5 to 19 in a
  narrower range or behind a filter) it has none and the sheep starts with a tip. On the dreams
  page an empty journal gets the welcome ("empty" is an empty day with no dream on any other day,
  by the day jumps' own two lookups, and none waiting to sync; only the day's settled answers
  have a say, and the day keeps their last word while they are asked again, `emptyJournalDay` in
  `src/dreams/utils/emptyJournal.ts`).
- **E2E**: `test/e2e/dream-copilot.e2e.test.ts` (the tour, the conversation, links, limits,
  offline, reloads), `test/e2e/electric-sheep.e2e.test.ts` (the buttons, the sheep's place, the
  hardcoded sheep) and `test/e2e/card-links.e2e.test.ts` need the dev server started with
  `ELECTRIC_SHEEP_STUB=1`, `ELECTRIC_SHEEP_DAILY_LIMIT=1000` and
  `ELECTRIC_SHEEP_DAILY_MESSAGES=1000` (placeholder answers still count against the limits). The
  DOM's side of the contract: `[data-sheep-bubble]` is `"tip"` (a tip under a card), `"hint"`
  (the offer on a card the sheep was brought to), `"says"` (a
  hardcoded line, or a tip outside a list), `"thread"` or `"waiting"`; `[data-interpret]` the
  "interpret" link (`"dream"` / `"symbol"`); `button[aria-label="bring the electric sheep here"]`
  a card's speech bubble button; `[data-sheep-thread]` with
  `[data-said-by="you"|"sheep"]` and `[data-said]` (inside it `[data-mention="symbol"]`: a
  symbol the answer names, an `a` or, on that symbol's own card, a `span`); `[data-chat-box]` (the form: its `input`,
  `button[aria-label="send your message"]`, `button[aria-label="forget this chat"]`);
  `[data-sheep-says]` a sheep outside lists, with `[data-sheep-tip]` while it is on the tour;
  `[data-card-id]` a card that can be linked; `[data-electric-sheep="standing"]` / `"hanging"`
  the two poses (count only the visible ones: the other pose is in the page too). The placeholder
  answers at once: a test that wants to see the waiting bubble holds the request back. A test
  must not import a module that imports `db` (`chatPrompt.ts`, `links.ts`); `copy.ts`,
  `conversation.ts`, `sheepPlacement.ts` and `tips.ts` are safe. Unit tests sit next to the code.

## Testing

- **Unit** (`npm test`, Vitest, config `vitest.config.mts`): colocated
  `*.test.ts` next to the code; pure helpers + zod schemas only. The vitest
  config aliases `db` → `@prisma/client` so importing enums never instantiates
  the Prisma client — don't import `db`'s default export in unit-tested code
  paths. Time-sensitive helpers are tested with `vi.setSystemTime`.
- **E2E** (`npm run test:e2e`, Vitest + puppeteer, config
  `vitest.config.e2e.mts`): `test/e2e/*.e2e.test.ts` drive the real app;
  shared plumbing in `test/e2e/helpers.ts` (login, deletion dialogs, settings
  checkbox cards, pagination). Requires a running dev server + seeded DB;
  flows restore toggled settings and delete what they create. User-created
  symbols land on the LAST pagination page — use `gotoLastPaginationPage`.
  `softNavigate` goes to another page the way a link does (the same document): for whatever
  must not hide behind a fresh page load, as in `settings-soft-save.e2e.test.ts`.
- **Visual** (`npm run test:visual`, Playwright, config
  `test/visual/playwright.config.ts`): full-page `toHaveScreenshot` of 30 page states at every
  breakpoint edge (320/321, 375, 599/600, 899/900, 1199/1200) plus computed-style contracts for
  what pixels miss. Baselines are local and gitignored; needs a running **production** build
  (`yarn build && yarn start`) and a seeded DB. Run it before and after any styling change —
  `test/visual/README.md` has the workflow, the determinism tricks and the triage rules.
  Adding a feature: baseline on unchanged `main` FIRST, then build. A brand-new snapshot name
  fails its first compare run ("A snapshot doesn't exist … writing actual"), writes the file and
  passes on the next — so new states announce themselves. Re-baseline only the shots you approve,
  by name, never in bulk.
- **Offline** has both: unit tests next to the code (`src/core/offline/*.test.ts`,
  `src/dreams/offline/*.test.ts` — fake storage, fake timers, Web Lock stand-ins) and
  `test/e2e/offline.e2e.test.ts` (`page.setOfflineMode`, no worker needed, tolerates dreams
  already on today; covers the outbox round trip, the open edit staying read-only, the refused
  offline sign-out, the delete dialog, a dream the server rejects getting parked, and sign-out
  refused while it waits — seeded straight into Local Storage — then discard and a real sign-out). The worker is production-only: `yarn build && yarn start`, DevTools →
  Network → Offline, plain reload. Run the unit suite and the offline spec for any change to
  queries, forms, `Header`/`Layout`, `_app`, the dreams page or `src/*/offline/`.
- CI runs lint + type-check + unit only (`.github/workflows/test.yml`).

## Gotchas

- `useCurrentUser` reads `getCurrentUser`, which `select`s an explicit field
  list — new User fields are invisible to the client until added there.
- **Nothing above a Suspense boundary renders again while the page hydrates.** A boundary whose
  child waits for a query (who is logged in, mostly) is still the server's markup then; state
  set in an effect of its parent, or a hook of the parent that changes after mount, makes React
  drop that markup and report a recoverable error. Keep such state in a sibling of the boundary
  (the footer's stripe), or below it. A logged-in reload hides it (the user is restored from
  the device before hydration): test logged out, with `getCurrentUser` answered late.
- **A cached answer is shown first and asked for again behind it** (react-query, every
  `useQuery` here): code that acts on an answer once, like the symbols list sending a `?id=`
  link to the page its symbol is on, waits until the answer is not being fetched again
  (`isFetching`). It went by the remembered position until 2026-12-19, and on a slow connection
  a link followed twice ended on the wrong page whenever the list had changed in between.
- Comments reference old GitLab issue URLs (the project migrated to GitHub).
- `moment` is used in stats, `luxon` in date pickers, `date-fns` elsewhere —
  keep using whichever the file already imports.
- **Next 16.2's SWC eats the leading space of any JSX text node that contains an
  HTML entity** — `<Link>…</Link> page … don&apos;t …` renders as `</a>page`
  (tsc/Babel keep it, so the source looks fine and Prettier won't touch it).
  Write the space as `&#32;` glued to the tag (`</Link>&#32;page …`); `{" "}`
  does **not** work — Prettier collapses it back to a literal space whenever the
  text fits on the line. Trailing spaces and entity-free text nodes are fine.
