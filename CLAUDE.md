# CLAUDE.md — dreamingsheep

Context file for AI agents (Claude Code & friends). Granular docs live next to the
code: [db/CLAUDE.md](db/CLAUDE.md) (schema, migrations, seeds, production DB runbook)
and [src/CLAUDE.md](src/CLAUDE.md) (RPC/session core, forms, charts, page conventions).

## What this is

An **online dream journal** (dreamingsheep.net) — log dreams, tag them with
symbols, analyze patterns via stats/charts. Solo-maintained by @talpitoo
("the lone wolf in the dreamingsheep skin"), frontend-focused.

Product philosophy (distilled from the blog under `src/pages/blog/`):

- A **"neu(t)ral tool"**: statistical pattern discovery, _not_ dream-dictionary
  symbolism ("less 'fallen out tooth means X' and more statistical analysis").
  Interpretation is left to the user's intuition.
- **No social features, ever**: no public dreams, no forum, no likes. Dreams are
  private to their owner — queries are always scoped to `ctx.session.userId`.
- **Privacy-first**: only email + dream entries are collected; export/delete
  everything from Settings.
- **Free forever**: no subscription tiers; optional Patreon only.
- **Source-available, not open source**: see [LICENSE.txt](LICENSE.txt) — only
  dreamingsheep.net may be deployed publicly. Contributions come back via PR. "Open source"
  stays in one place, as a buzzword: the title of the blog post
  `dreamingsheep-is-now-open-source` (maintainer, 2026-12-11); running text says that the source
  code is public, or "source available", and that post's first paragraph says what its title
  means (maintainer, 2026-12-30: "Although the title says 'open source', technically it is
  source available").
- Tone of all user-facing copy: playful, literary, lowercase "i", footnotes,
  pop-culture quotes, sign-offs like "Long time no sleep" / "Meh!". One exception
  (maintainer, 2026-12-11): everything in the electric sheep's bubble is ordinary English,
  with a capital at the start of a sentence, a full stop at its end and "I", the hardcoded
  lines and the model's answers alike.

## ⚠️ Frozen dependencies policy (long-term goal — respect this)

**All dependencies stay exactly as pinned in `package.json`, frozen in time —
including Node 22 — unless the maintainer personally tests and approves a new
dependency that is truly required.** This is a peculiar, carefully balanced combo:

- **Next 16.2** (pages router — App Router is a future roadmap item) on **Node 22**;
  Blitz was removed 2026-08 in one take (design:
  [docs/superpowers/specs/2026-08-02-blitz-removal-design.md](docs/superpowers/specs/2026-08-02-blitz-removal-design.md))
  and replaced by a small **owned core**: `src/core/` (resolver, paginate, errors,
  rpc handler/client, Routes) + `src/auth/session/` (DB-backed sessions, CSRF) —
  ~900 lines, unit-tested; treat it as security-critical code
- **MUI 5 + Tailwind 4.1.18** together (yes, both — but no `sx` anywhere: ESLint errors on it,
  issue #1). They share one explicit cascade order,
  `@layer properties, theme, base, mui, components, utilities`, declared in
  [src/pages/\_document.tsx](src/pages/_document.tsx) and mirrored in
  [src/styles/index.css](src/styles/index.css): utilities beat MUI, MUI beats our base rules, and
  every stylesheet the app loads must be inside a layer (an unlayered one outranks the lot).
  MUI's emotion output is wrapped by [src/createEmotionCache.ts](src/createEmotionCache.ts) **and**
  by `<StyledEngineProvider enableCssLayer>` in `_app` — both, because Next gives the server two
  instances of `@emotion/react`. Tailwind is configured in CSS only (no `tailwind.config.js`), and
  `@tailwindcss/postcss` replaced `autoprefixer` + `postcss`. Preflight stays off: MUI's
  `<CssBaseline />` is the reset.
- **Prisma 3.13** + Postgres, React 18, react-google-charts 4 + d3 7,
  @tanstack/react-query 4 (what the rpc-client wraps), superjson on the RPC wire
- Three date libs coexist: moment (stats), luxon (pickers), date-fns — don't
  consolidate them, don't add a fourth

Do **not** bump versions, add libraries, or "modernize" as a side effect of a
feature. Prefer reusing existing components/queries over introducing anything new
(backend additions especially — the maintainer is frontend-focused). The future
migration to the Next.js App Router remains on the roadmap and is **out of scope**
until explicitly started.

## Stack & layout

- Next.js app: pages in `src/pages/` (file-based routing), domain logic in
  `src/<entity>/{queries,mutations,components,validations.ts}` — entities:
  `dreams`, `symbols`, `users`, `sleepingTimes`, plus `auth`, `stats`, `settings`,
  `contact`, `core` (shared components/layouts/helpers).
- DB: `db/schema.prisma`, migrations in `db/migrations/`, seeds via `npm run db:seed`.
- Blog articles and FAQ are **hardcoded TSX pages** (no CMS/markdown), e.g.
  `src/pages/blog/<slug>/index.tsx`; each article folder also carries a `data.md`
  whose frontmatter feeds the blog index card (title/date/image/excerpt) and the
  `related:` slug list behind "More from the blog" — that list is the whole
  editing interface for cross-linking posts (`getRelatedBlogs`, guard-tested). The same
  `data.md` is what a post tells search engines (`getArticle` → `ArticleHead`: `og:type`
  article, its day, a BlogPosting). `public/sitemap.xml` is written by hand:
  `src/sitemap.test.ts` fails until a new post (and a policy's new "Last updated" day) is in it.
- SEO lives in `Layout` (`src/core/layouts/Layout.tsx`, helpers in `src/core/seo.ts`): title,
  description, canonical, share pictures with their real size (pass the imported picture, not
  its `.src`), and `noindex` for the private pages and the account helpers.
- Icon font: "lucidicon" CSS classes (`lucidicon-eye`, `lucidicon-unicorn`, …);
  most icons originally from thenounproject.com.
- Prettier: no semicolons, printWidth 100. Husky + lint-staged on commit.

## Offline mode (PWA) — a first-class feature, never a side effect

Logged-in users can use the app without a connection (the "add to home screen" use case, shipped
2026-10, PR #42; design in
[docs/superpowers/specs/2026-09-27-offline-pwa-design.md](docs/superpowers/specs/2026-09-27-offline-pwa-design.md)).
Hand-rolled under the frozen-deps policy — no next-pwa/workbox/@tanstack persist: a service worker
in `public/sw.js`, the data layer in `src/core/offline/` and `src/dreams/offline/`. Architecture and
gotchas live in [src/CLAUDE.md](src/CLAUDE.md#offline-srccoreoffline-srcdreamsoffline-publicswjs);
the rules every change must keep:

- **Offline is create-only.** Only new dreams can be written offline (queued in a localStorage
  outbox, sent in order on reconnect → no conflicts to resolve). Everything else is read-only
  offline: dream/symbol cards hide edit/delete, an edit already open keeps its typed text with
  Update disabled, settings/stats/search show a notice. Every secondary write — a dialog, a
  picker that saves on close, an upload — checks `isBrowserOnline()` itself, because a
  react-query mutation started offline does not fail, it pauses and fires on reconnect. Do not
  add an offline mutation without reopening the conflict question.
- **Persist only allowlisted, never sensitive data.** `PERSISTED_QUERY_KEYS` in
  `src/core/offline/persistedQueries.ts` is the entire list of react-query results mirrored to
  `localStorage`; `getUser` (the full row, `hashedPassword` included) must never be on it. A new
  query is not persisted unless added there on purpose, with its offline consumers guarded
  (`enabled: online || hasCached`, data may be `undefined`). `getDreams` is on it in its paginated
  form (`take` in the params), so a `getDreams` lookup that is not a page of the journal runs
  under a query key of its own (the dreams calendar's day jumps do, and are hidden offline).
- **The device forgets on logout and on account deletion** through `forgetDeviceData()`
  (`src/core/offline/deviceData.ts`): query cache, `ds.outbox.<userId>`, `ds.queries.<userId>`,
  the tab's conversation with the electric sheep (`ds.chat.<userId>` in `sessionStorage`), the
  worker's page cache. At boot, snapshots and conversations of _other_ users are dropped too
  (`forgetOtherUsersSnapshots`, `forgetOtherConversations`), never their outboxes. Sign-out is refused offline (the session
  cookie is HttpOnly) and while any dream is still unsynced after the pre-logout sync — a
  logout never drops a dream. Any new per-user client-side storage must be cleared in both
  places.
- **The worker never caches `/api/`, `/_next/data/` or `/`**, stores only `ok` same-origin GET
  responses (pages additionally `!redirected`), and private pages are cached as data-free static
  shells (they SSR without user data — keep it that way). On a slow link it serves a cached shell
  only from the runtime page cache, never the install-day precache (whose chunks are gone after a
  deploy); the precache is for offline. Bump `VERSION` in `public/sw.js` only when its caching
  logic changes; `npm run build` regenerates the git-ignored `public/sw-precache.json` first.
- **Regression testing is mandatory** for changes touching queries, forms, `Header`/`Layout`,
  `_app`, the dreams page or anything under `src/*/offline/`: `npm test` (outbox, syncRunner,
  persistedQueries, querySnapshot) and `test/e2e/offline.e2e.test.ts` (headless Chromium,
  `setOfflineMode`, runs on the dev server). The worker only registers in production: verify it on
  `yarn build && yarn start` with DevTools → Network → Offline and a plain reload (Ctrl+Shift+R
  bypasses service workers).
- **User-facing descriptions to keep in sync**: the blog post
  `src/pages/blog/use-case-four-dreaming-offline/`, the Privacy Policy "Offline storage" bullet
  and the Terms of Service availability bullet.

## Electric sheep (the dream copilot: AI, opt-in) — added 2026-12

"The electric sheep, your dream copilot, not an oracle" ("copilot" lowercase). One sheep on every
page for everyone logged in: its bubble is always open (it does not fold) and shows a hardcoded tip
of a small product tour; a click on the sheep shows the next tip. A tip shows the journal's own
icons right after the words they belong to (the tag of a custom symbol, the filled star of a
favorite, a few built-in symbols: decoration in the colour of the words, never the controls' red),
says a link to the page it stands on as plain words, and goes along with its own link: the tip
whose link was followed is the first one on the page it leads to (maintainer, 2026-12-11).
Opted in (Settings; 18+ for this
feature only, the site stays 16+), the bubble has a chat box too, and every dream and symbol card
gets a speech bubble button that brings the sheep to that card and sends nothing (maintainer,
2026-12-11); a card's "… more" and its pencil bring it too. There the bubble offers a link, "interpret this dream" or "interpret this symbol" (the
user's own symbols only), which asks for the careful interpretation. A typed
message is answered with the journal in front of the model (the sheep's "brain", below). Claude
Haiku via the Anthropic API (plain `fetch`, no SDK), free for the user. Design:
[docs/superpowers/specs/2026-12-10-dream-copilot-design.md](docs/superpowers/specs/2026-12-10-dream-copilot-design.md)
(issue #49; v6.1's MVP stored its interpretations, this design stores nothing). How it is built:
[src/CLAUDE.md](src/CLAUDE.md#electric-sheep-srcelectricsheep). Rules every change must keep:

- **The opt-in flag is enforced on the server** (`assertElectricSheepOn`, in all three endpoints),
  not only in the UI.
- **The opt-in is consent and changes only from its own Settings card.** `UpdateUser.electricSheep`
  is optional and never defaults: `updateUser` keeps the stored value when the field is absent, and
  no other Settings card sends it (a card sends its own fields only, `settingsPayload` in
  `src/users/settingsPayload.ts`: a stale tab cannot tick the box again by saving another card).
  Its own card sends it only when its box was clicked in that edit: an untouched Update from a tab
  that still shows it ticked would tick it again too.
  And a tick counts only when the request names the wording it was given under (`CONSENT_VERSION`
  in `copy.ts`, sent by the card, checked by `optInToStore`): a Settings tab loaded before a
  release that changed what the consent covers shows the old label, and its tick is not taken
  (unticking always is). Raise that number in the same commit as such a change of the label;
  a new wording that agrees to no more than the old one keeps it (and needs no untick).
  The consent is **all or nothing** (maintainer, 2026-12-10: "clearly state that everything would
  be sent"): one box, and ticking it agrees that anything in the dream journal can be sent. The
  `dream_copilot` migration unticked it for everyone once, because what the consent covers
  changed (typed text is sent, and the journal with it): whenever what is sent grows beyond the
  journal, that question is reopened.
- **What is sent is built on the server from the caller's own rows; the browser only names things.**
  `interpretDream` and `interpretSymbol` take only `{ id }`. A typed message (`sayToElectricSheep`)
  sends what was typed (up to 1,024 characters), the last ten exchanges (twenty texts at most, an
  interpretation given in that chat among them, an answer with the labels of the links under it;
  each text cut at 4,096, 24,576 in all), the name of the page and the user's day, and with every
  message, on every page, the sheep's "brain" (maintainer, 2026-12-10; `sheepSight.ts`): the
  **journal** (its exact numbers, the two Settings switches, the user's symbols with their notes,
  while bedtime tracking is on the bedtimes and wake-up times of the 89 most recent days with one
  (maintainer, 2026-12-13; `nights.ts`: the hours asleep and their averages counted by our code),
  and the most recent dreams whole (one longer than 8,192 characters is cut there, and so is the one
  the budget ends in), read back from today until a budget of 61,803 characters fills, 202 at most:
  a budget, not a number of dreams or of days, so a quiet journal is read further back than a busy
  one), the **page in view** (the Dreams page's day with its dreams; Search's filters, how many
  dreams they find and the ones on screen; the names of the symbol cards on screen; on Stats the
  range, the filters, the numbers the charts draw and the symbols chart's symbols; on the FAQ, the
  Privacy Policy, the Terms, Settings and the blog the slug of the card or post the sheep stands on,
  the site's own text) and the **card the sheep stands on**, said as the one the user brought it to
  (the card's button, its "… more", its pencil or a link) or as one it only rests on (a built-in
  symbol too, with the site's own text). The browser names all of that by ids, a day, the filters of
  its address and its time zone; every id is read again under `userId`, and what is not there, or
  not the caller's, names nothing: the message is answered without it, never refused. Never sent:
  the email, the username, any account identifier, the sleep chart as drawn, bedtimes while bedtime
  tracking is off, pictures. The time
  zone is used on our server (which day a dream falls on, and where the range of a link under an
  answer begins and ends: `linkBounds`) and never goes into a prompt. The count next to a Search or
  Stats link under an answer is counted on our server after the answer. The model is told that all
  of it is a dream journal and none of the dreams happened (the refusal risk; the bedtimes and
  wake-up times are the one record of waking life in it), and that a number comes from the site or
  not at all.
- **No address comes from the model, and no link label but for a search's own words.** It picks
  targets from a fixed list (`links.ts`: a card of the registry, a page, a search, Stats, one of
  the user's symbols, a day); our code checks each one against what exists and builds the address
  and the words itself. The one exception: the words a search looks for are the model's (it has
  to say what to search for). They are one line of 100 characters at most, the `q` of an address
  on this site and, in quotes, part of that link's label, a plain text node like the answer
  above it. What does not check out is dropped without a word; three links at most. The
  symbols an answer names are links too, inside its sentences (maintainer, 2026-12-11), and
  the model marks none of them: our code finds the names of the caller's own and switched-on
  symbols in the finished text (`mentions.ts`: whole names, each symbol once, twelve at most)
  and the browser builds the address from the symbol's id. A Stats link
  with filters leads to Search for someone without advanced charting: their charts follow the
  range only, and the count next to a link has to be of what the page shows.
- **Read rights only.** The copilot points the way; none of its endpoints writes a row.
- **The model gets no tools and the request has no retry** (30 s timeout, `max_tokens` 4000: a
  backstop, the thinking before an answer counts against it). A button asks at effort `medium`, a
  typed message at `low` with a JSON schema for the answer (text + link targets); a typed message
  about patterns or about dreams without a tag (`lookCloser`: "blind spots", "what did I miss", "in
  common", "untagged", …) at `medium`, with a closer look asked for, dream by dream (maintainer,
  2026-12-12: "allow more token spending to get a more investigative answer"), and with the room
  for it: 45 s and `max_tokens` 8000 (its notes on every dream ran past 4000 one try in two).
- **What the sheep is, and what is real, gets the zen master** (maintainer, 2026-12-12: "take the
  smart person on a ride … full zen mode", where every other AI gives the cliché): a hidden use
  case, in the chat's system prompt for whoever asks whether it is conscious, alive or real, the
  meaning of life, whether this is a dream. It says plainly that it is an AI when asked whether it
  is a person or a machine, never that it is conscious nor that it is not (nobody can know or
  prove it, of anyone), turns the question back, and plays: koans, Zhuangzi's butterfly, the
  androids' electric sheep, the tree that falls in the forest in every other such answer (a
  question in `zenQuestion`'s words gets a line of ours that keeps that count). Distress or grief
  gets no zen master: a plain and kind answer.
- **Nothing the sheep says is stored on the server**: no column, no table, no log. The
  conversation lives in the browser tab (`sessionStorage`, `ds.chat.<userId>`) and is forgotten by
  its ✕, by bringing the sheep to another dream or symbol, on any other page (but for the answer
  whose own link was followed there), by unticking
  the opt-in, on logout and account deletion (`forgetDeviceData`), and when the tab closes; other
  users' are dropped at boot (`forgetOtherConversations`). Two tabs are two conversations.
- **A conversation belongs to the page it was started on** (maintainer, 2026-12-10: "the chat
  should restart"), and a page has one (maintainer, 2026-12-11): an interpretation is one more
  answer in it, and the sheep carries it where it goes by itself, by a link under an answer or
  with the list. It starts over by its ✕, and when a card's speech bubble button, its "… more"
  or its pencil brings the sheep to another dream or symbol (maintainer, 2026-12-11: an
  interpretation of one card left under another is confusing; on the card the sheep already
  stands on they keep it).
  Any way to another page ends it: forgotten, not hidden, so Back does not bring it back. **One
  answer goes along** (maintainer, 2026-12-11): the one whose own link was followed is the first
  line of the chat on the page it leads to (`followed` / `arrived` in `conversation.ts`), so the
  page the sheep sent you to still says why. Never to Settings, whose sheep says what the cards
  are for. A reload of its own page keeps a chat, and only a reload:
  back on the page by the browser's Back, from another site too, the chat starts over
  (`takenUpAgain`), as the texts say ("until you go to another page"). One link needs no click:
  when an answer's only link names a card of the very page the sheep is
  on (`?id=`), the sheep goes to that card by itself, in place (`jumpTarget`). **A link under an
  answer that leads to where the reader already is is left out** (`leadsHere` in
  `src/core/cardLink.ts`: this page, the card the address names, a search, a range or a day the
  address already says): the same answer on another page shows it.
- **Dream text, typed text, prompts and answers never reach a log or an error message**:
  `rpc-server` logs every thrown error, so the provider never throws and `InvalidMessageError`
  carries nothing of what was sent. The provider's one failure line carries only the status, error
  type, stop reason, request id, or the name of a thrown error (`no_api_key` for a missing key in
  production): never text.
- **Whatever the sheep says is rendered as plain text nodes** (`pre-wrap`), never as HTML. The
  one thing inside an answer that is not its text is ours: around the name of one of the user's
  symbols a link to that symbol's card, with the symbol's own icon after it (the tag where it
  has none), for a typed message's answer and an interpretation alike.
- **Clicking the sheep never asks, and neither does a card's speech bubble button**: the sheep
  shows the next tip, and does nothing while a conversation is in the bubble; while a card's
  offer is, a click sets the offer aside for the next tip and the sheep stays on that card
  (maintainer, 2026-12-13), until the card's button offers again;
  the button (and a card's "… more", and its pencil: maintainer, 2026-12-11) brings the sheep
  to its card, and "less" folds that card's text while the sheep stays. Asking is the "interpret" link in the bubble or the chat box's
  send: the only two things that send anything. Settings
  is the one page without tips: there the sheep says what the card it stands under is for (one
  hardcoded line per card), and a click on it does nothing.
- **The card the sheep stands on is the wide one, and white is for edit mode only** (maintainer,
  2026-12-11). Wide is the width of a card in edit mode (`EXPANDED`); whatever makes a card wide
  without editing it (a link, its "… more", its speech bubble button, the sheep at rest on it)
  leaves it on the cards' grey. White: a dream, a symbol or a Settings card while it is edited,
  and the new dream / new symbol forms. On the hand-written pages too (the FAQ, the Privacy
  Policy, the Terms of Service, the blog index: `LinkedCard`'s `rests`; Settings: the card the
  sheep stands under), for logged-out visitors as well. **Not** where a card has nothing to
  stand out from or the layout is its own: a blog post (one card for the page), the card that
  says a list is empty (a day without dreams, a search without results, no symbols), Stats (its
  5/7 columns) and the logged-out home page.
- **Tips and the other hardcoded lines send nothing anywhere**, and are for everyone logged in,
  opted in or not (a few tips invite to Settings while the sheep is off, five ways, so it comes up
  about one tap in five). Logged-out visitors keep the hardcoded sheep of the public pages (home
  page, blog, FAQ, privacy policy, terms of service): plain text (the FAQ's with the button's icon)
  with no link and nothing about the visitor; the home page's says the site's aggregate numbers
  (already public there), and none of them says AI, on purpose (maintainer: the AI is described
  where it is switched on, and in the FAQ card above the FAQ's sheep and the legal pages' own text).
  One hardcoded sheep has links for a visitor too (maintainer, 2026-12-19): the one under the card
  of an error page (the 404, a crash), which shows the way back: the home page, the FAQ and the
  blog logged out, the journal and Search logged in (`ERROR_SHEEP`, `WayBackSheep`). Never to
  Settings, and no word of AI either.
- **A DEMO account gets the canned answer in production; without `ANTHROPIC_API_KEY` production
  answers "not available"** (development and `ELECTRIC_SHEEP_STUB=1` answer with a placeholder).
- **Limits**: two budgets per user per UTC day, counted apart and kept in memory per process
  (`limiter.ts`): 20 interpretations (`ELECTRIC_SHEEP_DAILY_LIMIT`, dreams and symbols together) and
  50 typed messages (`ELECTRIC_SHEEP_DAILY_MESSAGES`). A failed ask is not counted, but every ask
  takes one of 3 × its limit attempts a day, never given back. The hard money limit is the Claude
  Console workspace spend limit. A dream under 40 characters and a symbol on fewer than 3 dreams are
  not interpreted: their "interpret" link is answered by a line that says so (as the card the sheep
  stands on they go along with a typed message all the same: that card is what is in front of the
  user); the dream text, title, symbol names and the symbol's note are capped, and a symbol is read
  with its most recent dreams, as many as fit into a budget of 121,393 characters, 202 at most
  (`prompts.ts`). Those numbers, the 1,024 / ten / 4,096 / 24,576 of a typed message and the brain's
  budgets (`journal.ts`, `view.ts`: 61,803 characters of recent dreams, 202 at most; 12,345 of
  symbols, a note cut at 314; 20,202 of dreams on screen; `nights.ts`: 89 days of bedtimes; playful on purpose, maintainer 2026-12-12: powers of two, the golden ratio, a Fibonacci number, π) are in the Privacy Policy's wording
  (and only there: the Settings label and the FAQ say none of them): change them together. A typed message is a prompt of up to about 196,000
  characters now (68,000 of them the system prompt, the same for everyone), about 50,000 tokens in a
  Latin script; its order (the system prompt, the journal, the day and page, the view, the card, the
  conversation, the message) puts what two messages share first, for the provider's prompt caching,
  which is not switched on.
- **Offline the copilot is hidden completely** (tips, chat box, the conversation, the buttons; the
  conversation is back with the connection). A hand-written page keeps the line written for its
  spot: that is page content. Every ask is a plain `rpcFetch` behind an `isBrowserOnline()` check,
  never a react-query mutation (one started offline pauses and fires on reconnect). Nothing was
  added to `PERSISTED_QUERY_KEYS`.
- **A card link is `?id=`** on every page (`src/core/cardLink.ts`); the cards of the hand-written
  pages are listed in `src/core/cards.ts`. A slug is an address: once released it never changes. A
  card's `about` is its one line for the model, and changes in the same commit as the card's text.
  The system prompt also has the whole text of every card of the FAQ, the Privacy Policy and the
  Terms of Service and of every blog post (maintainer, 2026-12-12: "keep all the faq cards, privacy,
  terms, blog always in memory"), read from the pages' own source by `siteText.ts`: a page and what
  the sheep knows of it never part. Settings' cards are their `about`, the sheep's own line under
  each and, under its own card, the consent label.
- **Env vars** (server-side, see `.env.example`): `ANTHROPIC_API_KEY`, `ELECTRIC_SHEEP_MODEL`,
  `ELECTRIC_SHEEP_DAILY_LIMIT`, `ELECTRIC_SHEEP_DAILY_MESSAGES`, `ELECTRIC_SHEEP_STUB`.
- **User-facing descriptions to keep in sync.** The details live in the **Privacy Policy** (Data
  We Collect, Legal Basis, Data Retention, Third-Party Services, Cookies) and the **Terms of
  Service**: which click sends what (the "interpret" link or a typed message, the two things that
  send, and only those are listed: maintainer, 2026-12-11, a speech bubble button that "sends
  nothing" only confused there), the numbers, when the tab forgets a conversation (an answer
  whose link is followed comes along). If `buildDreamPrompt`, `buildSymbolPrompt`,
  `buildChatPrompt`, `buildJournal` or `buildView` start sending something else, those two
  change in the same commit, with their "Last updated" date. The **Settings label**
  (`SETTINGS_LABEL` in `src/electricSheep/copy.ts`) and the **FAQ** ("Who can read my dreams?"
  and the electric sheep's four cards since 2026-12-22: what it is, how to ask it, what it sends,
  whether it remembers) say it **short** (maintainer, 2026-12-12: "No one would check it
  if they have to read an essay beforehand"): anything in the journal can be sent to our AI
  provider when you ask the sheep something, never the email or username, nothing of the
  conversation stored on our server (it stays in the tab), 18+, untick at any time (the label),
  and a link to the Privacy Policy, which names the provider. They change only when one of those
  statements stops being true, so a new detail in what is sent touches neither them nor
  `CONSENT_VERSION`, and the tips touch none of these texts. 18+ comes **with its reason**
  wherever 18 is said (maintainer, 2026-12-11: the AI provider's terms ask for extra safeguards
  for anyone younger; the invitation tip says it shorter, a meta description not at all). The
  cards' `about` sentences follow their cards. **Checks** (2026-12-12, design
  [docs/superpowers/specs/2026-12-12-copy-propagation-design.md](docs/superpowers/specs/2026-12-12-copy-propagation-design.md)):
  `src/core/copyStamps.test.ts` fails when a card, a policy or the consent label changed since its
  fingerprint (`copyStamps.json`) was recorded, and says what to read; `npm run copy:stamp` records
  the new ones once that is done. `src/electricSheep/policyNumbers.test.ts` ties every number the
  Privacy Policy quotes to its constant. The pre-commit hook runs both (`lint-staged.config.js`);
  the project skill `copy-change` (`.claude/skills/`) is the map for the rest. The blog post
  `src/pages/blog/use-case-five-dream-interpretation/` says **almost none of it** (maintainer,
  2026-12-15: "remove the more dry stuff which can just stay in the privacy policy or user would
  see anyway after signing up end opting in"): what the sheep is for, in the maintainer's own
  voice, 18+ with its reason, and the small print (what is sent, what never is, nothing stored)
  left to the Privacy Policy, which it links, so a change to what is sent does not touch it. Its
  "Settings" is a link for someone logged in only (`LinkWhenLoggedIn` in `src/core/components/`):
  a public page never links a visitor to Settings.

## Settings saves stay on the page (since 2026-12-19)

From 2023-11 until then every Settings save ended in a full page reload, because without one the
rest of the app kept what it had loaded before (the old GitLab issue 110). What that was, and what
replaced the reload; how it is built: [src/CLAUDE.md](src/CLAUDE.md#forms-srccorecomponents).

- **A card sends its own fields only** (`settingsPayload`, unit-tested): each card's form holds
  the whole user row as it was when the form was made, and a card that sent all of it put the
  other cards' fields back (the built-in symbols switched off a moment ago were on again after a
  bedtime save). Never the email: `updateUser` has none to write (the address is confirmed by
  mail at signup; the Account card shows it in a disabled field). The username is the Account
  card's own field: no other card sends one. `updateUser` keeps what is stored for whatever a
  request leaves out: the two switches no longer default to `false` there, like the opt-in
  never did, and the username is no longer asked of every save.
- **The query cache is refreshed by name** (`refreshAfterSettingsSave`, `src/settings/afterSave.ts`,
  unit-tested): what nothing on the page reads and offline mode does not keep is dropped, the rest
  is marked old and what is on screen asked again, the symbol picker's list right away. Nothing of
  `PERSISTED_QUERY_KEYS` is ever dropped (a day of the journal has to be there offline).
- **The cards are made anew from the stored row after each save** (`saves`), so a tick the server
  did not take shows unticked, as after the reload. The address keeps its `?id=`: the card closes,
  the sheep stays under it, like after Cancel.
- **Regression tests**: `test/e2e/settings-soft-save.e2e.test.ts` never leaves its document after
  the first load (a stale answer has nowhere to hide): run it for any change to Settings, to
  `updateUser`, to the symbol pickers or to the symbols list.

## Notice mail (a script, run by hand) — added 2026-12

A notice to the people with an account about a significant change: one mail each, rarely
(maintainer, 2026-12-24: "notices only, rarely"), never a newsletter and no opt-in machinery.
`npm run notice -- <file>` (`scripts/send-notice.ts`; the logic, unit-tested, in `src/notice/`;
the mail's shell is the one of every other mail, `renderNotice`). Rules every change must keep:

- **Nothing starts it but a person on the server.** No endpoint, no page, no cron. Without a flag
  the script sends nothing (a dry run: counts and a preview page); `--test-to=<address>` sends to
  that address alone, `--rehearse` plays a whole run without mail, `--send` asks before it starts.
- **Only confirmed accounts with the role USER get one** (`audience`, `NOTICE_AUDIENCE`): never an
  address nobody confirmed, which is what the Privacy Policy says, nor the demo and admin accounts.
- **A notice's text is never in the repository.** It is a plain file next to which the script
  keeps its record (`noticeText.ts` has the format: a `Subject:` line and paragraphs, every
  character shown as typed, an https address a link that shows itself).
- **Words and pictures in a notice lead to dreamingsheep.net only** (maintainer, 2026-12-25: the
  FAQ, the blog and the two policies as links in the primary red, a picture at the end).
  `[words](address)` is a link that shows its words, and a paragraph that is nothing but
  `![what it shows](address of a .jpg or .png)` is that picture, linked to the home page; the
  site's name is set in italics by the template, as the welcome mail writes it, and its bare
  address in a sentence ("dreamingsheep.net", in the footer too) is linked by the template: a
  mail program links it by itself otherwise, in its own blue and over http. A picture is
  wider than the text where the window has the room (750px to the text's 550) and as wide as the
  text on a phone: a strip of its own, stacked between two columns (`strip` in `templates.ts`),
  never a negative margin and no media query, which mail programs do not all take. Any other address
  under words is refused when the file is read (a dry run says so): words must never hide where
  a click goes. So is whatever was meant as a link or a picture and is none (an http address, a
  bracket or a blank in it), which would go out as the characters typed. The plain-text half says
  a link's words and then its address, and no picture.
- **Nobody gets a notice twice.** The record (`<file>.sent.json`, by user id) is written before a
  mail leaves and after, so a run that stopped goes on where it stopped. Only a mail that
  certainly did not leave is tried again (the mail service said no, or was never reached:
  `certainlyNotSent`); someone a run died on, or whose mail got no answer, is left alone unless
  `--retry-unconfirmed` says otherwise. One run at a time for a record (`claimRecord`: a
  `.lock` file next to it, which a killed run leaves behind for a person to delete). Three
  mails in a row that went wrong stop a run.
- **No address on the screen, in the record or in an error** (`describeFailure`: a status or the
  kind of error, never a message). The screen and the record say user ids.
- **The footer promises a way out** (`NOTICE_FOOTER`: reply and say so, or delete the account),
  and the `List-Unsubscribe` header says the same to mail programs. It is kept by hand: the
  address goes into `no-more-notices.txt` next to the notice's file, which the script reads.
- **User-facing descriptions to keep in sync**: the Privacy Policy ("Why We Collect It" and
  Gmail's line under Third-Party Services) and the Terms ("9. Changes to Terms").

## Commands

```sh
npm run dev          # next dev → localhost:3000
npm run build        # prisma generate, the worker's precache list, next build
npm run lint         # eslint
npm run type:check   # tsc --noEmit
npm run studio       # prisma studio (loads .env.local via node --env-file)
npm run copy:stamp   # record the copy fingerprints, after reading what depends on a text
npm run migrate:dev  # create/apply migrations locally
npm run migrate:deploy       # apply committed migrations (production runbook)
npm run db:seed              # seed symbols, demo users, demo dreams
npm run notice -- <file>     # a notice mail to the people with an account: a dry run unless told
                             # otherwise (see "Notice mail" above)
node scripts/sheep-shot.mjs  # a picture of one card with the sheep and its bubble, staged and
                             # zoomed (blog, social cards): its knobs are in the file's header

# everything in Docker (see README.md) — add -f docker-compose.dev.yml for hot reload
docker compose -f docker-compose.production.yml -f docker-compose.dev.yml -f docker-compose.local.yml up -d
```

The compose stack has two flavours: without `docker-compose.dev.yml` the app
container serves a **baked production build** (edits need a rebuild); with it, the
repo is bind-mounted and `npm run dev` hot-reloads. The `Dockerfile` has matching
`dev` / `production` targets.

Local seeded demo logins (localhost only): `zhuangzi@dreamingsheep.net` /
`zhuangzi` (rich demo data), also `meh` and `dalecooper` users — see
`db/utils/seedDefaultUsers.ts`.

## Visual baselines: the before picture

`test/visual/__snapshots__`, the visual suite's baselines (`test/visual/README.md`), is git-ignored
and tied to this machine's Chromium: a fresh clone has none, and nothing needs backing up (they are
re-made from `main` in about 20 minutes). They are worth their name only when taken **before the
first change of a feature**. So at the start of a new branch, when they are older than the commit it
starts from or missing, take them first (a production build, `npm run test:visual:update`,
`VISUAL_SEED_DATE=2023-10-29` on the demo data) and tell the maintainer (maintainer, 2026-12-13: "in
case i forget"). `.husky/post-checkout` (`scripts/visual-baselines-reminder.mjs`) prints the same
reminder when a branch is created in a terminal, and never blocks. After a change, re-baseline by
name only the shots whose diffs were read and meant.

## Deploying

Production = a single AWS EC2 box (Ubuntu/ARM): nginx reverse-proxies
:443 → localhost:3000 (with a `maintenance.html` served on 502/503/504),
Postgres runs **locally on the same box**, app config in `.env.local`
(never committed), Next.js app kept alive via `nohup` + shell aliases
(`dream`, `dreamkill`, `dream-restart`, `dreamlog`, `dreamcheck`).

Release flow: bump `"version"` in `package.json` → commit `new version vX.Y.Z`
→ tag `vX.Y.Z` → push tag. GitHub Actions
[.github/workflows/deploy.yml](.github/workflows/deploy.yml) then SSHes into the
box, `git pull`, `yarn install`, `yarn build` (which regenerates the Prisma client
first), restarts. **It does NOT run DB
migrations** — those are applied manually with `npm run migrate:deploy`
(never `migrate dev` in production; the npm script loads `.env.local` via
Node's `--env-file` — bare `npx prisma` still reads only `.env`). Full DB
runbook in [db/CLAUDE.md](db/CLAUDE.md). The maintainer
keeps a private devops cheatsheet (AWS/EC2/S3 setup, nginx config, Gmail OAuth,
DNS, backups) outside this repo — ask rather than guess for infra details.

## Roadmap (see ROADMAP.md)

Phase 1: Tailwind-v4 migration of `sx={{}}` (maintainer-led), tests, TS strict (#3, now unblocked).
Phase 2: Blitz removal **done** (2026-08); offline/PWA mode **done** (2026-10, PR #42); the
Next.js App Router move remains (**not now**).
Phase 3: interactive charts (in progress — issues #6/#7), AI dream interpreter (**done**
2026-12: the electric sheep, a dream copilot since issue #49; the shepherd on Stats is a later
round in ROADMAP.md), public export API.
