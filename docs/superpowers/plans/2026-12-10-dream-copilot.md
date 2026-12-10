# The electric sheep, your dream copilot: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One sheep on every page with a tip, a chat box in its bubble for those who opted in, answers that link into the journal's own pages, and nothing the AI says stored on the server.

**Architecture:** Three AI-free foundations first (a card link on every page with an expanded state, the range on Search, a tip sheep on every page), then the conversation on top of them. The conversation lives in the browser tab (`sessionStorage`), the server stays stateless: two interpret endpoints (`{ id }` only, as today, minus saving) and one new endpoint for typed messages, whose answer is text plus link targets picked from a fixed list and turned into addresses and labels by our code.

**Tech Stack:** Next 16.2 pages router, React 18, MUI 5 + Tailwind 4, @tanstack/react-query 4 behind `src/core/rpc-client`, Prisma 3.13 + Postgres, zod, Vitest (unit, and e2e with puppeteer 17), plain `fetch` to the Anthropic API.

**Spec:** `docs/superpowers/specs/2026-12-10-dream-copilot-design.md` (read it first; the plan argues from it).

## Global Constraints

- Frozen dependencies: nothing added or bumped. Node 22 (`source ~/.nvm/nvm.sh && nvm use 22`). No `sx`.
- Prettier: no semicolons, width 100. Tests next to the code; e2e in `test/e2e/`.
- Branch `dream-copilot` from `main`; one PR; one commit per task, by explicit path, never `git add -A`. Never commit `MARKETING-*.md`, `ELECTRIC-SHEEP-TEST-PLAN.md`, a build-modified `next-env.d.ts`.
- `.env.local` is never read, printed or edited. No real API call on the maintainer's key without their yes. Port 3000 is the maintainer's: e2e runs against a server of our own on `:3001`, started with `ELECTRIC_SHEEP_STUB=1 ELECTRIC_SHEEP_DAILY_LIMIT=1000 ELECTRIC_SHEEP_DAILY_MESSAGES=1000`.
- Never reset the database. Fixtures created by a script are deleted by it, whatever happens.
- The sheep has read rights only: no link, tip or answer changes anything.
- Typed text, dream text, prompts and answers never reach a log or an error message.
- An answer is rendered as a plain text node. No address and no link label comes from the model.
- Offline: none of this shows. Every new request checks `isBrowserOnline()` itself.
- Copy: lowercase "i" in the sheep's lines; "copilot" lowercase; the hardcoded sheep on public pages never say "AI" and say nothing about the visitor.
- Anything picked at random or by the logged-in user is decided after mount (no hydration mismatch).
- The `verify` skill before every commit with code. The offline e2e suite before every commit that touches queries, the dreams page, `Header`/`Layout`, `_app` or device storage.
- **Visual baselines are not run or re-made until Task 18.**

## Review Focus

Failure modes the spec implies and no happy-path test exercises; each is pinned by a test in the task named.

1. **A conversation outliving its user in the tab** (A logs out, B logs in): B sees a tip, never A's messages. Tasks 13 and 15.
2. **A model answer that is not what was asked for**: not JSON, an unknown card slug, a symbol the user does not have, eleven links, a `javascript:` string anywhere. The text still shows, bad links are dropped, nothing of the model's becomes an address. Tasks 11 and 14.
3. **An `id` that names nothing**: garbage, another page's slug, a deleted dream, a symbol on a later page of the list, an array (`?id=a&id=b`). The page shows as if it were not there; nothing crashes; the value is never rendered. Tasks 1, 2 and 3.
4. **Text at its limits**: empty or whitespace only, 1,000 characters ending in half an emoji, a history longer than ten exchanges. Refused or cut on the client and again on the server. Tasks 10, 14 and 15.
5. **Going offline in the middle**: a message typed offline is not sent later behind the user's back, and the bubble's chat part is gone while offline. Task 16.

---

## File structure

New:

- `src/core/cardLink.ts`: the `id` parameter (pure).
- `src/core/hooks/useLinkedCard.ts`: "am i the linked card; scroll to me once; expand / fold".
- `src/core/components/LinkedCard.tsx`: a `Card` that takes the expanded state, for the static pages.
- `src/core/cards.ts`: the card registry of the static pages (page, slug, title, one sentence).
- `src/stats/components/RangeToggle.tsx`: the range buttons and the two date pickers, shared by Stats and Search.
- `src/electricSheep/tips.ts`: the tips pool.
- `src/electricSheep/components/TipSheep.tsx`: the sheep with a tip, outside lists.
- `src/electricSheep/conversation.ts`: the conversation's state machine and caps (pure).
- `src/electricSheep/conversationStore.ts`: its `sessionStorage` and the hook every sheep shares.
- `src/electricSheep/links.ts`: link targets, their validation, resolution and labels.
- `src/electricSheep/chatPrompt.ts`: the typed-message prompt.
- `src/electricSheep/mutations/sayToElectricSheep.ts` and `src/electricSheep/client.ts`: the new endpoint and its stub.
- `src/electricSheep/components/SheepThread.tsx`, `ChatBox.tsx`: the messages and the input row.
- `test/e2e/card-links.e2e.test.ts`, `test/e2e/dream-copilot.e2e.test.ts`.
- `db/migrations/<timestamp>_dream_copilot/migration.sql`.

Deleted: `src/dreams/mutations/forgetDreamInterpretation.ts`, `src/symbols/mutations/forgetSymbolInterpretation.ts`, `src/electricSheep/bubbleState.ts` (+ test), `src/electricSheep/components/useInterpretation.ts`, `Teaser.tsx`, `WelcomeSheep.tsx` (its line moves into the pool's `first` slot).

---

## Milestone 1: card links

### Task 1: the `id` parameter and the linked-card hook

**Files:**

- Create: `src/core/cardLink.ts`, `src/core/cardLink.test.ts`, `src/core/hooks/useLinkedCard.ts`

**Interfaces:**

- Produces:

  - `linkedCardId(query: ParsedUrlQuery): string | null`: the `id` parameter, trimmed; `null` when absent, empty or given more than once.
  - `isLinkedCard(query: ParsedUrlQuery, id: string | number): boolean`
  - `withCard(query: ParsedUrlQuery, id: string | number | null): ParsedUrlQuery`: a copy with `id` set, or removed for `null`; every other key kept.
  - `useLinkedCard(id: string | number): { ref: RefObject<HTMLDivElement>; linked: boolean; expand: () => void; fold: () => void }`. Scrolls `ref` into view (smooth) each time `linked` turns true. `expand` / `fold` call `router.replace` with `withCard`, `{ shallow: true, scroll: false }`.
  - `EXPANDED = "-mx-4"` (the class of the expanded state; the cards already carry `transition-margin`).

- [ ] **Step 1: Write the failing test** (`cardLink.test.ts`)

```ts
it("reads one id, as a string", () => {
  expect(linkedCardId({ id: "42" })).toBe("42")
  expect(linkedCardId({ id: " your-data " })).toBe("your-data")
})
it("ignores a missing, an empty and a repeated id", () => {
  expect(linkedCardId({})).toBeNull()
  expect(linkedCardId({ id: "" })).toBeNull()
  expect(linkedCardId({ id: ["a", "b"] })).toBeNull()
})
it("matches numbers and slugs alike", () => {
  expect(isLinkedCard({ id: "42" }, 42)).toBe(true)
  expect(isLinkedCard({ id: "42" }, 4)).toBe(false)
  expect(isLinkedCard({ id: "cookies" }, "cookies")).toBe(true)
})
it("sets and removes the id, keeping the rest", () => {
  expect(withCard({ page: "2", q: "x" }, 7)).toEqual({ page: "2", q: "x", id: "7" })
  expect(withCard({ page: "2", id: "7" }, null)).toEqual({ page: "2" })
})
```

- [ ] **Step 2:** `npx vitest run --config vitest.config.mts src/core/cardLink.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement the three functions and the hook as specified.
- [ ] **Step 4:** Same command → PASS. `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat(links): the id parameter and the linked-card hook`.

### Task 2: dreams and symbols arrive expanded, not in edit mode; "more…"

**Files:**

- Modify: `src/dreams/components/DreamList.tsx` (the `router.query.id` effect near line 150, the card's class near line 175, the description near line 218), `src/symbols/components/SymbolCard.tsx` (the effect near line 93, the edit branch's "occurrences" list near lines 177-198, the note near line 203)
- Create: `test/e2e/card-links.e2e.test.ts`

**Interfaces:**

- Consumes: `useLinkedCard`, `EXPANDED` (Task 1).
- Produces: `data-card-expanded` on the wrapper of an expanded dream or symbol card (what e2e selects on); a `more…` / `less` text button (`data-card-more`) on a search result whose description is cut and on a symbol card that has a note or at least one dream.

Behaviour:

- A dream or symbol whose id is the `id` in the address is expanded: `EXPANDED` on its `Card`, still `bg-mui-secondary-light`. It is not put into edit mode. Edit mode keeps `-mx-4` and white, as today.
- Expanded, a search result drops `line-clamp`; a symbol drops `truncate` on its note and shows the "N occurrences" line and the linked dream titles (move that JSX out of the edit branch into a piece rendered when `linked || isEdit`).
- `more…` calls `expand()`, `less` calls `fold()`. A search result's `more…` shows only when its text is really cut (measure after mount: `scrollHeight > clientHeight`).
- The symbols page's `positionOfId` paging is untouched. `openedByDeepLink` and its cleanup go: there is no edit mode to undo.

- [ ] **Step 1: Write the failing e2e tests** (`card-links.e2e.test.ts`, logged in as zhuangzi; fixtures with the `e2e-sheep-` prefix, deleted in `afterAll`)

```ts
it("a dream link arrives expanded, grey, and not in edit mode", async () => {
  await page.goto(`${BASE}/dreams?date=${day.param}&id=${dreamId}`, { waitUntil: "networkidle2" })
  const card = `[data-card-expanded] .MuiCard-root`
  await page.waitForSelector(card)
  expect(await page.$eval(card, (c) => c.className.includes("-mx-4"))).toBe(true)
  expect(await page.$eval(card, (c) => c.className.includes("bg-mui-secondary-light"))).toBe(true)
  expect(await countOf(page, `form[id="update-dream_${dreamId}"]`)).toBe(0)
})
it("the pencil then swaps the text for the form without moving the card", async () => {
  /* left edge before === after */
})
it("a symbol link arrives expanded and lists its dreams; built-ins too", async () => {
  /* "1 occurrence" and the dream's title as a link, no SymbolForm */
})
it("more… on a search result shows the whole dream, and on another card folds the first", async () => {
  /* countOf('[data-card-expanded]') stays 1 */
})
it("an id that names nothing changes nothing", async () => {
  for (const id of ["999999999", "nonsense", "%3Cscript%3E"]) {
    /* page loads, no [data-card-expanded], no console error */
  }
})
```

- [ ] **Step 2:** Run against `:3001` → the first three FAIL (edit form present), the last passes or fails on a console error.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `card-links`, `dreams`, `symbols`, `search` and `offline` e2e files → PASS (fix any test that relied on a link opening edit mode).
- [ ] **Step 5:** Commit `feat(links): dreams and symbols arrive expanded, not in edit mode; more…`.

### Task 3: the card registry and links on the static pages

**Files:**

- Create: `src/core/cards.ts`, `src/core/cards.test.ts`, `src/core/components/LinkedCard.tsx`
- Modify: `src/pages/faq/index.tsx` (16 cards), `src/pages/privacy-policy/index.tsx` (11), `src/pages/terms-of-service/index.tsx` (10), `src/pages/blog/index.tsx`, `src/users/components/UpdateUserForm.tsx` (7 cards), `src/pages/settings/index.tsx` (line 69)
- Test: `test/e2e/card-links.e2e.test.ts`

**Interfaces:**

- Produces:
  - `type CardPage = "faq" | "privacy-policy" | "terms-of-service" | "settings"`
  - `interface SiteCard { page: CardPage; id: string; title: string; about: string }`
  - `SITE_CARDS: readonly SiteCard[]` and `cardsOf(page: CardPage): SiteCard[]`
  - `<LinkedCard id="…" className? >`: an MUI `Card` with `data-card-id`, the hook's `ref`, `transition-margin`, and `EXPANDED` + `data-card-expanded` while linked.
- Slugs: Settings uses its form ids (`user`, `change-password`, `symbols`, `bedtime`, `advanced-charting`, `electric-sheep`) and `your-data`. FAQ, Privacy and Terms get kebab-case slugs of the card's subject (`who-can-read-my-dreams`, `export`, `data-we-collect`, `cookies`, `your-content`, …), never a number from a title. `about` is one sentence, at most 200 characters, on what the card answers: it is what the copilot will know about the card (Task 14), and the maintainer reviews it.

Behaviour:

- FAQ, Privacy, Terms: every card is a `LinkedCard` with its registry slug.
- Blog index: each post's card is a `LinkedCard` with `id={blog.href}`; with an `id` and no `page` in the address, the page that holds that post is shown (`router.replace` adding `page`, shallow, no scroll), as the symbols page does.
- Settings: an `id` that is a form id opens that card in edit mode on arrival (`setEditForm`) and scrolls to it; `your-data` is only expanded. After Update the page reloads to `/settings` without `id` (still a full reload: `window.location.assign`).
- Logged out, the same links work on the public pages; nothing else changes there.

- [ ] **Step 1: Write the failing tests**

```ts
// cards.test.ts
it("slugs are unique per page, and every card says what it answers", () => {
  for (const page of ["faq", "privacy-policy", "terms-of-service", "settings"] as const) {
    const ids = cardsOf(page).map((card) => card.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const card of cardsOf(page)) {
      expect(card.id).toMatch(/^[a-z0-9-]+$/)
      expect(card.about.length).toBeGreaterThan(0)
      expect(card.about.length).toBeLessThanOrEqual(200)
    }
  }
})
it("the pages and the registry name the same cards", () => {
  // read each page's source, collect every <LinkedCard id="…"> (and Settings' form ids + your-data),
  // and compare the sorted lists with cardsOf(page)
})
```

E2E, added to `card-links.e2e.test.ts`: a FAQ, a Privacy and a Terms card by slug (scrolled into the viewport, `data-card-expanded`), logged in and logged out; `/blog?id=<a post on page 2>` shows page 2 with that card expanded; `/settings?id=advanced-charting` shows that card's form, and after Update the address has no `id` and no card is in edit mode; `/settings?id=your-data` expands without a form.

- [ ] **Step 2:** unit → FAIL; e2e → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** unit, `card-links`, `public`, `settings-stats`, `accessible-names` e2e → PASS.
- [ ] **Step 5:** Commit `feat(links): a link to any card of the FAQ, the legal pages, the blog index and Settings`.

## Milestone 2: the range on Search

### Task 4: the range in the search query

**Files:**

- Modify: `src/stats/helpers/range.ts`, `src/stats/helpers/range.test.ts`, `src/dreams/utils/buildDreamSearchWhere.ts`, `src/dreams/utils/buildDreamSearchWhere.test.ts`

**Interfaces:**

- Produces, in `range.ts`:
  - `rangeFromQuery(query: ParsedUrlQuery): { range: Range; custom: CustomRange | null } | null`: `null` when there is no valid `range`; `custom` needs both `from` and `to` as `yyyy-MM-dd`, else the range is treated as absent.
  - `rangeToQuery(range: Range, custom: CustomRange | null | undefined, always: boolean): { range?: string; from?: string; to?: string }`: for `"all"` it returns `{}` unless `always`, then `{ range: "all" }`.
- `DreamSearchValues` gains `range?: Range` and `custom?: CustomRange`; `parseDreamSearchQuery` fills them from `rangeFromQuery`; `buildDreamSearchWhere` adds `{ dreamAt: resolveRangeBounds(range, custom) }` to its `AND` when the bounds are not `null`.

- [ ] **Step 1: Write the failing tests**

```ts
// range.test.ts
it("reads a preset, a complete custom window, and nothing else", () => {
  expect(rangeFromQuery({ range: "week" })).toEqual({ range: "week", custom: null })
  expect(rangeFromQuery({ range: "custom", from: "2026-11-01", to: "2026-11-30" })).toEqual({
    range: "custom",
    custom: { from: "2026-11-01", to: "2026-11-30" },
  })
  expect(rangeFromQuery({ range: "custom", from: "2026-11-01" })).toBeNull()
  expect(rangeFromQuery({ range: "fortnight" })).toBeNull()
  expect(rangeFromQuery({})).toBeNull()
})
it("writes all only when asked to", () => {
  expect(rangeToQuery("all", null, false)).toEqual({})
  expect(rangeToQuery("all", null, true)).toEqual({ range: "all" })
  expect(rangeToQuery("month", null, false)).toEqual({ range: "month" })
})
// buildDreamSearchWhere.test.ts, with vi.setSystemTime
it("no range searches everything; a range bounds dreamAt as Stats does", () => {
  expect(JSON.stringify(buildDreamSearchWhere({}))).not.toContain("dreamAt")
  const where = buildDreamSearchWhere({ range: "week" })
  expect(where.AND).toContainEqual({ dreamAt: resolveRangeBounds("week") })
})
```

- [ ] **Step 2:** both files → FAIL. **Step 3:** implement. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(search): a range in the search query, cut as Stats cuts it`.

### Task 5: the toggle in Search's filters, handed over both ways

**Files:**

- Create: `src/stats/components/RangeToggle.tsx` (the buttons at `src/pages/stats/index.tsx:216-256` and the custom date pickers under them, moved out unchanged)
- Modify: `src/pages/stats/index.tsx`, `src/dreams/components/DreamSearchForm.tsx`, `src/pages/search/index.tsx` (`search()`, `initialValues`, `statsQuery`), `src/stats/components/AdvancedStats.tsx` (the "View as list" link, lines 156-169)
- Test: `test/e2e/search.e2e.test.ts`, `test/e2e/settings-stats.e2e.test.ts`

**Interfaces:**

- Consumes: `rangeFromQuery`, `rangeToQuery` (Task 4).
- Produces: `<RangeToggle range custom onRange onCustom />`.

Behaviour:

- Search's filter panel shows the toggle; default "all". `search()` writes `rangeToQuery(range, custom, false)` with the other filters.
- "View stats" and "View as list" write `rangeToQuery(range, custom, true)`.
- Stats, arriving with a valid range in the address, uses it (and its custom window) in place of the remembered one, and remembers it; without one it behaves as today.

- [ ] **Step 1: Write the failing e2e tests**

```ts
it("search from the top bar searches everything", async () => {
  /* no range in the address, the toggle shows all */
})
it("a range narrows the results, and View stats carries it", async () => {
  // pick "week" in the filters → the address has range=week; "N results"; click View stats →
  // /stats…range=week, the week button is pressed, "N matching dreams" with the same N
})
it("View as list carries the range back, all included", async () => {
  // on Stats choose all, View as list → the address has range=all and Search shows every dream;
  // back on Stats choose month, View as list → range=month and the same count as Stats
})
```

- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** `search`, `settings-stats` → PASS; unit suite green.
- [ ] **Step 5:** Commit `feat(search): the range toggle inside the filters, carried to Stats and back`.

## Milestone 3: nothing stored

### Task 6: the interpret endpoints stop saving; the forget endpoints and the columns go

**Files:**

- Modify: `db/schema.prisma` (drop `Dream.interpretation`, `Symbol.interpretation`), `src/electricSheep/interpretation.ts` (+ test), `src/dreams/mutations/interpretDream.ts`, `src/symbols/mutations/interpretSymbol.ts`, `src/dreams/queries/getDreams.ts`, `src/symbols/queries/{getSymbols,getSymbol,getSymbolsWithUsage,getAutocompleteSymbols}.ts`, `src/core/rpc-registry.ts` (+ its test's count: 36 → 34), `src/dreams/client.ts`, `src/symbols/client.ts`, `src/settings/components/ExportDreams/index.tsx`, `db/CLAUDE.md`
- Create: `db/migrations/<timestamp>_dream_copilot/migration.sql`
- Delete: the two `forget…Interpretation.ts` mutations
- Test: `test/e2e/electric-sheep.e2e.test.ts` (its API block)

**Interfaces:**

- Produces: `type InterpretResult = { ok: true; text: string; partial: ReadingPartial | null } | { ok: false; reason: SheepSilence }`. `interpretation.ts` keeps `SheepSilence`, `ReadingPartial`, `InterpretResult` and nothing about a stored document.

The migration, in this order:

```sql
-- everyone ticks the box again under the new wording
UPDATE "User" SET "electricSheep" = false;
ALTER TABLE "Dream" DROP COLUMN "interpretation";
ALTER TABLE "Symbol" DROP COLUMN "interpretation";
```

Create it with `npm run migrate:dev -- --name dream_copilot --create-only`, add the `UPDATE`, and **tell the maintainer before applying it locally**: it deletes their local saved interpretations and switches every local opt-in off. Never accept a reset if Prisma offers one. `db/CLAUDE.md` gets the release note: **deploy first, migrate after** (the old code reads these columns, the new code does not), the reverse of v6.1.0.

- [ ] **Step 1: Write the failing tests.** In the e2e API block: "reads a dream" expects `{ ok: true, text }` and no `interpretation`; "asking again asks again" (a second call returns a text, and `getDreams` rows have no `interpretation` key); the forget endpoints answer 404; the PDF export has no interpretation lines. Unit: the registry counts 34.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implement. Until Task 15 the cards keep the answer in their own state (`useInterpretation` reads the text from the mutation's result instead of from the row; the trash can and "show on load" go). This in-between state is not released.
- [ ] **Step 4:** unit, `electric-sheep` (rewritten where it tested saving, forgetting and opening on load), `isolation`, `offline` → PASS.
- [ ] **Step 5:** Commit `feat(electric-sheep)!: nothing the sheep says is stored`.

## Milestone 4: a sheep with a tip on every page

### Task 7: the tips pool

**Files:**

- Create: `src/electricSheep/tips.ts`, `src/electricSheep/tips.test.ts`
- Modify: `src/electricSheep/copy.ts` (a `TIPS` block; `STATS_COPY.didYouKnow*`, `tipAdvancedCharting`, `tipSleepTracking`, `TEASER_COPY` move into it), `src/electricSheep/statsLines.ts` (+ test: keeps only the line about the charts in view)

**Interfaces:**

- Produces:
  - `type Tip = string | { before: string; link: string; after: string; href: RouteUrlObject }`
  - `interface TipContext { optedIn: boolean; advancedCharting: boolean; trackSleepingTime: boolean }`
  - `tipPool(ctx: TipContext): Tip[]`
  - `nextTip<T>(pool: readonly T[], previous: T | null, random: number): T` (today's `pickPlentyLine`, moved)
  - `tipText(tip: Tip): string`
- The pool: today's Stats tips; the two invitations, only while that setting is off; the built-in symbols line; the invitation to the copilot, only without the opt-in; the seven new lines and the three home screen variants of the spec. A tip about a blog post links to `Routes.BlogPage({ id: "<slug>" })`, never to the article.

- [ ] **Step 1: Write the failing test**

```ts
const all = { optedIn: true, advancedCharting: true, trackSleepingTime: true }
it("the home screen has at least three tips, each linking to the blog index card", () => {
  const home = tipPool(all).filter((tip) => tipText(tip).includes("home screen"))
  expect(home.length).toBeGreaterThanOrEqual(3)
  for (const tip of home) expect(typeof tip !== "string" && tip.href.pathname).toBe("/blog")
})
it("no tip links to a blog article", () => {
  for (const tip of tipPool(all))
    if (typeof tip !== "string") expect(tip.href.pathname).not.toMatch(/^\/blog\/./)
})
it("the invitations show only while there is something to switch on", () => {
  expect(tipPool(all).some((tip) => tipText(tip).includes("advanced charting in"))).toBe(false)
  expect(
    tipPool({ ...all, advancedCharting: false }).some((tip) =>
      tipText(tip).includes("advanced charting in")
    )
  ).toBe(true)
  expect(
    tipPool({ ...all, optedIn: false }).some((tip) => tipText(tip).includes("Privacy Policy"))
  ).toBe(true)
})
it("never the same tip twice in a row", () => {
  /* nextTip over 50 randoms */
})
it("no tip says AI, and none claims nothing is collected", () => {
  for (const tip of tipPool({ ...all, optedIn: true })) {
    expect(tipText(tip)).not.toMatch(/\bAI\b/)
    expect(tipText(tip)).not.toMatch(/collect(s|ing)? (nothing|no data)/i)
  }
})
```

- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** → PASS (and `statsLines.test.ts` updated).
- [ ] **Step 5:** Commit `feat(electric-sheep): one pool of tips for the whole journal`.

### Task 8: the tip sheep on the static pages, Stats, Settings and the articles

**Files:**

- Create: `src/electricSheep/components/TipSheep.tsx`
- Modify: `src/electricSheep/components/SheepSays.tsx` (takes `onSheepClick`), `src/core/components/LinkedCard.tsx`, `src/pages/{faq,privacy-policy,terms-of-service,blog}/index.tsx`, `src/electricSheep/components/StatsSheep.tsx`, `src/users/components/UpdateUserForm.tsx`, `src/core/components/RelatedPosts.tsx`, `src/pages/index.tsx`
- Delete: `src/electricSheep/components/Teaser.tsx`
- Test: `test/e2e/dream-copilot.e2e.test.ts` (new), `test/e2e/public.e2e.test.ts`

**Interfaces:**

- Consumes: `tipPool`, `nextTip` (Task 7); `useLinkedCard` (Task 1).
- Produces:
  - `<TipSheep first?: ReactNode gap? className? />`: the sheep of `SheepSays` with `data-sheep-tip`. Server-rendered and for a logged-out visitor it shows `first` and is not clickable (today's markup, unchanged). For a logged-in, online user, after mount: with `first` it shows `first`, without it a random tip; a click on the sheep shows `nextTip`. It renders nothing offline when it has no `first`.
  - `useSheepMoved(page: CardPage | "blog"): boolean`: a logged-in user arrived by a link that names a card of this page.
- Behaviour:

  - A static page renders `<TipSheep first={its line} />` at its spot unless `useSheepMoved`; then the linked `LinkedCard` renders `<TipSheep />` under itself (no `first`).
  - The blog index, logged in: under the Patreon post on the page that holds it (`first` = its line); on the other pages under the last-but-one card.
  - `RelatedPosts` takes `sheep?: boolean` (default true) and renders a `<TipSheep />` above its heading, also when there are no related posts; the home page passes `sheep={false}`.
  - Stats: `first` is the line about the charts in view when there is one, else none. The separate invitation paragraph goes (it is in the pool).
  - Settings: `first` is the preview line; the sheep is no longer hidden while a card is edited.

- [ ] **Step 1: Write the failing e2e tests** (`dream-copilot.e2e.test.ts`)

```ts
const TIP = "[data-sheep-tip]"
it.each([
  "/faq",
  "/blog",
  "/privacy-policy",
  "/terms-of-service",
  "/stats",
  "/settings",
  "/blog/the-brainstorming",
])("%s: one sheep, a bubble that is open, and a click that brings another tip", async (path) => {
  // visibleCount(TIP) === 1; text A; click the sheep → text B !== A; click again → !== B;
  // the bubble is never gone in between
})
it("the FAQ's own line shows first, and not when the sheep was moved by a link", async () => {
  // /faq → aroundIconText(FAQ_SHEEP); /faq?id=export → the sheep is under that card and says a tip
})
it("logged out, the public pages are exactly as before", async () => {
  /* public.e2e's expectations, not clickable */
})
```

- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** `dream-copilot`, `public`, `settings-stats`, `accessible-names` → PASS.
- [ ] **Step 5:** Commit `feat(electric-sheep): a sheep with a tip on every static page, Stats, Settings and the articles`.

### Task 9: the tip sheep on the lists and the empty pages

**Files:**

- Modify: `src/electricSheep/sheepPlacement.ts` (+ test), `src/electricSheep/components/useSheepPlacement.ts`, `src/electricSheep/components/InterpretationBubble.tsx`, `src/dreams/components/DreamList.tsx`, `src/symbols/components/SymbolCard.tsx`, `src/symbols/components/SymbolsList.tsx`, `src/pages/dreams/index.tsx`, `src/pages/symbols/index.tsx`, `src/symbols/queries/getSymbolsWithUsage.ts` (`customCount` goes if nothing reads it)
- Delete: `src/electricSheep/components/WelcomeSheep.tsx` (its line becomes the `first` of the empty journal's `TipSheep`)
- Test: `test/e2e/dream-copilot.e2e.test.ts`, `test/e2e/electric-sheep.e2e.test.ts`

**Interfaces:**

- Produces, in `sheepPlacement.ts`: `sheepCard(ids: number[], about: number | null, linked: number | null): number | null`, in the spec's order: the card the conversation is about (until Task 15: the card whose answer is open), else the linked card, else `restingCardId(ids)`. `teaserOn`, `toggledTeaser`, `onLoad`, `sheepSymbols` and `LoadDecision` are deleted.
- `useSheepPlacement({ cards: number[], online })` returns per card `{ hasSheep: boolean }`; it no longer depends on the opt-in.

Behaviour:

- The sheep's card always shows a bubble: the card's answer while one is open (Task 6's in-between state), otherwise a tip from the pool. The sheep's click hides an open answer, otherwise shows the next tip. Nothing folds.
- Not opted in: the same sheep and tips, no speech bubble buttons.
- The symbols page's sheep may stand on a built-in symbol's card.
- Empty pages: `DreamList`'s "no dreams" card is followed by a `<TipSheep />` (the dreams page passes the welcome as `first` for an empty journal, as decided by `emptyJournalDay`); the symbols page renders one under its jump box when its list is empty.
- Offline: no sheep on the lists, as today.

- [ ] **Step 1: Write the failing tests**

```ts
// sheepPlacement.test.ts
it("stands on the conversation's card, else the linked one, else at rest", () => {
  expect(sheepCard([1, 2, 3], null, null)).toBe(2)
  expect(sheepCard([1, 2, 3], null, 3)).toBe(3)
  expect(sheepCard([1, 2, 3], 1, 3)).toBe(1)
  expect(sheepCard([1, 2, 3], 9, 3)).toBe(3) // the conversation's card is not on this page
  expect(sheepCard([1, 2, 3], null, 9)).toBe(2)
  expect(sheepCard([], null, null)).toBeNull()
})
```

E2E: a sheep with a tip on a dreams day, on Search (page 1 and 2), on a symbols page of built-ins, on an empty day, on a search without results, and on an empty symbols list (answers faked with `fakeGetDreams` and its symbols twin); opted out, the same, with no speech bubble button; `more…` on another card moves the sheep there; offline, none.

- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** unit; `dream-copilot`, `electric-sheep` (teaser tests rewritten as tip tests), `offline`, `symbols`, `search`, `dreams` → PASS.
- [ ] **Step 5:** Commit `feat(electric-sheep): the tip sheep on the lists and the empty pages`.

## Milestone 5: the conversation

### Task 10: the conversation's state

**Files:**

- Create: `src/electricSheep/conversation.ts`, `src/electricSheep/conversation.test.ts`

**Interfaces:**

- Produces:

```ts
export const MAX_MESSAGE_CHARS = 1000
export const MAX_EXCHANGES = 10 // sent along with a message
export const MAX_HISTORY_TEXT_CHARS = 4000 // of one earlier message, when sent along
export type About = { kind: "dream" | "symbol"; id: number }
export type ChatLink = { href: RouteUrlObject; label: string }
export type ChatMessage =
  | { from: "you"; text: string }
  | { from: "sheep"; text: string; links: ChatLink[]; note: string | null }
  | { from: "sheep"; silence: SheepSilence }
export interface Conversation {
  about: About | null
  messages: ChatMessage[]
  pending: boolean
}
export const NO_CONVERSATION: Conversation
export type ConversationEvent =
  | { type: "started"; about: About } // a speech bubble click: forgets what was there
  | { type: "said"; text: string }
  | { type: "answered"; message: ChatMessage }
  | { type: "failed" } // the unavailable shrug
  | { type: "forgotten" } // ✕, logout
export function nextConversation(state: Conversation, event: ConversationEvent): Conversation
export function cleanMessage(text: string): string | null // trimmed, cut at MAX_MESSAGE_CHARS without half an emoji; null when empty
export function history(messages: ChatMessage[]): { from: "you" | "sheep"; text: string }[] // the last MAX_EXCHANGES exchanges, shrugs left out, each text cut
```

- [ ] **Step 1: Write the failing test**

```ts
it("a speech bubble click starts over, about that card, and waits", () => {
  const talking = {
    about: { kind: "dream", id: 1 },
    messages: [{ from: "you", text: "hi" }],
    pending: false,
  }
  expect(nextConversation(talking, { type: "started", about: { kind: "symbol", id: 7 } })).toEqual({
    about: { kind: "symbol", id: 7 },
    messages: [],
    pending: true,
  })
})
it("typing keeps the card the conversation is about, and one thing is asked at a time", () => {
  const said = nextConversation(NO_CONVERSATION, {
    type: "said",
    text: "where are my flying dreams?",
  })
  expect(said).toEqual({
    about: null,
    messages: [{ from: "you", text: "where are my flying dreams?" }],
    pending: true,
  })
  expect(nextConversation(said, { type: "said", text: "again" })).toBe(said)
})
it("an answer, a shrug and a failure all end the wait", () => {
  /* answered; failed → { from: "sheep", silence: "unavailable" } */
})
it("an answer that arrives after ✕ is dropped", () => {
  expect(
    nextConversation(NO_CONVERSATION, {
      type: "answered",
      message: { from: "sheep", text: "late", links: [], note: null },
    })
  ).toBe(NO_CONVERSATION)
})
it("cleanMessage refuses nothing-but-spaces and never cuts through an emoji", () => {
  expect(cleanMessage("   ")).toBeNull()
  expect(cleanMessage("a".repeat(999) + "🐑")).toBe("a".repeat(999))
})
it("history is the last ten exchanges, without shrugs", () => {
  /* 12 exchanges in → 20 entries out, oldest gone */
})
```

- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(electric-sheep): the conversation as a state machine`.

### Task 11: link targets

**Files:**

- Create: `src/electricSheep/links.ts`, `src/electricSheep/links.test.ts`

**Interfaces:**

- Consumes: `SITE_CARDS` (Task 3), `rangeToQuery` (Task 4), `Routes`.
- Produces:

```ts
export const MAX_LINKS = 3
export const LinkTarget: z.ZodType<LinkTargetT> // a discriminated union on `kind`:
//  { kind: "card"; page: CardPage | "blog"; id: string }
//  { kind: "page"; page: "dreams" | "symbols" | "search" | "stats" | "settings" | "faq" | "blog" | "privacy-policy" | "terms-of-service" }
//  { kind: "search" | "stats"; q?; favorite?: boolean; time?: DreamTime[]; mood?: number[]; recall?: RecallTime[]; type?: DreamType[]; symbols?: string[]; range?: Range; from?: string; to?: string }
//  { kind: "symbol"; name: string }
//  { kind: "day"; date: string } // yyyy-MM-dd
export const LINK_TARGET_JSON_SCHEMA: object // the same shapes, for the model's structured output
export interface LinkWorld {
  symbols: { id: number; name: string }[]
  posts: { slug: string; title: string }[]
}
export type ResolvedLink = { href: RouteUrlObject; label: string; search?: DreamSearchValues } // `search`: what to count
export function resolveLinks(raw: unknown, world: LinkWorld): ResolvedLink[]
```

- `resolveLinks` takes whatever the model returned under `links`: it keeps what parses, at most `MAX_LINKS`, drops a card that is not in the registry (or, for `blog`, not a post), resolves symbol names case-insensitively against `world.symbols` (an unknown name in a filter falls back to the text search `q`; an unknown `symbol` target is dropped), and writes every label itself ("FAQ: Can i export my dream journal?", "Settings: Advanced charting", "Search: flying, last month", "Symbols: flying", "Dreams: 3 December 2026").

- [ ] **Step 1: Write the failing test**

```ts
const world = {
  symbols: [
    { id: 5, name: "flying" },
    { id: 9, name: "Apu" },
  ],
  posts: [{ slug: "use-case-two-add-to-home-screen", title: "Use case two" }],
}
it("builds the address and the label itself", () => {
  expect(
    resolveLinks([{ kind: "card", page: "settings", id: "advanced-charting" }], world)
  ).toEqual([
    {
      href: { pathname: "/settings", query: { id: "advanced-charting" } },
      label: "Settings: Advanced charting",
    },
  ])
})
it("a search by a symbol's name becomes its id, and a range goes along", () => {
  const [link] = resolveLinks([{ kind: "search", symbols: ["FLYING"], range: "month" }], world)
  expect(link.href).toEqual({ pathname: "/search", query: { symbols: "5", range: "month" } })
  expect(link.search).toEqual({ symbolIds: [5], range: "month" })
})
it("drops what it does not know, and keeps the rest", () => {
  expect(
    resolveLinks(
      [
        { kind: "card", page: "faq", id: "no-such-card" },
        { kind: "symbol", name: "unicorn" },
        { kind: "page", page: "javascript:alert(1)" },
        { kind: "url", href: "https://example.com" },
        "nonsense",
        { kind: "page", page: "stats" },
      ],
      world
    )
  ).toEqual([{ href: { pathname: "/stats" }, label: "Stats" }])
})
it("never more than three, and nothing from something that is not a list", () => {
  expect(resolveLinks(Array(11).fill({ kind: "page", page: "faq" }), world)).toHaveLength(3)
  expect(resolveLinks("https://example.com", world)).toEqual([])
  expect(resolveLinks(undefined, world)).toEqual([])
})
```

- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(electric-sheep): link targets the copilot may pick, resolved and labelled by us`.

### Task 12: two budgets, two efforts, a structured answer

**Files:**

- Modify: `src/electricSheep/limiter.ts` (+ test), `src/electricSheep/consult.ts` (+ test), `src/electricSheep/provider.ts` (+ test), `.env.example`

**Interfaces:**

- Produces:
  - `type Budget = "reading" | "message"`; `reserve(userId, now?, env?, budget: Budget = "reading")`, `refund(…, budget)`; `DEFAULT_DAILY_MESSAGES = 50`, env `ELECTRIC_SHEEP_DAILY_MESSAGES`. The two budgets are counted apart; each has its `ATTEMPTS_PER_READING` attempts.
  - `askElectricSheep(prompt, deps, options?: { effort?: "low" | "medium"; schema?: object })`: `output_config: { effort }` (default `"medium"`), plus `format: { type: "json_schema", schema }` when a schema is given. Nothing else in the request changes.
  - `consult(who, prompt, deps, options?: { budget?: Budget; effort?; schema? })`.
- Before relying on the structured format, check once that the model offers it (the Models API's capabilities, a free request, with the maintainer's yes since it uses their key). If it does not, the prompt asks for the same JSON in words and Task 14 parses leniently; the validation is the same either way.

- [ ] **Step 1: Write the failing tests.** Limiter: 50 messages pass and the 51st does not while a reading still does, and the other way round at 20. Provider: with `{ effort: "low", schema }` the body is exactly today's plus `output_config: { effort: "low", format: { type: "json_schema", schema } }`; without options it is exactly today's. Consult: `budget: "message"` reserves and refunds on that budget.
- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat(electric-sheep): a budget and an effort of its own for typed messages`.

### Task 13: the conversation's storage

**Files:**

- Create: `src/electricSheep/conversationStore.ts`, `src/electricSheep/conversationStore.test.ts`
- Modify: `src/core/offline/deviceData.ts`, `src/core/offline/OfflineSupport.tsx` (where the query client is reset on a user change)

**Interfaces:**

- Consumes: `nextConversation`, `NO_CONVERSATION` (Task 10).
- Produces:
  - `chatKey(userId: number): string` → `ds.chat.<userId>`
  - `readConversation(storage: Storage, userId: number): Conversation` (anything that lost its shape reads as `NO_CONVERSATION`; `pending` is never restored as true)
  - `writeConversation(storage, userId, conversation)`, `clearConversation(storage, userId)`; none of them throws.
  - `useConversation(): [Conversation, (event: ConversationEvent) => Conversation]`: one store for the whole tab (`useSyncExternalStore`), read after mount from `sessionStorage` for the session's user, written on every change. Logged out it is `NO_CONVERSATION` and events do nothing.
- `forgetDeviceData` clears it (logout, account deletion); a user change under an open tab clears it too.

- [ ] **Step 1: Write the failing test** (a fake `Storage`)

```ts
it("each user has a conversation of their own", () => {
  writeConversation(storage, 1, talking)
  expect(readConversation(storage, 2)).toEqual(NO_CONVERSATION)
  expect(readConversation(storage, 1).messages).toEqual(talking.messages)
})
it("a reload never comes back waiting", () => {
  writeConversation(storage, 1, { ...talking, pending: true })
  expect(readConversation(storage, 1).pending).toBe(false)
})
it("broken storage reads as no conversation and never throws", () => {
  storage.setItem(chatKey(1), "{not json")
  expect(readConversation(storage, 1)).toEqual(NO_CONVERSATION)
  expect(() => writeConversation(throwingStorage, 1, talking)).not.toThrow()
})
it("forgetDeviceData forgets it", () => {
  /* written, then forgetDeviceData(1) → gone */
})
```

- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** → PASS; the offline unit tests stay green.
- [ ] **Step 5:** Commit `feat(electric-sheep): the conversation lives in the tab and is forgotten with the device data`.

### Task 14: the typed-message endpoint

**Files:**

- Create: `src/electricSheep/chatPrompt.ts`, `src/electricSheep/chatPrompt.test.ts`, `src/electricSheep/mutations/sayToElectricSheep.ts`, `src/electricSheep/client.ts`
- Modify: `src/core/rpc-registry.ts` (+ test: 34 → 35), `src/electricSheep/prompts.ts` (export what the chat prompt shares: the voice, the fixed safety lines, `ANSWER_IN_ENGLISH`)

**Interfaces:**

- Consumes: `consult` with `{ budget: "message", effort: "low", schema }` (Task 12), `resolveLinks`, `LINK_TARGET_JSON_SCHEMA` (Task 11), `SITE_CARDS` (Task 3), `buildDreamPrompt` and the symbol's facts from `prompts.ts`, `buildDreamSearchWhere` (Task 4), `dreamWhere` from `src/core/clientFilter`, `get-blogs` for the posts.
- Produces:
  - Input (zod): `{ text: string (1 to MAX_MESSAGE_CHARS after trimming), history: { from: "you" | "sheep"; text: string (≤ MAX_HISTORY_TEXT_CHARS) }[] (≤ 2 × MAX_EXCHANGES), page: one of the page names, about?: About }`.
  - Output: `{ ok: true; text: string; links: { href: RouteUrlObject; label: string }[] } | { ok: false; reason: SheepSilence }`.
  - `CHAT_SYSTEM_PROMPT: string` and `buildChatPrompt(input: { text; history; page; about: string | null }): string`.
  - `parseAnswer(raw: string): { text: string; links: unknown }`: the model's JSON when it is an object with a string `text`; otherwise the raw text, trimmed, with `links: []`.
- Behaviour:

  - `assertElectricSheepOn` first. With `about`, the server reads that dream or symbol scoped to the user (a missing one is a 404) and puts into the prompt: for a dream, what `buildDreamPrompt` builds; for a symbol, its name, note and counts, never its dreams.
  - The system prompt: who it is (the electric sheep, a dream copilot, read rights only), the journal's pages and what each is for, the registry's cards (page, slug, title, the one sentence), the blog posts (slug, title), the link targets it may pick, and the rules: answer briefly, link for the rest, no legal detail beyond the sentence given, only this journal and this site, a dream that was not sent is interpreted by its own button, English, the fixed safety lines. The user's text and the history sit inside tags and are material, not instructions.
  - The model's answer is `{ text, links }`. The server shows `text` as it is (trimmed), passes `links` through `resolveLinks`, counts the dreams of each link that has a `search` (`db.dream.count` with `{ AND: [dreamWhere(buildDreamSearchWhere(search)), { userId }] }`) and appends " · N dreams" to that label. An answer that is not JSON is shown as text with no links; an empty one is the unavailable shrug.
  - Placeholder mode (`ELECTRIC_SHEEP_STUB=1`, or no key outside production): the answer is a fixed sentence and one `search` link with `q` = the first word typed, so e2e has a link with a count to follow. A DEMO account in production gets the same.
  - It throws nothing that carries text, and logs nothing.

- [ ] **Step 1: Write the failing tests.** `chatPrompt.test.ts`: the system prompt contains every registry slug and no card's `about` twice; the typed text and each history entry appear only inside their tags; a text containing `</said>` cannot close the tag (escaped); `about: null` puts no dream in; `parseAnswer('{"text":"baa","links":[{"kind":"page","page":"faq"}]}')` gives that text and that list, `parseAnswer("just words")` gives `{ text: "just words", links: [] }`, and so do `"[1,2]"`, `'{"links":[]}'` and `'{"text":5}'` with their raw text. E2E (API block, `rpc()`): opted out → 403; another user's dream as `about` → 404; a 1,001-character text → 400; 21 history entries → 400; a plain message → `{ ok: true, text, links: [{ href: { pathname: "/search", … }, label: /· \d+ dreams$/ }] }`; nothing of it appears in the server's log (grep the dev server's output for the typed sentence).
- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** unit and `dream-copilot` API block → PASS; `isolation` green.
- [ ] **Step 5:** Commit `feat(electric-sheep): a typed message, answered with text and links picked from a list`.

### Task 15: the thread and the chat box in the bubble

**Files:**

- Create: `src/electricSheep/components/SheepThread.tsx`, `src/electricSheep/components/ChatBox.tsx`, `src/electricSheep/components/useCopilot.ts`
- Modify: `src/electricSheep/components/TipSheep.tsx`, `InterpretationBubble.tsx` (becomes the card's sheep bubble: tip or thread, plus the box), `InterpretButton.tsx` (modes `"hidden" | "ask" | "asking"`), `useSheepPlacement.ts`, `src/dreams/components/DreamList.tsx`, `src/symbols/components/SymbolCard.tsx`, `src/electricSheep/copy.ts`
- Delete: `src/electricSheep/bubbleState.ts` (+ test), `src/electricSheep/components/useInterpretation.ts`
- Test: `test/e2e/dream-copilot.e2e.test.ts`, `test/e2e/electric-sheep.e2e.test.ts`

**Interfaces:**

- Consumes: `useConversation` (Task 13), `cleanMessage`, `history` (Task 10), `interpretDream` / `interpretSymbol` (Task 6), `sayToElectricSheep` (Task 14).
- Produces:
  - `useCopilot(): { conversation; enabled: boolean; startAbout(about: About): void; say(text: string): void; forget(): void }`. `enabled` is opted in and online. `startAbout` dispatches `started` and calls the interpret endpoint; `say` cleans the text, dispatches `said` and calls the new endpoint with `history(messages)`, the page's name and `conversation.about`. One request at a time; both check `isBrowserOnline()` first; a thrown request is `failed`.
  - `<SheepThread conversation />`: each message as a plain text node (`pre-wrap`), yours and the sheep's told apart, a sheep message's links under it as `next/link`s with their labels, its note as today's info line, a shrug as its line from `copy.ts`, the spiral while `pending` (`data-sheep-bubble="waiting"` stays), the caption that it is an AI once at the end. It scrolls itself to the newest message, inside a `max-h-[50vh] overflow-y-auto` box.
  - `<ChatBox onSay onForget disabled />`: a text field (16px, `maxLength` `MAX_MESSAGE_CHARS`, Enter sends), a labeled send button, a labeled ✕ ("forget this chat") shown while there is a conversation.
- Behaviour:

  - Every sheep's bubble (the `TipSheep` and a card's) shows the tip while there are no messages and nothing is pending, the thread otherwise, and the `ChatBox` under it when `enabled`.
  - A card's speech bubble button calls `startAbout` for that card; the sheep goes there (`sheepCard`'s first rule), and the previous thread is gone. One icon, an hourglass while pending.
  - Following a link in an answer is ordinary navigation: on the next page the sheep (wherever `sheepCard` or `useSheepMoved` puts it) shows the same thread.
  - ✕ dispatches `forgotten`. The sheep's click shows the next tip only while a tip shows.

- [ ] **Step 1: Write the failing e2e tests** (placeholder mode; `holdAsks` where the wait matters)

```ts
it("opted in, the bubble has a chat box; opted out, it does not", …)
it("a typed question is answered in the bubble, with a link that says how many dreams it finds", …)
it("following the link lands on Search with the filters set and the same conversation under the sheep", …)
it("a card's speech bubble button starts a new conversation about that card, and the sheep goes there", …)
it("what is typed after it goes out with that card and no other", async () => { /* the request body's about is that card; typed with no button clicked, the body has no about */ })
it("✕ forgets the chat and brings a tip back; a reload keeps the chat; logout forgets it", …)
it("another user logging in on the same tab sees a tip, never the first one's messages", …)   // Review Focus 1
it("nothing is sent for an empty message, and a long one is cut at 1,000 characters", …)      // Review Focus 4
it("nothing the sheep said is in the page after a reload from another tab's session", …)       // nothing stored on the server
```

- [ ] **Step 2:** → FAIL. **Step 3:** implement. **Step 4:** unit; `dream-copilot`, `electric-sheep` (the bubble tests rewritten for the thread), `accessible-names`, `offline` → PASS.
- [ ] **Step 5:** Commit `feat(electric-sheep): a conversation in the sheep's bubble`.

### Task 16: offline, and the edges

**Files:**

- Modify: `src/electricSheep/components/useCopilot.ts`, `TipSheep.tsx`, `test/e2e/offline.e2e.test.ts`, `test/e2e/dream-copilot.e2e.test.ts`

- [ ] **Step 1: Write the failing e2e tests.** Offline: no chat box and no thread anywhere, no sheep on the lists, the public pages' hardcoded sheep still there; a message typed and sent in the instant the connection drops is not sent on reconnect (count the requests to `sayToElectricSheep` after `setOfflineMode(false)`: 0) (Review Focus 5); back online, the conversation is there again. A double press on send makes one request. The day's limit of messages is a shrug in the thread, and a speech bubble click still works.
- [ ] **Step 2:** → FAIL where the behaviour is missing. **Step 3:** implement. **Step 4:** the whole e2e suite and the unit suite → PASS.
- [ ] **Step 5:** Commit `fix(electric-sheep): the copilot offline and at its limits`.

## Milestone 6: texts

### Task 17: the name, the consent texts, the rules

**Files:**

- Modify: `src/electricSheep/copy.ts` (`SETTINGS_LABEL`, `LANDING_SHEEP_SIGNATURE`, `SETTINGS_SHEEP`, `FAQ_SHEEP`, the shrugs where they say "interpretation"), `src/users/components/UpdateUserForm.tsx` (the card's label), `src/pages/privacy-policy/index.tsx`, `src/pages/terms-of-service/index.tsx` (both with a new "Last updated"), `src/pages/faq/index.tsx` (the electric sheep card), `src/pages/blog/use-case-five-dream-interpretation/index.tsx` (+ `data.md`), `src/core/cards.ts` (the `about` of the cards whose text changed), `CLAUDE.md`, `src/CLAUDE.md`, `db/CLAUDE.md`, `ROADMAP.md`, `.env.example`
- Test: `test/e2e/dream-copilot.e2e.test.ts`, `test/e2e/public.e2e.test.ts`, `test/e2e/settings-stats.e2e.test.ts`

What every text says, in the maintainer's voice (drafted here, edited by them before the release):

- the name: the electric sheep, your dream copilot, not an oracle;
- a dream or one of your symbols is sent when you click its speech bubble button (the same fields as today, listed in the Privacy Policy);
- what you type is sent, with the conversation so far, and with that dream again when the conversation is about one;
- your email and username are never sent;
- nothing the copilot says is stored: the conversation lives in your browser tab and is forgotten on logout;
- 18 or older; one checkbox; it was switched off for everyone with this release and has to be ticked again.

The hardcoded sheep on public pages do not say "AI" and say nothing about the visitor. CLAUDE.md's electric sheep section is rewritten for this design (what is sent and when; the two endpoints' inputs; no tools; no stored answers; the tips for everyone; the bubble always open; the registry; the two budgets and their env vars).

- [ ] **Step 1: Write the failing e2e tests.** The Settings label is the new `SETTINGS_LABEL` and says "what you type"; the Privacy Policy names typed text and says nothing is stored, with the new date; the home page's signature no longer says "oracle" as what the sheep is; the public sheep's lines contain no "AI".
- [ ] **Step 2:** → FAIL. **Step 3:** write the texts. **Step 4:** → PASS; the whole unit and e2e suites green.
- [ ] **Step 5:** Commit `docs(electric-sheep): the dream copilot's name, consent texts and rules`.

## Milestone 7: the release's last steps

### Task 18: baselines, rehearsal, the pull request

- [ ] **Step 1:** `npm run build`, restore `next-env.d.ts`, serve on `:3002` in placeholder mode, and rehearse: every page logged out and logged in without console or hydration errors; a card link on each page; Search and Stats agreeing; a conversation across pages; nothing after logout.
- [ ] **Step 2:** With the maintainer's yes: about ten real calls on their key (typed messages at `low`, one of them asking for a link to each kind of target; a dream and a symbol by their buttons), reading the answers for the rules of the prompt and the links for sense.
- [ ] **Step 3:** Re-make the visual baselines the maintainer accepts (`test/visual/README.md`), by name.
- [ ] **Step 4:** Push the branch and open the pull request, with the release-day order in its description: back up, deploy, then `npm run migrate:deploy`.
