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
  dreamingsheep.net may be deployed publicly. Contributions come back via PR.
- Tone of all user-facing copy: playful, literary, lowercase "i", footnotes,
  pop-culture quotes, sign-offs like "Long time no sleep" / "Meh!".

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
  editing interface for cross-linking posts (`getRelatedBlogs`, guard-tested).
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
  the worker's page cache. At boot, snapshots of _other_ users are dropped too
  (`forgetOtherUsersSnapshots`), never their outboxes. Sign-out is refused offline (the session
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

## Electric sheep (AI dream interpretations, opt-in) — added 2026-12

An opt-in AI that reads one dream or one of the user's own symbols on a click (chat-bubble button,
interpretation saved next to it, trash can to forget it). Claude Haiku via the Anthropic API, free for the
user, 18+ for this feature only (the site stays 16+). How it is built:
[src/CLAUDE.md](src/CLAUDE.md#electric-sheep-srcelectricsheep). Rules every change must keep:

- **The opt-in flag is enforced on the server** (`assertElectricSheepOn`), not only in the UI.
- **The opt-in is consent and changes only from its own Settings card.** `UpdateUser.electricSheep`
  is optional and never defaults: `updateUser` keeps the stored value when the field is absent, and
  every other Settings card strips it before submitting (each card sends the whole user row as its
  tab loaded it, so a stale tab would otherwise tick the box again). Its own card sends it only when
  its box was clicked in that edit: an untouched Update from such a tab would tick it again too.
- **An interpret endpoint's input is only `{ id }`.** The server builds the prompt itself from the
  caller's own rows; nothing the client says becomes prompt text.
- **The model gets no tools and the request has no retry** (30 s timeout, `max_tokens` 4000: a
  backstop, the thinking before an answer counts against it).
- **Dream text, prompts and interpretations never reach a log or an error message**: `rpc-server` logs
  every thrown error, so the provider never throws. Its one failure line carries only the status,
  error type, stop reason, request id, or the name of a thrown error (`no_api_key` for a missing
  key in production): never text.
- **An interpretation is rendered as a plain text node** (`pre-wrap`), never as HTML.
- **Clicking the sheep never asks**: it only shows or hides what a card already has, or, with
  nothing of the card's own, the hardcoded teaser (so the sheep is never dead). What opens on
  its own is limited to a fresh load of a dreams day or a symbols page (online, every width): the
  bottom-most saved interpretation, or a hardcoded teaser (on a symbols page of someone without a
  single symbol of their own, one that explains the built-in symbols, opted in or not). The other
  sheep (home page, blog, FAQ, privacy policy, terms of service, Stats, Settings, and the dreams
  page's welcome for an empty journal) are hardcoded bubbles: nothing in them is sent anywhere.
  The five on public pages are plain text (the FAQ's with the button's icon) with no link and
  nothing about the visitor; the home page's says the site's aggregate numbers (already public
  there), and none of them says AI, on purpose (maintainer: the AI is described where it is
  switched on, and in the FAQ card above the FAQ's sheep and the legal pages' own text).
- **A symbol's interpretation is stripped from `getDreams`, `getSymbols` and `getAutocompleteSymbols`**
  (it is fetched by its own card only). "No interpretation" is SQL NULL, not JSON null.
- **A DEMO account gets the canned answer in production; without `ANTHROPIC_API_KEY` production
  answers "not available"** (development and `ELECTRIC_SHEEP_STUB=1` answer with a placeholder).
- **Limits**: 20 interpretations per user per UTC day (`ELECTRIC_SHEEP_DAILY_LIMIT`), dreams and symbols
  together, kept in memory per process (`limiter.ts`); a failed ask is not counted as an interpretation, but
  every ask takes one of 3 × the limit attempts a day, never given back. The hard money limit is the
  Claude Console workspace spend limit. A dream under 40 characters and a symbol on fewer than 3
  dreams are not read; the dream text, title, symbol names and the symbol's note are capped, and
  a symbol is read with its most recent dreams, as many as fit into a budget of 120,000
  characters, 200 at most (`prompts.ts`). Those numbers are in the Privacy Policy's wording; the
  Settings label has only the one that bounds what is sent (the 200: the budget can only make it
  less) and links the policy for the rest: change them together.
- **Offline the feature is hidden completely** (button, bubble, sheep, saved interpretations). Nothing was
  added to `PERSISTED_QUERY_KEYS`: a dream's saved interpretation rides inside the already-persisted
  `getDreams` snapshot and is cleared by `forgetDeviceData`; symbol interpretations are not kept offline.
- **Env vars** (server-side, see `.env.example`): `ANTHROPIC_API_KEY`, `ELECTRIC_SHEEP_MODEL`,
  `ELECTRIC_SHEEP_DAILY_LIMIT`, `ELECTRIC_SHEEP_STUB`.
- **User-facing descriptions to keep in sync** (all state what is sent, to whom, when; and 18+;
  the Settings label says "our AI provider" and links the Privacy Policy, which names it):
  the `SETTINGS_LABEL` in `src/electricSheep/copy.ts`, the Privacy Policy (Third-Party Services,
  Offline storage), the Terms of Service, the FAQ card and the blog post
  `src/pages/blog/use-case-five-dream-interpretation/`. If `buildDreamPrompt`/`buildSymbolPrompt`
  start sending something else, those texts change in the same commit.

## Commands

```sh
npm run dev          # next dev → localhost:3000
npm run build        # next build
npm run lint         # eslint
npm run type:check   # tsc --noEmit
npm run studio       # prisma studio (loads .env.local via node --env-file)
npm run migrate:dev  # create/apply migrations locally
npm run migrate:deploy       # apply committed migrations (production runbook)
npm run db:seed              # seed symbols, demo users, demo dreams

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

## Deploying

Production = a single AWS EC2 box (Ubuntu/ARM): nginx reverse-proxies
:443 → localhost:3000 (with a `maintenance.html` served on 502/503/504),
Postgres runs **locally on the same box**, app config in `.env.local`
(never committed), Next.js app kept alive via `nohup` + shell aliases
(`dream`, `dreamkill`, `dream-restart`, `dreamlog`, `dreamcheck`).

Release flow: bump `"version"` in `package.json` → commit `new version vX.Y.Z`
→ tag `vX.Y.Z` → push tag. GitHub Actions
[.github/workflows/deploy.yml](.github/workflows/deploy.yml) then SSHes into the
box, `git pull`, `yarn install`, `yarn build`, restarts. **It does NOT run DB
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
Phase 3: interactive charts (in progress — issues #6/#7), AI dream interpreter (**MVP done**
2026-12: the electric sheep; later rounds in ROADMAP.md), public export API.
