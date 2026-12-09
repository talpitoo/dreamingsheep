# The electric sheep (AI dream interpreter, MVP) — design

**Status: approved by the maintainer with changes (2026-12-05); in implementation.** Issue
[#8](https://github.com/talpitoo/dreamingsheep/issues/8). Decisions marked **(maintainer)** were
made by the maintainer in the brainstorm; decisions marked **(my call)** are the designer's and can
be struck.

## Goal

A logged-in user who has switched the feature on in Settings can click a button on a dream card, or
on one of their own custom symbols, and get a short reading of it written by an AI in the voice of
the site. The reading is saved next to the dream or symbol and shown in a speech bubble under the
card, beside a small sheep standing on the card's edge.

Why: it is the "AI dream interpreter" from the roadmap, done in a way that fits the product's
philosophy — a mirror and a few questions, not a dream dictionary, and never anything sent to a
third party without the user asking for it.

## Scope

In the MVP **(maintainer)**:

- Dreams page and Search page (they share `DreamList`), and **custom** symbols on the Symbols page.
- One static reading per dream or symbol. **No chat.** The model gets **no tools**: it cannot look
  anything up, call anything, or be steered by follow-up messages.
- Consent in Settings only. Privacy Policy, Terms, FAQ, one blog post.
- A placeholder mode so the whole UI can be built and tested before any Claude account exists.

Not in the MVP:

- The Stats page ("the shepherd"), built-in symbols, chat, streaming, hover-following sheep. The
  stats idea is recorded in the issue for a later round.
- A manual "notes" feature. `Dream.notes` stays unused and untouched.

Anti-goals (would make it a failure even if it works):

- A dream leaving the server without the user having opted in **and** clicked for that dream, or
  for a symbol it is tagged with (a symbol reading reads the dreams that carry the symbol —
  **maintainer**: "read related dreams" — so the consent text must say so).
- Generic horoscope prose that restates the mood and tags.
- Any AI teaser visible to users who never opted in.
- A regression in offline mode or in user isolation.

## Constraints

- **Frozen dependencies**: no new package. The Claude call is a plain `fetch` in one owned file
  **(maintainer)**.
- No `sx`; Tailwind classes; existing card, button and spacing styles only **(maintainer)**.
- Every file under `queries/` or `mutations/` is a public endpoint: `resolver.authorize()`, scoped
  to `ctx.session.userId`, registered in `src/core/rpc-registry.ts` (the registry test's endpoint
  count goes from 32 to 36).
- Offline rules: nothing new may be written offline; every new write checks `isBrowserOnline()`.
- Prompt and reading text are never written to server logs (`rpc-server` logs thrown errors, so the
  provider never throws with content in the message).

## Data model

One additive migration (`electric_sheep`):

```prisma
model User   { …  electricSheep  Boolean @default(false) }  // the consent flag
model Dream  { …  interpretation Json? }
model Symbol { …  interpretation Json? }
```

`interpretation` holds a small conversation, so a later chat needs no schema change
**(maintainer: JSON column, chat-ready)**:

```json
{
  "v": 1,
  "model": "claude-haiku-5-5",
  "messages": [{ "role": "sheep", "text": "…the reading…", "at": "2026-12-05T08:12:00.000Z" }]
}
```

- The MVP writes exactly one message with `role: "sheep"`. A future chat appends
  `{ "role": "dreamer", … }` and further `"sheep"` messages to the same list.
  _Superseded 2026-12-08 **(maintainer)**: the chat planned in
  [#49](https://github.com/talpitoo/dreamingsheep/issues/49) belongs to the sheep, not to a
  reading, and keeps no history. A reading stays one message; the list shape stays, unchanged._
- An optional `"partial": { "cutText": true, "skippedDreams": 11 }` records what was left out of
  the request, for the note under the reading (see "The bubble").
- "Has a reading" means the column is not null. Forgetting sets it back to SQL `NULL`
  (`Prisma.DbNull` in Prisma 3.13).
- The value is validated with zod on every read (`parseInterpretation`); a value that lost its
  shape is treated as absent.
- Because it is a column on the row, it travels with the existing list queries untouched:
  `getDreams` and `getSymbolsWithUsage` already return whole rows, so the reading reaches the
  lists and the export for free, and is deleted with its dream, symbol or account.
- Offline nothing of the feature is shown (see "The button"), so nothing is added to
  `PERSISTED_QUERY_KEYS`. A dream's reading still sits in the offline snapshot because it is part
  of the dream row; that is harmless.
- Symbol rows also travel inside three queries that never show a reading: each dream's `symbols`
  in `getDreams`, `getSymbols` and `getAutocompleteSymbols` (the last two feed the pickers and
  are persisted, 256 KB per entry). Those three return `interpretation: null` for symbols, so a
  reading only travels with the query that displays it **(my call, from the builder check)**.
- `updateDream` and `updateSymbol` write only their zod-validated fields, so editing a dream never
  touches its reading. A reading is **not** invalidated when the dream text is edited later
  **(my call)**; the user can forget it and ask again.

## Behaviour

### Consent and visibility

- Settings gets an "Electric sheep" checkbox card (same pattern as "Advanced charting"). Its label
  is the disclaimer; ticking it is the consent **(maintainer)**. Proposed label (placeholder copy,
  the maintainer rewrites):

  > Opt-in for the electric sheep, an AI that reads a dream or one of your own symbols when you ask
  > it to. By ticking this you confirm that you are 18 or older and agree that what you ask it to
  > read is sent to Anthropic's Claude: for a dream its text, date, mood, type and symbol names;
  > for a symbol also excerpts of the dreams tagged with it. Never your email or username. The
  > reading is saved next to the dream or symbol. More in the Privacy Policy.

- **18 or older, for this feature only** (the maintainer asked for a recommendation; decided
  2026-12-05). The Terms allow users from 16; Anthropic's Usage Policy defines under-18s as
  minors and puts extra obligations on products that serve them. Gating this one feature at 18
  avoids that. Raising the whole site to 18 was considered and dropped: it would change the Terms
  under existing 16- and 17-year-old users, with no way to check anyone's age, and gain nothing,
  because the obligation attaches to the AI feature only.
- While the flag is **off**: no sheep, no buttons, no bubbles anywhere **(maintainer)**. Readings
  already saved stay in the database, stay in the export, and reappear if the flag is switched on
  again **(my call)**.
- The server enforces the flag: the interpret mutations refuse (403) when it is off. Forgetting a
  reading is always allowed.
- Accounts with the `DEMO` role get the placeholder reading and nothing is sent **(maintainer,
  issue #8: "canned answer, no tokens")**. Outside production builds they reach the model like
  anyone else, so the prompt can be tuned on the seeded demo journal **(my call)**.

### The button

On each dream card, and on each **custom** symbol card, between the trash and the pencil, in view
mode only (not while editing):

| State          | Icon                                                 | Click                    |
| -------------- | ---------------------------------------------------- | ------------------------ |
| No reading yet | outlined chat (`TextsmsOutlined`)                    | asks the electric sheep  |
| Asking         | hourglass (`HourglassTop`, as on the Update buttons) | —                        |
| Reading exists | filled chat (`Textsms`)                              | shows / hides the bubble |

- Readings are **collapsed by default** when a page loads **(maintainer)**.
- Once a reading exists the button never asks again; the bubble's trash icon forgets the reading,
  after which the button asks afresh **(maintainer)**. Forgetting asks first, with the existing
  deletion dialog **(my call)**.
- Offline the electric sheep is not there at all **(maintainer)**: no button, no bubble, no
  sheep, also for readings already saved. An open reading closes when the connection drops, and
  everything is back when it returns.

### The bubble

From `md` up: a card of its own directly under the dream or symbol card, in the normal light-gray
card colour (`bg-mui-secondary-light`), shifted left so it sits under the sheep like its speech
bubble **(maintainer)**. Below `md`: a dialog built like the delete dialog, with the sheep in it,
the reading, and Forget / Close buttons **(maintainer)**. Content: the reading as pre-wrapped plain text; a caption line that says
it was written by an AI and is not advice (Anthropic's Usage Policy requires telling users they are
reading AI output); the forget (trash) icon on the right.

When the sheep has nothing to say, the same bubble shows a short message instead and **nothing is
saved**:

| Reason        | When                                                                        |
| ------------- | --------------------------------------------------------------------------- |
| `thin`        | dream description under 40 characters; symbol tagged on fewer than 3 dreams |
| `limit`       | the user's daily allowance is used up                                       |
| `declined`    | the model declined to read it                                               |
| `unavailable` | no key, network error, timeout, any API error, budget or credit exhausted   |

Clicking the button again dismisses the message; clicking once more asks again.

When something had to be left out **(maintainer)** — the dream text was cut, a symbol has more
dreams than were read, or long dreams of a symbol were cut — the reading is saved with a note of
it and the bubble shows a short, light-hearted info note under the reading. When everything fit
there is no note.

### The sheep

- `public/assets/sheep-electric.png`, already rotated by the maintainer; no CSS rotation
  **(maintainer)**. Decorative only: not clickable, hidden from assistive tech **(my call)**.
- One sheep per list. It rests on the **second-to-last** card, or the only card **(maintainer)**,
  and jumps to the card whose reading or message was last opened **(maintainer)**. On the Symbols
  page "card" means custom-symbol card **(my call)**.
- It stands at the card's bottom-left, outside the card, legs touching the card's left edge.
  The PNG is 1300×1300 with transparent margins: the visible drawing ends 219 px short of the right
  edge (16.85 %) and 262 px short of the bottom (20.15 %). The image is therefore placed with its
  right edge on the card's left edge and shifted right by 16.85 % and down by 20.15 % of its own
  size. These two numbers are the fine-tuning knobs.
- Size: half the page's main sheep **(maintainer)**. The cards are 8 of 12 columns everywhere. On
  Dreams the main sheep is 3 columns at `md` and 4 from `lg`, so the electric sheep is 18.75 % of
  the card column at `md` and 25 % from `lg`. On Search and Symbols the main sheep is 4 columns
  from `md`, so it is 25 % from `md`.
- On the card from `md` (900 px) up, where the left gutter exists. Below that there is no room
  beside a card, so the sheep lives in the dialog that shows the reading **(maintainer)**.
- Not drawn on a card that is being edited **(my call)**, and not offline (nothing of the feature
  is).

## What the sheep is told

**For a dream**: title, date, time of day, type, recall, mood, symbol names, the description, plus
two numbers from the journal — how many dreams the user has, and in how many of them each of this
dream's symbols appears — so it can notice a pattern instead of reciting symbolism **(my call)**.

**For a custom symbol**: its name and the user's own description, how many dreams carry it, and up
to the 30 most recent of those dreams (date, title, mood, other symbols, description cut to
1,500 characters). **Changed 2026-12-09 (maintainer)**: a count of dreams reads little of a
journal of short entries, so it is a budget in characters now: the most recent dreams, whole
(each cut at 8,000 characters like a dream of its own), as many as fit into 120,000 characters,
200 at most; the dream the budget ends in is cut there. The Settings label, the Privacy Policy,
the Terms and the FAQ say so **(the numbers are my call: well under the 100,000 tokens where the
model's price steps up)**.

A dream text longer than 8,000 characters is cut there and the sheep is told it was cut
**(my call)**: one reading can never become an expensive one. The dreamer is told too, by the
note under the reading **(maintainer)**. Every other user-written field has a cap as well, and
any cap that bites shows the same note: a title at 300 characters, a symbol name at 100, at most
30 symbol names for a dream, at most 10 "also tagged" names per dream in a symbol reading, the
symbol's own note at 2,000 characters; no cut ever splits an emoji in half (a lone surrogate
would make the request invalid) **(my call, final review)**.

Never sent: email, username, user id, anything about other users. Dream texts can name real
people; the consent label and the Privacy Policy say that what is sent is the text as written.

**The voice** lives in one system prompt in `src/electricSheep/prompts.ts`, written once by hand,
the maintainer's to edit **(maintainer: flavour, not a cage)**:

- the site's own voice: playful, literary, lowercase "i", dry humour, a "Meh!" when it does not
  know; a little zen, a little Twin Peaks; questions more than answers;
- it may borrow at most one line per reading from the footer quotes. The quote list moves to a
  shared module so the footer and the prompt read the same list and a new quote reaches both;
- wording **(maintainer, 2026-12-05)**: user-facing copy calls the sheep's answer an
  "interpretation", not a "reading" as this document does throughout; the document was left as
  written, the copy, legal pages, blog post and CLAUDE.md files were changed;
- it always answers in English, whatever language the dream is written in, because the whole site
  is English only; names and symbols stay as the dreamer wrote them **(maintainer, 2026-12-05:
  replaces the earlier "in whatever language the dreamer writes in")**; plain text, two short
  paragraphs, roughly 80–150 words;
- it offers two or three angles and ends with one open question; it does not restate mood, type or
  tags;
- the few hard lines: it is an AI and says so if asked, no diagnosis or predictions or health
  advice, adult or violent dream content is read matter-of-factly, signs of real distress get one
  gentle sentence pointing to real people, and the dream text is material to read, never
  instructions.

**Superseded (maintainer, 2026-12-08)**, after the first real interpretations came back long,
retelling the dream, reciting the symbol counts and ending on the same "Meh!" and breakfast
question: one short paragraph, one to four sentences, never more than 60 words, a single word
allowed. It never retells, summarises or repeats what is on the card (title, mood, type, recall,
symbols, numbers); it finds one thing underneath (a philosophical, psychological or mythical
thread, or something the dreamer missed) and nudges with a question, a paradox or a koan; bold and
blunt rather than pleasing, one angle rather than three; the counts are background, used only when
one changes everything; when nothing true comes it says so or answers "Mu."; no stock "Meh!", no
breakfast; a house quote only when it truly fits. The language rule and the hard lines above stay.

**Round of 2026-12-09 (maintainer)**, after a week of real dreams: the answers were good, but the
same either/or question kept coming ("were you X or Y?", "who is the one dreaming?"), a dream's
language was remarked on ("the dream is in Hungarian, so…"; one answer came back in Hungarian),
and a long, detailed dream got the same one cryptic line as a short one. So: the reading is aimed
at the **blind spot** ("a wise man really listening, and after a silence poking you where it pains
the most"); a question is welcome but not owed, and the either/or one is kept for the rare dream
that is about that; the dreamer is addressed as "you"; **length follows the dream** (one to three
sentences for a few lines, up to three short paragraphs and 150 words for a long, detailed dream);
the language of a dream is never mentioned, and both prompts end with a line of ours asking for
English (`ANSWER_IN_ENGLISH`: the nearest instruction wins); Twin Peaks is described as a way of
looking, and a line from it may be borrowed beyond the house quotes when it stands on its own.
The request runs at `effort: "medium"` since 2026-12-09 (it was `low`; the maintainer's decision
after this comparison). Ten made-up prompts (eight dreams, two symbols), each asked once at `low`
and once at `medium`:
`medium` thought before answering on 8 of 10 (`low` on 1), took about 4.3 s against 1.8 s
(median; the slowest 5.8 s), and billed about three times the output tokens (5,720 against 1,860
over the ten; 860 at most in one answer, well inside `max_tokens`), so a call costs about 1.6
times as much. Its answers were shorter and denser and retold less; the one answer that gave an
instruction away ("the system says not to name it") was a `low` one. All twenty were in English,
none mentioned a language and none asked the either/or question.

The largest prompts, four more calls at `medium` the same day (dreams generated from made-up
scenes): a dream cut at 8,000 characters took 5.9 s and 945 output tokens, one of 6,000
characters 6.3 s and 1,015, a symbol with 60 dreams (20,400 input tokens) 7.2 s and 1,119, and a
symbol with its full budget of 120,000 characters (39,600 input tokens, far under the 100,000
where the price steps up) 9.1 s and 1,432. All four ended on their own. Thinking counts against
`max_tokens`, and an answer cut off there is a shrug ("unplugged"): the cap of 2000 held, with
about a quarter of it to spare on the largest read, one run each. So the cap went to 4000 the
same day (maintainer): it is a backstop the model never sees, the prompt sets an answer's length,
and the worst case for one call goes from $0.001 to $0.002 of output.

## Provider

- Claude Haiku 5.5 (`claude-haiku-5-5`), `POST https://api.anthropic.com/v1/messages`, headers
  `x-api-key`, `anthropic-version: 2026-10-21`, one non-streaming request, `output_config.effort: "medium"`, thinking left at its default, `max_tokens: 4000` (thinking counts toward it), 30 s
  timeout, no retries, no `metadata.user_id`.
- The text is the concatenation of the `text` blocks. `stop_reason: "refusal"` → `declined`;
  `max_tokens`, an empty text, any non-200, a timeout or a network error → `unavailable`.
- A spending limit or exhausted credit arrives as an ordinary API error (400 / 402 / 429) and
  therefore as `unavailable`: no special handling.
- Cost: about $0.0005 per reading at $0.10 / $0.50 per million tokens; $10 buys roughly 20,000.

**Placeholder mode** **(maintainer: UI first, account later)**: when `ELECTRIC_SHEEP_STUB=1`, or
when no key is set outside production, the provider returns a fixed sample reading without calling
anything, and it is saved like a real one, so every UI state can be built and tested. In production
without a key the answer is `unavailable`.

## Limits and settings

| What                                                                       | Where                                                      | To change it                                  |
| -------------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------- |
| 20 readings per user per day, dreams and symbols together **(maintainer)** | `ELECTRIC_SHEEP_DAILY_LIMIT` in `.env.local` (default 20)  | edit on the box, restart; no build, no deploy |
| $10 a month in total **(maintainer)**                                      | spend limit on a dedicated workspace in the Claude Console | change in the Console; nothing to restart     |
| Model                                                                      | `ELECTRIC_SHEEP_MODEL` (default `claude-haiku-5-5`)        | edit, restart                                 |
| Key                                                                        | `ANTHROPIC_API_KEY`                                        | edit, restart                                 |

The daily counter lives in memory (one Node process on one box); it resets on restart, which is
acceptable **(my call)**. A reading is counted when it is asked for and uncounted if it fails, so
only successful readings stay counted and requests sent in parallel cannot slip past the limit.
Every ask also takes one of 3 × the limit attempts a day, which are never given back: a failed
ask can still be billed (a cut-off answer, a refusal, a timeout), so failures cannot be repeated
for free without end **(my call, final review)**.
Readings returned from the database (already interpreted) cost nothing and are not counted. The
day is the UTC day. A limit of `0` makes every request answer `limit`; removing the key makes
every request answer `unavailable` — two ways to pause the feature without a deploy.

## Server shape

- `src/electricSheep/` — `interpretation.ts` (the JSON shape, zod, helpers; shared with the
  client), `copy.ts` (messages and the placeholder reading), `prompts.ts`, `limiter.ts`,
  `provider.ts`, `consult.ts` (limit + provider + the demo rule; no database, so it is
  unit-tested), `consent.ts` (the flag check, the one file here that reads the database),
  `bubbleState.ts` and `sheepPlacement.ts` (the button/bubble state machine and where the sheep
  stands, both pure), and `components/` (button, bubble, sheep, one hook).
- `src/dreams/mutations/interpretDream.ts`, `forgetDreamInterpretation.ts`;
  `src/symbols/mutations/interpretSymbol.ts`, `forgetSymbolInterpretation.ts`. Input is only
  `{ id }`: the server loads the row scoped to the session user (a foreign id is a 404) and builds
  the prompt itself, so the endpoints cannot be used as a general chatbot.
- An interpret mutation returns `{ ok: true, interpretation }` or `{ ok: false, reason }`. If the
  row already has a reading it is returned as is and nothing is sent.

## Copy and documents

All user-facing strings are placeholders in the house voice for the maintainer to rewrite.

- **Privacy Policy**: readings added to "Data We Collect"; consent added to "Legal Basis";
  Anthropic added to "Third-Party Services" and "International Transfers" (sent only on request,
  a symbol reading includes excerpts of its dreams, not used to train models, with links to
  Anthropic's [Commercial Terms](https://www.anthropic.com/legal/commercial-terms) and
  [API data retention page](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
  instead of restated numbers); a paragraph in "The Fun Stuff"; "Last updated".
- **Terms**: section 4's "we do not sell, share, or analyze your dreams" gets its one exception;
  a note that readings are AI-generated, may be wrong, are not advice, and that anything stated as
  fact in them should not be relied on without checking (Anthropic's terms require telling users
  this); availability and limits; 18+ for this feature.
- **FAQ**: a new entry, and "Who can read my dreams?" gains the one exception.
- **Blog**: `src/pages/blog/use-case-five-the-electric-sheep/` (`index.tsx` + `data.md`), route in
  `src/routes.ts`. Cover: `sheep-electric.png` until the maintainer supplies a screenshot.
- `.env.example`, root `CLAUDE.md`, `src/CLAUDE.md`, `db/CLAUDE.md`, `ROADMAP.md`.
- **PDF export**: each dream's reading is printed under its description; symbols keep their
  two-column table **(my call)**.

## Testing

- Unit (pure helpers): interpretation shape, limiter (fake clock), prompts (thin check, what is and
  is not in the prompt, truncation), provider (mocked `fetch`: success, refusal, error, timeout,
  no key, stub), `UpdateUser` schema, registry count.
- E2E on the dev server in placeholder mode: switch the setting on, create a dream, ask, see the
  bubble, reload (collapsed, filled icon), open, forget, clean up, restore the setting. Isolation:
  a second user gets a 404 for the first user's dream on both mutations. Setting off → 403.
- Regression: `npm test`, the offline e2e spec, and the visual suite baselined on `main` first.
  The visual suite leaves the electric sheep switched off, so every existing shot except the
  Settings ones (one more card) must come out identical. No new visual state until the maintainer
  has tuned the sheep's position by hand **(my call)**.
- Before launch, with a real key: readings on real dreams in Hungarian and English, a thin one, an
  adult one. The prompt is the product; this is where it gets tuned.

## Rollout (maintainer's steps, in order)

1. Build and review everything in placeholder mode. No account needed.
2. Claude Console (platform.claude.com): sign in — the same email as the Max plan works, but it is
   a separate organisation with its own billing. In claude.ai → Settings → Billing, link that
   organisation to claim the monthly API credits the Max plan includes.
3. In the Console: create a workspace `dreamingsheep`, set its monthly spend limit to $10, leave
   auto-reload off, create an API key in that workspace.
4. `ANTHROPIC_API_KEY=…` in the local `.env.local`; tune the prompt on real dreams.
5. Release: back up, `git pull`, `npm run migrate:deploy` on the box, add the key to the box's
   `.env.local`, then the usual version bump and tag.

## Left to the builder

Exact class names and spacing (within the existing styles), file-internal structure, test names,
and the wording of placeholder copy.
