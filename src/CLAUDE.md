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
- A resolver never passes a client-supplied `where` or `orderBy` to Prisma as it came. It goes
  through `src/core/clientFilter.ts` first (`dreamWhere`, `symbolWhere`, `sleepingTimeWhere`,
  `clientOrderBy`): a filter may name the model's own columns only, because a relation filter is
  not covered by the `userId` scope either (the row count would answer questions about other
  users' rows). Two relations have a rule, the two the app sends: a dream's `symbols` by the
  symbols' own columns, and a symbol's `relatedTo`, which always means the session user. Anything
  else is a 400 (`ClientFilterError`). The column list comes from the Prisma schema, so a new
  relation is closed until it gets a rule there; a new endpoint that takes a `where` uses these
  helpers. `getUsers` (ADMIN-only) is the one exception.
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
  worker's 1×1 stand-in — a title that cannot draw itself writes itself.
- Key pages: `dreams/` (journal + calendar), `search/` (advanced search),
  `stats/` (charts), `settings/`, `symbols/`, `blog/` + `faq/` (hardcoded TSX
  content, playful lowercase-"i" copy).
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
  IconButton switches a card into edit mode, Cancel `reset()`s it. To add a
  setting: extend the `FormType` union, clone a card (the "bedtime" card is the
  simplest checkbox example), add the field to `UpdateUser` zod schema +
  `updateUser` mutation + `getCurrentUser` select if needed page-side.
- **Search pattern**: `src/pages/search/index.tsx` keeps all filters in URL query
  params (comma-joined, `encodeURI`d); `SearchList` translates them into a Prisma
  `where` with `AND`/`OR`/`in` clauses; `DreamSearchForm` is the collapsible
  advanced form.

## Stats & charts (src/stats/, src/pages/stats/)

- Data: one `getDreams` fetch (server-filtered by `dreamAt` range), then
  **client-side aggregation** in `setChartsData()`
  (`src/stats/helpers/chartsData.ts`; moment-based daily buckets,
  zero/middle-filling for gaps). No server-side groupBy for time series.
- `StatGoogleChart` (react-google-charts): chart type + options keyed by
  `type: "dream" | "mood" | "time" | "type" | "recall"`; `isPdf` variant renders
  bare (used by the PDF export in `src/settings/components/ExportDreams` /
  puppeteer). Remounts on window resize via a `key` hack.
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
  localStorage keys and tells the worker (`postMessage("ds-logout")`); used by `Header` logout
  (after a best-effort `syncNow`; refused offline, and refused with a notice while any dream is
  still unsynced — the dream's day offers retry/discard) and by account deletion in
  `UpdateUserForm` (only once the server confirmed). At boot,
  `forgetOtherUsersSnapshots` drops `ds.queries.*` of every other user (a session that ended
  without its logout purge) — outboxes stay, they are dreams waiting for that user's next login.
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

Rules in the root [CLAUDE.md](../CLAUDE.md#electric-sheep-ai-dream-interpretations-opt-in--added-2026-12).
Wording: everything a user reads calls the sheep's answer an **interpretation** (maintainer,
2026-12-05). In code names and comments `reading` still means the text of one
(`PLACEHOLDER_READING`, `readingForAuthorOnly`, the `reading` prop), and the system prompt in
`prompts.ts` still says "reading" to the model. How it is built:

- **Endpoints** (four, registry count is 36): `interpretDream` and `forgetDreamInterpretation`
  (`src/dreams/mutations/`), `interpretSymbol` and `forgetSymbolInterpretation`
  (`src/symbols/mutations/`). Each is `{ id }` in and scoped to `ctx.session.userId`. The two
  interpret endpoints check the opt-in flag first (`consent.ts`); the two forget endpoints
  deliberately do not: forgetting is always allowed.
- **Server side** (`src/electricSheep/`): `interpretation.ts` the stored document
  `{ v, model, messages, partial? }`; `prompts.ts` builds the dream and symbol prompts from the
  caller's rows and holds the thresholds and the caps on every user-written field
  (`MIN_DREAM_DESCRIPTION_CHARS` 40, `MIN_SYMBOL_DREAMS` 3, `MAX_DREAM_CHARS` 8,000,
  `MAX_TITLE_CHARS` 300, `MAX_SYMBOL_NAME_CHARS` 100, `MAX_DREAM_SYMBOLS` 30, `MAX_ALSO_TAGGED` 10,
  `MAX_SYMBOL_NOTE_CHARS` 2,000); every cut drops a split surrogate (half an emoji would make the
  request invalid) and reports itself in `partial`; the interpret mutations apply the thin checks.
  A symbol is read with its most recent dreams, whole (each cut at `MAX_DREAM_CHARS`, like a dream
  of its own), as many as fit into `SYMBOL_DREAMS_BUDGET_CHARS` (120,000 characters for all of
  them, their date/title/mood/tags lines included; at most `MAX_SYMBOL_DREAMS` 200, which is also
  what the mutation asks the database for): a budget in characters, not a number of dreams, so a
  journal of short entries is read far back. The dream the budget ends in is cut there, or left
  out when less than `MIN_SYMBOL_DREAM_PIECE_CHARS` (500) of it would fit. Both prompts end with
  `ANSWER_IN_ENGLISH`, an instruction of ours after the dreamer's text (a dream in another
  language pulls the answer into that language).
  Symbols travel into the builders as `{ id, name }`: names are not unique (a built-in and an own
  symbol can share one), so counts are looked up and the symbol itself is excluded by id, and an id
  is never printed. `interpretDream` counts only the first `MAX_DREAM_SYMBOLS` symbols.
  `limiter.ts` the per-day interpretation counter plus the attempt budget (`ATTEMPTS_PER_READING` 3 × the
  limit, never refunded); `provider.ts` the one Anthropic call (never throws; a failure logs one
  `[electric-sheep] provider failure` line with status, error type, stop reason and request id,
  never text; a missing key in production logs `error=no_api_key`); `consult.ts` ties the canned answer for demo accounts, the limiter and the provider
  together. The note shown when something was cut: `prompts.ts` reports it, `interpretation.ts`
  keeps it in the document, its words are `partialNote` in `copy.ts`. `copy.ts` holds every UI
  string as a plain string (no JSX entities).
- **A symbol's interpretation goes to its author only**: `getSymbolsWithUsage` and `getSymbol` pass every
  symbol through `readingForAuthorOnly` (`interpretation.ts`), so a symbol someone else can see
  (a built-in, an old relation row) never carries the author's digest of their dreams.
- **The stored document stays `v: 1`** for additive changes; a reader that meets an unknown `v`
  treats the interpretation as absent (`parseInterpretation`). An interpretation is one `sheep`
  message: the chat planned in #49 belongs to the sheep and keeps no history, so it adds nothing
  to this document.
- **Client side**: `bubbleState.ts` is the pure state machine of one card's button and bubble
  (unit-tested); `sheepPlacement.ts` decides which card the sheep stands on (the one last opened)
  and what a fresh load opens (`onLoad`), and that card's bubble is the only one open in its list:
  the list passes `lastOpened` down and every other card folds (`openedElsewhere`). **The bubble
  opens with the click that asks**, the page loader (`LoadingSpiral`) turning in it until the
  answer or the shrug takes its place, and the button is an hourglass meanwhile (`ASKING` is
  `open: true`: an answer takes 4 to 9 seconds since the model thinks first, effort `medium`). So
  the sheep walks over and the other bubbles fold at the click, not at the answer; a waiting
  bubble folded by another card's goes on asking, and its answer opens it again.
  `components/useSheepPlacement.ts` is the list's side (shared by
  `DreamList` and `SymbolsList`): **once per load key**, online only (every width), it opens the
  bottom-most saved interpretation (`openOnLoad` → the `show` event) or puts the hardcoded teaser
  (`Teaser.tsx`) on the resting card (second-to-last; for a user who has not opted in, an
  invitation to Settings with a link to the Privacy Policy, the only time their list shows a
  sheep). The sheep stands among the
  user's own symbols only, except for someone without a single one (`customCount`, counted on
  the server by `getSymbolsWithUsage`; `sheepSymbols` in `sheepPlacement.ts`): then every card
  qualifies and the teaser explains the built-in symbols, with the Settings link, opted in or not
  (`TEASER_COPY.builtIn`, about the symbols, not the AI). The dreams page keys by day
  (+ query), the symbols list by page (+ custom-only); the key is withheld while the rows are not
  the load's own fresh ones (`isPreviousData`, `isFetching`: a reload first renders the device's
  offline snapshot, which may be stale), so a refetch never re-decides and a teaser that went
  away stays away. Search passes no key: nothing opens there, the sheep rests. Any bubble opening
  removes the teaser, and so does going offline (for good: the connection coming back is not a
  fresh load). `components/` also has `useInterpretation` (the mutations and the
  offline/online guard), `InterpretButton`, `InterpretationBubble` (the interpretation, the shrug or
  the teaser as a speech bubble under the card, on every width; no dialog) and `ElectricSheep`,
  which has two poses: **standing** from `md` up, in the card's left margin, turned a quarter
  (`DRAWING_TURN`, position knob `DRAWING_OFFSET`), always on the card opened last; **hanging**
  below `md`, turned upside down (`HANGING_TURN`) under the card's bottom edge, inside a frame as
  tall as the drawing (`HANGING_OFFSET`, `HANGING_FRAME`), and only while the card's bubble shows
  something (`InterpretationBubble` renders it over the bubble). Both poses are in the page and CSS
  picks one (the FAQ and the home page are server-rendered); `data-electric-sheep` says which. The
  drawing file is upright; its transparent margins (172/187/192/215 px of 1300,
  left/top/right/bottom) are what every offset and clip is computed from.
  `sheepLayout.ts` holds the shared layout classes: `STANDS_ON` / `HANGS_FROM` (lift the sheep onto,
  or pull it up to, what is above, by the gap), `GAP_ABOVE` (a card's bubble opens its own gap) and
  `BUBBLE_UNDER_SHEEP`.
  **Clicking the sheep only shows or hides** what its card has (an interpretation, a shrug) and
  **never asks**: sending a dream stays a click on the labeled button (the sheep is `aria-hidden`).
  With nothing of the card's own to show, its click folds the teaser out and back (`teaserOn` /
  `toggledTeaser` in `sheepPlacement.ts`), so a sheep is never dead: on search results (where
  nothing opens on its own, on any page of them), after an interpretation was forgotten or a shrug
  put away. While it thinks it is not clickable at all (nothing to show or hide yet, and an ask
  on its way cannot be taken back: the `sheepClick` event is a no-op then). `DRAWING_HIT_AREA` clips its
  click area to the drawing, follow the file's transparent margins if the drawing changes.
  `SheepBubble.tsx` is the look: the navbar's grey `bg-mui-secondary`, a caret of the same colour
  (16px in from the top-left corner from `md` up, under the hanging drawing's middle below `md`),
  an 8px radius, 14px text on every width, and `SheepCaption`, the one darker grey
  (`text-gray-600`) for a footer's line. One sheep size everywhere: `w-1/4` of the column (the
  `md={8}` one from `md` up); the bubble is shifted left by half of that from `md` up and 16px in
  on both sides below it (`BUBBLE_UNDER_SHEEP`).
- **The sheep says (hardcoded, `SheepSays.tsx`)**: a non-clickable sheep standing on whatever is
  right above (from `md` up) or hanging from it (below), one gap up (`gap` = the px the caller's
  layout leaves), with a `says` bubble and an optional `footer`; the layout switches in CSS (the
  FAQ and the home page are server-rendered). On the home page (logged out) under the "Join us"
  card: the site's numbers from `getServerSideProps` (last month's dreams, lucid ones, the top 3
  built-in symbols, unicorns so far; "No dreams last month" without any) and
  `LANDING_SHEEP_SIGNATURE` in the footer, no link, and no word about AI (see the root rules). The
  other public pages' sheep are the same kind (plain text, no link, nothing about the visitor;
  shown offline too, they are page content): on the FAQ under "What is the electric sheep?" (the
  card says AI, the bubble does not; its line shows the card button's icon inline,
  `AroundSpeechBubble`, as the teasers and the Settings preview do wherever a line points at that
  button), on the blog index under the "Support us on Patreon" post's card, on
  whichever page of the index it lands (`BLOG_PATREON_SHEEP`: the post's dream of a site that
  turns lucid and pays for its own hosting), on the privacy policy between "Contact" and "The Fun
  Stuff" (the policy ends there, the rest is its playful version) and on the terms of service
  under the last card. On Stats (`StatsSheep.tsx`, the last row of both chart grids, under the
  symbols/recall row: a line from `statsSheepLines` in `statsLines.ts`, from the dream count, the
  range and the filters of the charts in view (the advanced view keeps the last ones while
  `isPreviousData`, and the line stays theirs; with 20 or more dreams in view, or 5 to 19 in a
  narrower range or behind a filter, a did-you-know tip from `plentyLines` (the home screen one,
  `OFFLINE_TIP`, links its blog post), picked at random by `PlentyLine` when that begins, kept
  while it lasts and never the one shown just before; "patterns are starting to show" is said of
  the whole journal only, the "all" range without filters), plus a Settings tip while advanced
  charting, then bedtime tracking, is off; below `sm` it hangs from the recall chart), on Settings
  under the electric sheep card (hidden while that card is edited), and on the dreams page for an
  empty journal (`WelcomeSheep.tsx`, on the "No dreams on this day yet." card: a welcome with
  links to the symbols page, Settings, the FAQ and the blog; "empty" is an empty day with no
  dream on any other day, by the day jumps' own two lookups, and none waiting to sync; online
  only. Only the day's settled answers have a say, and the day keeps their last word while they
  are asked again, `emptyJournalDay` in `src/dreams/utils/emptyJournal.ts`: a lookup kept from an
  earlier visit of the day may be older than the journal's first dream (an online create
  invalidates `getDreams`, not the lookups' own key), and every return to the tab refetches all
  three, which must not make the welcome blink). Nothing there is sent anywhere.
- A dream's interpretation lives on the dream row and is printed in the PDF export after the description.
- **E2E**: `test/e2e/electric-sheep.e2e.test.ts` needs the dev server started with BOTH
  `ELECTRIC_SHEEP_STUB=1` and `ELECTRIC_SHEEP_DAILY_LIMIT=1000` (placeholder interpretations still count
  against the daily limiter). Its dreams-page fixtures get a day of their own (`emptyDay`), opened
  with `?date=`; the `[data-sheep-bubble]` attribute tells interpretation, teaser, `says` and
  `waiting` bubbles apart (the placeholder answers at once: a test that wants to see the waiting
  bubble holds the interpret request back, `holdAsks`), `[data-sheep-says]` marks a hardcoded sheep, `[data-electric-sheep="standing"]` /
  `"hanging"` the two poses (count only the visible ones: the other pose is in the page too). Unit tests sit next to the code.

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
- **Visual** (`npm run test:visual`, Playwright, config
  `test/visual/playwright.config.ts`): full-page `toHaveScreenshot` of 29 page states at every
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
- Comments reference old GitLab issue URLs (the project migrated to GitHub).
- `moment` is used in stats, `luxon` in date pickers, `date-fns` elsewhere —
  keep using whichever the file already imports.
- **Next 16.2's SWC eats the leading space of any JSX text node that contains an
  HTML entity** — `<Link>…</Link> page … don&apos;t …` renders as `</a>page`
  (tsc/Babel keep it, so the source looks fine and Prettier won't touch it).
  Write the space as `&#32;` glued to the tag (`</Link>&#32;page …`); `{" "}`
  does **not** work — Prettier collapses it back to a literal space whenever the
  text fits on the line. Trailing spaces and entity-free text nodes are fine.
