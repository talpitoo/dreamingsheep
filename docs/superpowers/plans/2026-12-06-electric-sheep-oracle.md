# Electric sheep oracle: load-time bubbles, teaser, static sheep — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On load the sheep opens the bottom-most interpretation or a teaser; clicking the sheep only shows/hides; the bubble gets the navbar grey and a new caption; static sheep + bubble on Stats, FAQ and Settings; one sheep size everywhere.

**Architecture:** Pure helpers decide (`onLoad` in `sheepPlacement.ts`, `statsSheepLines` in `statsLines.ts`, a `show` event in `bubbleState.ts`); the lists apply the load decision once per load key; a presentational `SheepBubble` and a static `SheepSays` render the look everywhere.

**Tech Stack:** Next 16 pages router, React 18, MUI 5 + Tailwind 4, react-query 4 via `src/core/rpc-client`, Vitest (unit), Vitest + puppeteer (e2e).

**Spec:** [docs/superpowers/specs/2026-12-06-electric-sheep-oracle-design.md](../specs/2026-12-06-electric-sheep-oracle-design.md)

## Global Constraints

- Frozen dependencies, no new packages, no `sx`; Node 22 (`source ~/.nvm/nvm.sh && nvm use 22`).
- Desktop only (md+) for everything new; below md nothing opens on load and no static sheep.
- The sheep's click never asks; nothing new sends data anywhere.
- FAQ bubble: plain text, no link, no session/user data (public page).
- Offline: dreams/symbols sheep, teaser and bubbles hidden.
- Search results unchanged (no `loadKey`).
- One size: `ElectricSheep` at `w-1/4` of the column, bubbles `md:-ml-[12.5%] md:mr-[12.5%]`.
- Bubble look: `bg-mui-secondary` (#e6e5e5), caret `border-b-mui-secondary`.
- Caption: `interpreted by the electric sheep, a dream oracle AI · take it lightly`.
- E2E sheep spec needs the dev server with `ELECTRIC_SHEEP_STUB=1 ELECTRIC_SHEEP_DAILY_LIMIT=1000`;
  point `E2E_BASE_URL` at it if port 3000 is taken.

## Review Focus

1. A refetch on the same day (edit, ask, delete, new dream) must not re-run the load decision —
   only a new day / pagination page. Pinned by the e2e "teaser does not come back" step.
2. keepPreviousData: a day switch first renders the previous day's rows; the decision must wait for
   the day's own data (`!isPreviousData`). Pinned by deciding only on a fresh key.
3. Phone width: nothing auto-opens (a dialog would pop). Pinned by the phone e2e.
4. Not opted in: teaser with a Settings link, no buttons, the sheep toggles the teaser. Pinned by
   the "switched off" e2e (dreams and symbols).
5. The teaser card's own ask: the teaser stays until the answer replaces it. Pinned by e2e.

---

### Task 1: Load decision and the `show` event

**Files:** Modify `src/electricSheep/sheepPlacement.ts`, `src/electricSheep/bubbleState.ts`;
Test `src/electricSheep/sheepPlacement.test.ts`, `src/electricSheep/bubbleState.test.ts`.

**Produces:** `onLoad(cards: { id: number; hasReading: boolean }[], optedIn: boolean): { sheepAt: number; open: "reading" | "teaser" } | null`; `BubbleEvent` gains `{ type: "show"; hasReading: boolean }`.

- [x] Tests: `onLoad([], true)` → null; readings on 1 and 3 of [1,2,3] → `{ sheepAt: 3, open: "reading" }`; no readings in [1,2,3] → `{ sheepAt: 2, open: "teaser" }`; one card → that card; readings but `optedIn=false` → teaser on the resting card. `show`: closed + reading → OPEN; closed without a reading, open, or asking → unchanged.
- [x] Run, watch fail; implement; run green (`npx vitest run --config vitest.config.mts src/electricSheep`).

### Task 2: Stats lines

**Files:** Create `src/electricSheep/statsLines.ts`, `src/electricSheep/statsLines.test.ts`; copy in `src/electricSheep/copy.ts` (`STATS_COPY`).

**Produces:** `statsSheepLines({ count, range, filtersActive, advancedCharting, trackSleepingTime }): { line: string; tip: "advancedCharting" | "sleepTracking" | null }`, thresholds `FEW_DREAMS = 5`, `SOME_DREAMS = 20`.

- [x] Tests for every branch in the spec (0 with filters / narrow range / all; < 5 with filters / day|week / else; < 20; ≥ 20 stable per count; the three tip cases).
- [x] Fail, implement, green.

### Task 3: Bubble look, caption, teaser mode

**Files:** Create `src/electricSheep/components/SheepBubble.tsx`; modify `InterpretationBubble.tsx`, `copy.ts` (`BUBBLE_CAPTION`, `TEASER_COPY`).

**Produces:** `SheepBubble({ children, footer?, className? })`; `InterpretationBubble` prop `teaser?: ReactNode | null` (desktop only, shown when nothing else is).

- [x] Move the caret card into `SheepBubble` with `bg-mui-secondary` and caret `border-b-mui-secondary`; real interpretation = body + caption/forget footer; teaser = children only.
- [x] `tsc`, lint.

### Task 4: `ElectricSheep` click optional, `SheepSays`, one size

**Files:** Modify `ElectricSheep.tsx` (`onClick?: () => void`, `dataAttr`), create `src/electricSheep/components/SheepSays.tsx`; `DreamList.tsx` drops the `isDreamPage` size/shift variants.

**Produces:** `SheepSays({ children, gapClassName? })`, desktop only, `data-sheep-says`.

### Task 5: Lists and hook apply the load decision; sheep click toggles

**Files:** `useInterpretation.ts` (`openOnLoad`, `onSheepClick`), `DreamList.tsx` (`loadKey`, `teaserAt`, non-opted sheep), `src/pages/dreams/index.tsx` (passes `loadKey` when `!isPreviousData`), `SymbolsList.tsx` (own key), `SymbolCard.tsx`; e2e `test/e2e/electric-sheep.e2e.test.ts`.

- [x] Update e2e first: rest → teaser on the resting card; teaser gone when another card opens and not back after a refetch; ask on the teaser card replaces it; reload opens the bottom-most interpretation; sheep click on a card without anything shown does nothing; switched off → opt-in teaser with a Settings link, no buttons (dreams + symbols); phone → nothing opens.
- [x] Run (fails), implement, run green.

### Task 6: Static sheep on Stats, FAQ, Settings

**Files:** `src/pages/stats/index.tsx` (static view), `src/stats/components/AdvancedStats.tsx`, `src/pages/faq/index.tsx`, `src/users/components/UpdateUserForm.tsx`; e2e (new `describe` in the sheep spec or a small new spec).

- [x] E2E: desktop stats has one `[data-sheep-says]` with a line; FAQ logged out has one, no link inside; Settings has one under the electric sheep card, gone while it is edited; at 375 px none.
- [x] Implement, green.

### Task 7: Docs, full verification, commit, push

- [x] `src/CLAUDE.md` + root `CLAUDE.md` electric sheep sections (load decision, teaser, sheep click never asks, static sheep, offline FAQ call); unit, tsc, lint, prettier, full e2e (offline included), browser check at 1000/1280 + 375.
- [x] Commit by explicit paths on `electric-sheep`, push, update the PR body.

---

## Round 2 (phones hang the sheep, the landing sheep, the search button)

Spec: the "Round 2" section of the design doc. Same constraints, except: phones are in scope now,
and the landing page's sheep must not mention AI.

- [x] **E2E first** (`test/e2e/electric-sheep.e2e.test.ts`, `test/e2e/search.e2e.test.ts`): the phone
      dreams test (the load opens the bottom-most interpretation, one hanging sheep under that card:
      `rotate` 180deg, base on the card's bottom edge, at its left, bubble 16px in each side, caret
      just below; its click hides bubble and sheep; another card's bubble brings it back there; no
      dialog); the switched-off teaser at 375; FAQ / Stats at 375; the landing sheep (logged out,
      under the Join us card, the numbers moved out of the card, the signature, no link, no "AI",
      hanging at 375); the navbar's magnifier button searches. Desktop selectors become
      `[data-electric-sheep="standing"]`. Run: they fail.
- [x] **Layout** (`sheepLayout.ts`: `STANDS_ON`, `HANGS_FROM`, `GAP_ABOVE`, `BUBBLE_UNDER_SHEEP`;
      `ElectricSheep` `pose`; `SheepBubble` caret + `SheepCaption`; `SheepSays` both poses + `footer`).
- [x] **Cards**: `InterpretationBubble` without the dialog (`gap`, `onSheepClick`), the hanging sheep
      over any shown bubble; `useSheepPlacement` decides on phones too; `DreamList` / `SymbolCard`
      pass `gap` and the sheep's click; `DIALOG` and `onClose` removed.
- [x] **Pages**: Stats item visible on phones; the landing sheep (`LANDING_SHEEP_SIGNATURE`); the
      navbar's search button.
- [x] **Texts**: blog post, `CLAUDE.md`, `src/CLAUDE.md`.
- [x] **Verify**: unit, tsc, lint, prettier; electric sheep + search + offline + accessible-names e2e,
      then the full e2e; screenshots at 1280 / 1000 / 600 / 375 / 320; commit, push, PR body.

## Round 3 (a sheep on more pages, the day jumps)

Spec: the "Round 3" section of the design doc, and `2026-12-06-dream-day-jumps-design.md`. Same
constraints; the new public-page sheep say nothing about AI.

- [x] **Tests first.** Unit: `src/dreams/utils/dreamDays.test.ts` (params and day across a DST
      change), `sheepSymbols` in `sheepPlacement.test.ts` (custom count 0 → every card, built-in
      teaser; more, or unknown → custom cards only). E2E, `electric-sheep.e2e.test.ts`: Stats sheep
      after the symbols/recall row; blog (after the Patreon card, plain text, no AI, hanging at
      375); privacy (between Contact and The Fun Stuff); terms (under 10. Contact); symbols for a
      user without custom symbols (`dalecooper`: the built-in teaser on the resting card with a
      Settings link, hanging at 375) and none on a built-in page for `zhuangzi`. New
      `day-jumps.e2e.test.ts`. Run: they fail.
- [x] **Stats**: move `StatsSheep` in both grids.
- [x] **Public sheep**: blog index, privacy, terms; copy in `copy.ts`.
- [x] **Symbols**: `customCount` in `getSymbolsWithUsage`; `sheepSymbols`; `TEASER_COPY.builtIn`
      in `Teaser`.
- [x] **Day jumps**: `dreamDays.ts`, `DreamDayJumps.tsx`, the clip moved in the dreams page.
- [x] **Texts**: `CLAUDE.md`, `src/CLAUDE.md`.
- [x] **Verify**: unit, tsc, lint, prettier; the touched e2e files, offline and accessible names,
      then the full e2e; before/after measurements and screenshots at 1280 / 1000 / 600 / 375 / 320;
      commit, push, PR body.
- [x] **The tabs after the maintainer's look**: square on the calendar side and tucked 3px over its
      edge, greyed by the text only (the white stays), « » for < >. `day-jumps.e2e.test.ts` first
      (corners, the 3px, on top of the calendar's edge, the white box unfaded): it failed; then
      `DreamDayJumps.tsx`. Unit, tsc, lint, prettier; day jumps, offline, accessible names, dreams
      e2e; screenshots at 1280 / 375 / 320.
