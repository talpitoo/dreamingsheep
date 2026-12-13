# The electric sheep, your dream copilot

Design for issue #49, as **one release**. Written 2026-12-10 from the brainstorm recorded in
the issue.

Marks: **decided** is the maintainer's word; **my call** is a choice made here that they have
not confirmed, each with its reason, so it can be struck. Approved by the maintainer on
2026-12-10 ("yes, pls proceed with the implementation plan"), with the three points that were
open answered as written below.

## Intent

The electric sheep stops being an interpreter with a button and becomes the journal's assistant,
in the spirit of the MS Office paperclip: on every page, with a tip, and for those who opt in
with a chat box in its bubble. It answers with links into the journal's own pages, so the
journal teaches its own navigation. It has read rights only: it suggests and links, and the
user does every click that changes something.

Its name: **the electric sheep, your dream copilot, not an oracle** ("copilot" lowercase, one
more way of referring to the sheep, not a product name; the picture is flying the astral plane
with a copilot who helps you navigate your subconscious). The jokes about telling the future or
a fortune stay: sheep humour, and the drawing is an oracle with its cards.

## Goals

1. A link can lead to any card of any page; the linked card is shown expanded.
2. Search and Stats show the same dreams for the same filters, the time range included.
3. A sheep with a "did you know…" tip on every page a logged-in user sees.
4. A conversation in the sheep's bubble, for those who opted in.
5. Nothing the AI says is stored on the server.

## Not in this release

- The AI reading search results (it gets a count, see Part 4).
- A copy button on an answer (undecided, maybe later); folding the bubble; a setting that hides
  the sheep.
- A chat history, sharing, a general-purpose chatbot, any write by the sheep, a new dependency.

## What must not happen

- The sheep changing anything. A link never edits, ticks or saves.
- A tip sending anything anywhere. Tips are hardcoded text, shown to everyone logged in.
- A dream or symbol reaching the AI without its own button having been clicked (Part 4).
- Typed text, dream text, a prompt or an answer in a log or an error message.
- An address or a link label written by the AI reaching the page.
- Something a link used to show becoming unreachable (a symbol's dreams, Part 1).
- The public pages' hardcoded sheep saying something about the visitor, or the word "AI".
- A hydration mismatch on the server-rendered public pages: anything picked at random or by the
  logged-in user waits for mount.

## Constraints

- Frozen dependencies; no `sx`; plain `fetch` to the API, no SDK.
- Offline: all of this is away, as the feature is today. Nothing new is cached by the worker.
- The dreams page, queries, `Header`/`Layout` and device storage are touched: the offline e2e
  suite is mandatory.
- **Visual baselines are left alone until the end** (decided): the maintainer tests on
  localhost while it is built, functional tests run throughout, and the baselines are re-made
  once, as the last step.

## Part 1: card links and the expanded state

**Today.** `/dreams?date=…&id=<id>` and `/symbols?id=<id>` scroll to a card and open it in edit
mode; the symbols page works out which page of its list the symbol is on. These links come from
a search result's title and a symbol card's dream links (to the dreams page), and from a dream's
symbol chips and the jump box (to the symbols page). In edit mode a card is wider (`-mx-4`,
animated) and white. A symbol's dreams (the "occurrences" line and the linked titles) are shown
only in edit mode. No other page has card links.

**Decided.**

- The same mechanism on every page, with query parameters.
- **The linked card is shown in the expanded state**: as wide as a card in edit mode, without
  being in edit mode, still grey. White is for edit mode only. The pencil then only swaps the
  read-only content for the form: the card is already wide.
- Only the expanded symbol card lists its dreams; resting symbol cards stay as they are.
- On Settings a link opens the card in edit mode right away.
- Only one card is expanded at a time.
- The sheep stands on the linked card. On the FAQ, the blog index, the Privacy Policy, the Terms
  of Service and Settings that takes it from its usual spot; arriving without a link puts it
  back.
- Blog: a link leads to the post's card on the blog index, never to the article.

**The design.**

- One parameter name on every page: `id`. A number on dreams and symbols; a slug elsewhere: on
  Settings the form ids it has (`user`, `change-password`, `symbols`, `bedtime`,
  `advanced-charting`, `electric-sheep`) plus one for "Your data" (no form: expanded only); a
  hand-written slug per card on the FAQ, the Privacy Policy and the Terms of Service; the post's
  slug on the blog index, which finds the page that card is on. **My call:** one name, so every
  page is linked alike.
- **A card registry**: one file listing every linkable card of the static pages (page, slug,
  title, and one sentence on what the card answers, Part 4). The pages take their slugs from it,
  and a test fails when a page's cards and the registry differ or a slug repeats. Slugs are
  addresses: they do not change with a title.
- The expanded state is `-mx-4` with the existing margin transition, lasts as long as `id` is
  in the address, and so is exclusive by construction. A dream cut to three lines (on Search) is
  shown whole; a symbol shows its whole note and its dreams.
- **"more…" (decided).** A card that has more to show than fits (a search result cut to three
  lines; a symbol with a note or dreams) gets a small "more…", which expands it exactly as a
  link does, by putting its `id` into the address; "less" takes it out. Clicking "more…" on
  another card of the page folds the one that was open: one at a time per page. (Should cross
  linking ever need several open at once, the maintainer is fine with that; nothing here does.)
  On the dreams page nothing is cut, so there is no "more…". **My call:** "more…" replaces the
  address without adding a step to the browser's history, and does not jump to the top of the
  page. (The card itself comes into view from its own top, as a linked one does.)
- **Where the sheep stands, in order:** on the card the conversation is about, while that card
  is on the page; else on the card named by `id`; else at rest. So "more…" on another card moves
  a sheep that is only giving tips, and leaves one that is talking about a dream with that
  dream. **My call.**
- Settings: Update reloads the whole page on purpose; it reloads to the address without `id`,
  or the saved card would open again. **My call.**
- Logged-out visitors on the public pages: an address with `id` scrolls to that card and widens
  it; their sheep is exactly today's, in its place, with its line. **My call:** a link is a
  link, and nothing else changes for them.
- An `id` that matches no card is ignored.

## Part 2: the range on Search

**Today.** Stats has day / week / month / custom / all (default month, remembered in
`sessionStorage`). Search always searches the whole journal. With advanced charting on, "View as
list" and "View stats" carry the other filters, so the same filters can show 10 dreams on one
page and 50 on the other.

**Decided.** The same toggle inside Search's filter panel, for everyone. Default "all": a search
from the top bar stays a search of everything. Coming from Stats it arrives as set there, and
"View stats" carries it back.

**The design.**

- In the URL, like every Search filter: `range=day|week|month|custom`, plus `from` and `to`. On
  Search a missing `range` means all.
- The two buttons always write the range, `range=all` included: Stats reads a missing one as
  "use what i remember".
- Dates from the helpers Stats uses (`resolveRangeBounds`); parsing and `where` in
  `buildDreamSearchWhere.ts`.

## Part 3: a sheep with a tip on every page

**Decided.**

- For everyone logged in, opted in or not: a product tour, nothing of the AI in it.
- Always open, not foldable. A click on the sheep shows the next tip.
- Tips are about the whole journal, not the page, and may link to another page.
- Where it stands: the last-but-one card of a list (the only card, when there is one); the
  linked card; the card whose speech bubble button was clicked. On the empty pages: under "No
  dreams on this day yet.", under the symbols page's search box, under "No dreams matching your
  query.". On a blog article above "More from the blog". Not on the signup, password and error
  pages.
- Lines written for one spot ("the official privacy policy ends here", the blog's Patreon line,
  the FAQ's, Settings', the welcome on an empty journal, Stats' line about the charts in view)
  show first while the sheep is in that spot; moved by a link it starts with a tip.
- Logged-out visitors: today's hardcoded sheep, unchanged. Offline: none of this.
- Without the opt-in the invitation to switch the copilot on is one tip among the others.

**The design.**

- **One pool** in one file: Stats' did-you-know lines and its two invitations (as tips that
  show while the setting is off), the line about built-in symbols, the invitation, and new
  ones. A tip is a sentence, or a sentence around one link (a page, or a card by its `id`); a
  tip about a blog post links to its card on the blog index. Never the same tip twice in a row;
  the pick happens after mount.
- The symbols page's sheep may stand on a built-in symbol's card. **My call:** it kept to own
  symbols because only those are interpreted; "every page" includes a page of built-ins.
- The blog index, logged in: under the Patreon post on the page that holds it, on the
  last-but-one card on the others.
- Blog articles: added once, in what the fourteen articles share at their end (the "More from
  the blog" piece is also on the home page, which keeps its own sheep).

**The home screen gets several tips, so it comes up more often** (decided): it is the journal's
answer to the app stores, where everyone wants your data. Each variant says one true thing and
links to the post's card on the blog index. They must stay true to the Privacy Policy: the
claim is "no app store, nothing installed, no permissions", never "we collect nothing".

**A first pool, for the maintainer to edit** (existing lines stay as they are): today's Stats
tips and invitations, and

- did you know dreamingsheep can sit on your home screen like an app? no app store, nothing to
  install, and no permissions to grant.
- did you know that on your home screen i still work without a connection? a dream written
  offline is sent when you are back.
- did you know an app wants your contacts, your location and your photos, and a home screen
  shortcut wants none of them?
- did you know search has filters? mood, type, recall, time of day and your symbols, in any mix.
- did you know a search can become charts? View stats, on the search page, keeps your filters.
- did you know you can make a symbol while writing a dream? type a new name into the symbols box.
- did you know the built-in symbols can be switched off one by one? Settings has the whole list.
- did you know Settings can track your bedtime and wake-up time, and chart them?
- did you know you can take everything with you, or delete it all? both are in Settings.
- did you know the dreams calendar tints the days that have a dream?

## Part 4: the conversation

**Decided.**

- The chat box is added to the tip bubble once you opt in. Messages scroll above the box, in a
  bubble of limited height; the box is always visible. Not a page of its own, not a bottom bar.
- A conversation starts by typing, or by a card's speech bubble button, which sends that dream
  or symbol at once: the interpretation is the first answer (slow and careful, as today).
- The conversation goes with the sheep from page to page. A new question may start a new topic;
  a speech bubble click starts a fresh conversation; a small ✕ forgets the chat and brings the
  tip back.
- Memory: the open browser tab only. The last ten exchanges go along with each message; nothing
  on the server, nothing in the database; logout forgets it.
- Answers are text plus links. The sheep never navigates and never changes anything.
- Looking things up is a count, nothing more: a Search link says how many dreams it finds.
- One Settings card, one checkbox. English answers.

**The design.**

- **Two kinds of request.**
  - The speech bubble button: `interpretDream` / `interpretSymbol`, input `{ id }` as today, the
    prompt of today, effort `medium`, one of the 20 a day. It no longer saves.
  - A typed message: one new endpoint. Input: the text (capped), the last ten exchanges
    (capped), the page's name, and, when the conversation was started by a card's button, that
    card's `{ kind, id }`. Effort `low` (about 2 s), one of 50 a day. **My call** on both
    numbers and on two budgets: the two cost and wait differently.
- **What a typed message sends** besides the text and the conversation: for a conversation
  about a dream, that dream again, as the interpretation sends it (the server reads the row;
  the client only names it). For one about a symbol, its name, note and counts, not its dreams
  again. **My call:** up to 120,000 characters per message would cost and wait like an
  interpretation each time, and the interpretation is already in the conversation.
- **A dream or symbol is sent only by its own button (decided).** A conversation started by
  typing carries no card, even while the sheep rests on one; asked about "this dream", it points
  at the card's button. It keeps today's promise that one click sends one dream, and the consent
  text can say exactly when a dream leaves.
- **Answers are picked, not written, where they link.** The model returns text and up to three
  link targets from a fixed list (structured output, checked again on the server; `max_tokens`
  4000, no tools, no retry, 30 s):
  - a page, or a card of the registry (FAQ, Settings, Privacy, Terms, blog index);
  - Search or Stats with filters: text, favorite, time, mood, recall, type, symbols by name,
    range;
  - a symbol by name; a day by date.
    The server resolves symbol names against the user's own symbols (no list of them is sent to
    the AI), drops what is not valid, counts the dreams of a Search link with the existing
    `where` builder, and returns each link with a label written by our code ("Search: flying,
    last month · 17 dreams"). Links show under the answer. **My call** on labels and placement:
    no address and no link text comes from the model.
- **What it knows about the site (decided):** the card registry's one sentence per card,
  written by hand and reviewed by the maintainer. It answers briefly and links to the card for
  the rest; it is told not to state legal detail beyond that.
- **Storage.** `sessionStorage`, per user, cleared by `forgetDeviceData` (logout, account
  deletion), on a user change, by ✕ and by a speech bubble click. Two tabs are two chats.
- **The bubble.** The tip while there is no conversation; then the messages, the spiral while
  an answer is on its way, the caption that it is an AI and can be wrong, and the input row:
  the field (16px), a labeled send button, the labeled ✕. Shrugs (too short, the day's limit,
  unavailable, declined) are answers in the thread.
- **The button** has one icon and an hourglass; "show / hide" and the trash can go.
- The opt-in is checked on the server for every request. Narrow topic: the journal and this
  site.

## Part 5: nothing stored

**Decided.** Saved interpretations are deleted, and the PDF export no longer prints any.

- Removed: the two forget endpoints, saving in the interpret endpoints, the stored document,
  stripping interpretations from lists, "the bottom-most saved interpretation opens on load",
  the forget dialog, the export's interpretation lines.
- **One migration**: switch the opt-in off for everyone (each person ticks the new wording
  again; **decided**, "probably"), and drop `Dream.interpretation` and `Symbol.interpretation`.
- **The order is the reverse of v6.1.0's**: the old code reads those columns, the new code does
  not. Back up, deploy, then run the migration. `db/CLAUDE.md` says so.

## Part 6: texts

Changed together, in this release (CLAUDE.md's sync rule): the Settings label, the Privacy
Policy (with its date), the Terms of Service (with its date), the FAQ card, the blog post "use
case five", the home page's signature ("a dream oracle" today). They say: the name; that a
dream or symbol is sent when you click its button; that what you type afterwards is sent with
the conversation so far; that nothing the copilot says is stored; 18+. Drafted here, edited by
the maintainer. The hardcoded sheep on public pages still do not say "AI".

CLAUDE.md's electric sheep rules are rewritten for all of the above.

## Testing

- Unit: the range and its `where`; the registry against the pages; the tips pool; which card is
  linked; link targets validated, resolved and labelled; caps; the two budgets; the conversation's
  state and storage.
- E2E, placeholder mode: a link to a card on each page; "more…"; Search and Stats agreeing both
  ways, "all" included; a sheep on every page, the empty ones and a page of built-ins included;
  its click changes the tip and never folds; a conversation started by a button and by typing,
  carried to another page by a link, forgotten by ✕, by a new button click and by logout;
  nothing saved after a reload; none of it offline or without the opt-in (tips aside).
- The offline suite. A production build and a dress rehearsal. A handful of real calls on the
  maintainer's key, with their yes, before the release. Visual baselines last.

## Milestones (one branch, one PR)

1. Card links, the expanded state, the registry.
2. The range on Search.
3. Nothing stored (code and migration).
4. A sheep with a tip on every page.
5. The conversation.
6. Texts and the name; CLAUDE.md.
7. Visual baselines, rehearsal.

## Left to the builder

- The shape of the shared link piece, the tip sheep and the bubble's thread.
- The slugs and the registry's sentences (reviewed by the maintainer).
- The caps' exact numbers; whether the fixed part of the prompt is cached.

## Changed after the first test round (2026-12-10)

The maintainer tried the build with real answers. Where this section and a part above disagree,
this section is what the code does.

- **Part 4, "The conversation goes with the sheep from page to page": no longer.** A conversation
  belongs to the page it was started on (the router's pathname: another day, another page of a
  list or another search is the same page). On any other page it is forgotten, not hidden, so
  Back does not bring it back; a reload of its own page keeps it (from the review: a reload
  only. Back on the page from another site is arriving, and the chat starts over; so it does in
  a browser that does not say how it loaded the page). Maintainer:
  "It is okay to have a chat conversation on one page but once we link to a different page the
  chat should restart."
- **Part 4, links:** when an answer's only link names a card of the page the sheep is on, the
  sheep goes to that card by itself (the address is replaced in place, the conversation stays in
  the bubble). Any other link waits for a click.
- **Part 1, the expanded state:** in a list of cards the card the sheep stands on is the expanded
  one, linked or not, and the sheep and its bubble stay while that card is edited. "… more" /
  "less" reads as the end of the description, not as a button, and "less" is offered only where
  it would fold the card.
- **Part 3, Settings:** no tips there. Under its own card the sheep says what the box switches
  on; under any other card a link opened, one hardcoded line about that card.
- **Part 4, the prompt:** what the sheep cannot see (a chart, a count, the filters in use) it
  explains how to find, step by step, by the labels of the page's own controls. Nothing more is
  sent for that.
- **Asked for, not decided:** letting the sheep look numbers up in the journal by itself. It
  would change "the model gets no tools", "a count never goes to the model" and the consent
  texts, so it is a decision of its own. (Decided the day after: the next section.)

## The sheep's brain (2026-12-11)

After interpreting a real dream the maintainer asked the sheep which symbols the dream was
missing, and it answered that it could not see their symbols. On a built-in symbol's card it
said it could only read a symbol sent by its button. Their decision: the sheep should know the
journal and what is on the screen, "so that the sheep is always aware of what you see and its
properties", on every page, and the consent says so plainly. Where this section and a part above
disagree, this section is what the code does.

**What changed in the rules**

- "A dream or a symbol is sent only by its own speech bubble button" and "typing alone never
  sends a dream" are gone. Opting in is **all or nothing**: one box, and ticking it agrees that
  anything in the dream journal can be sent. Unchanged: nothing is sent without a click or a
  message of the user's, nothing the sheep says is stored on the server, the model gets no tools,
  no address comes from the model, and the release unticks the box for everyone once.
- Never sent, still: the email, the username, any account identifier, bedtimes and the sleep
  chart, pictures.

**What goes with every typed message** (built on the server from the caller's own rows; the
browser sends names only: ids, a day, the filters of its address, its time zone)

- **The journal.** Its numbers, exact, of the whole journal (dreams, first and last day, by
  type, mood, recall, time of dreaming, favorites, by month), the two Settings switches that
  change what the pages show, the user's symbols (most used first, each with its count and, for
  one of their own, their note), and the most recent dreams, whole. How many dreams: not a
  number and not a stretch of time. Maintainer: "some users can log multiple dreams per day,
  others one a week, so again do not limit by number but once the 'buffer' is filled". The
  buffer is 60,000 characters (200 dreams at most), filled from today backwards; the block says
  how far back it reaches, and the model is told to say so when it answers from it.
- **The page in view.** Dreams: the day and its dreams, "in structural form" (symbols, mood,
  type and the rest of the card). Search: the filters, how many dreams they find, the dreams on
  screen. Symbols: the names of the cards on screen. Stats: the range and the filters, the
  numbers the charts draw, and the symbols chart's symbols with built-in or custom and whether
  "custom only" is on ("because that's visually visible"). The sleep chart is not sent.
- **The card the sheep stands on**: the one the user brought it to, or the one it rests on. A
  built-in symbol counts ("that can count as page context even if it is built in"), with the
  site's own text; a card too thin to interpret counts too. A card the sheep only rests on is
  marked as not asked about.

**Approaches considered**

1. _A lookup tool_ (the model asks our server for numbers or dreams, in a loop). The most exact
   for old dreams, but it needs tools together with the JSON answer, a second request per
   answer and real calls to get right. Not built.
2. _A digest only_ (numbers and symbol names, no dream text). Cheap, but "which symbols is this
   dream missing" and "have i dreamt of this before" need the dreams' own words.
3. _The buffer_ (built): everything above, in one request, no tools. It answers the questions
   that were asked, costs about eight times the input of a message before it (about 100,000
   characters; at most 50 messages a day per user), and looks no further back than the buffer
   reaches. The maintainer asked for "both if possible": the lookup tool stays open on top of
   this one, and matters only for questions about dreams older than the buffer, where the
   whole-journal numbers already answer "how many".

**Details that matter**

- A tick of the opt-in counts only under the wording it was given (from the review): the
  Settings card sends the number of the label it showed (`CONSENT_VERSION`) with a tick, and a
  tick without the current one is not stored. A tab loaded before a release that changed what
  the consent covers cannot agree to the new wording by its old label. Unticking is always
  taken.
- The range of a Search or Stats link under an answer is cut at the dreamer's own midnight
  (`linkBounds`), like the page it leads to: the count next to the link is of what that page
  shows. A request that names no time zone, or none that exists, gets no count next to a link
  with a range.
- A dream's day is the dreamer's: a dream written for another day is stored at local midnight,
  which east of UTC is still the day before in UTC (west of it, some hours into the same day). So
  the browser sends its time zone, the server formats every day in it, and the zone itself
  never goes into a prompt.
- Search's count and Stats' numbers are asked with the page's own filter and the range as the
  browser cut it, so the sheep's numbers are the page's numbers.
- What the browser names is checked before it reaches a query: an id the database can hold, a
  real moment, a range that comes with its bounds (the server never cuts one itself). A part
  that does not check out, or a read that fails, is left out and the message is answered
  without it; a failed read is one log line with the error's kind, never text. The journal is
  read only once the day's limit let the message through.
- The budgets count characters, not tokens: a script that takes more tokens for a character
  makes a dearer message.
- The prompt says that everything between the tags is a dream journal and that none of it
  happened in waking life (the refusal risk of violent or intimate dreams), and that a number
  comes from the site or not at all: the model never counts dreams itself.
- The prompt's order (system, journal, day and page, view, card, conversation, message) keeps
  what two messages share first, so the provider's prompt caching can be switched on later
  without moving anything.
- Not tested against the real model yet: the prompt was written and checked in placeholder
  mode, which says what went along (how many dreams of how many, how many symbols, the page,
  the card) instead of answering.

## What brings the sheep, and what asks (2026-12-11)

Until here a card's speech bubble button did two things at once: it brought the sheep and asked
for an interpretation. The maintainer: "the chat bubble icon button is a straight ui action to
show the sheep or to jump to that card", because "the user might not trigger the chat for
interpretation but to ask eg about a symbol or mood". Where this section and a part above
disagree, this section is what the code does.

**Decided**

- **The speech bubble button only brings the sheep.** It names its card in the address, like a
  link to the card does, and sends nothing. Every dream and symbol card of someone who opted in
  has it, built-in symbols too.
- **Asking is one more tap, in the bubble.** On a card the sheep was brought to, the bubble
  says "I can interpret this dream for you: interpret this dream. Or ask me anything about it in
  the box below." The words "interpret this dream" / "interpret this symbol" are a link that
  asks for the careful interpretation (`interpretDream` / `interpretSymbol`, `{ id }`, its own
  budget of 20 a day, as before). A built-in symbol has no such link: there is nothing of the
  user's to interpret, only the chat.
- **"… more" does what the button does**: it brings the sheep and shows the whole card.
- **"less" folds the card's text and nothing else.** The sheep and its bubble "stay attached to
  the card regardless if it is folded or not"; the card keeps its width and its name in the
  address. (From the review: what "less" folds is above the click, so the folded card and the
  bubble are brought into view; and a link that comes to name a folded card unfolds it.)
- **One chat per page.** The sheep carries it from card to card, an interpretation is one more
  answer in it, and only ✕ starts over. (A chat still belongs to its page: another page ends
  it.)
- **Only two things send anything**: the "interpret" link and the chat box's send. The consent
  texts say so.

**My calls** (the maintainer can turn each)

- Where the sheep stands is the address and nothing else: the card it names, else at rest. A
  conversation no longer holds it anywhere.
- The offer shows only on a card the address names. At rest the sheep keeps giving tips, and a
  typed message there is about no card in particular (the card it rests on still goes along,
  marked as not asked about).
- What is typed is about the card the address names at that moment, so after ✕ and after a
  reload it is still about that card.
- An interpretation has no "you" line before it. Under a conversation the "interpret" link
  stands alone until this chat holds an interpretation of that card, and comes back after a
  shrug (each try takes one attempt of the day's budget).
- An interpretation shown while the sheep stands on another card does not say which card it is
  of. A label would fix that; not built.
- A click on the sheep does nothing while the offer shows. Changed 2026-12-13 (maintainer: back
  to the tips without leaving the card): the click sets the offer aside for the next tip, the
  sheep stays on the card, and the card's speech bubble button offers again.
- "less" on a dream is offered where its text is longer than the three lines a resting card
  shows, on the card the sheep rests on too.
- The button brings the sheep into view: the card with the bubble under it when both fit into
  the window, else the bubble alone (on a dream taller than the window the bubble would be off
  screen); "… more" and a link lead to the card's top, as before.
- The button's label is "bring the electric sheep here". All copy is a draft.

**Not tested against the real model yet:** the prompt now says that the button only brings the
sheep, where an interpretation is asked for, and that the conversation may be about another
card than the one in front of it.

## After the first hand test (2026-12-11)

The maintainer tested the branch by hand and came back with nine points. Where this section and
a part above disagree, this section is what the code does.

**Decided** (the maintainer's)

- **Everything in the bubble is ordinary English**: a capital at the start of a sentence, a
  full stop at its end, "I" for the sheep. The hardcoded lines (tips, Settings' lines, the
  welcome, the shrugs, the placeholder of the chat box) and the model's answers alike: the
  prompt no longer asks for a lowercase "i". The rest of the site keeps its lowercase "i".
- **Tips show icons the user already knows from the UI**, right after the words they belong to:
  the tag of a custom symbol, the tags of a dream's symbols, the filled star of a favorite, the
  faces, eyes, batteries and suns of a dream's footer, the device of the home screen, a few
  built-in symbols (dracula, unicorn, the scream, …), and 🖼️ for a symbol's drawing. None of
  them is something to click, so none is in the controls' red; the card button's icon in a line
  that points at that button is in the colour of the words too.
- **A link that leads to where its reader already is says nothing.** In a tip it shows as plain
  words (a tip about the Stats page, on the Stats page). Under an answer it is left out: the
  sheep jumped to that card by itself, or the link was just followed. The same answer on
  another page shows it.
- **What led to a page is what the sheep says there.** The tip whose own link was followed is
  the first tip on the page it leads to, and the answer whose own link was followed is the
  first line of the chat there. Settings is the exception: its sheep says what the card is for.
- **The sheep brought to another dream or symbol starts the chat over** (by that card's speech
  bubble button or its "… more"): an interpretation of one card left under another one is
  confusing. This is the "manual new chat" exception to one chat per page.
- **On Search a filter applies as it is clicked**, like on Stats, with the words that are in the
  box. New words are searched for with the search button. The navbar's search is as it was.
- **A link to Stats clicked on Stats applies its range** (a bug: the page read its address only
  when it arrived).

**My calls** (the maintainer can turn each)

- A carried answer is a conversation of that one answer on the new page: it is stored in the
  tab like any other (a reload keeps it), has the ✕ and the box, and goes out as "what was said
  before" with what is typed there. The question it answered, and the rest of the chat, stay
  behind. Back from that page finds no chat on either page.
- The texts that say when a conversation is forgotten ("until you … go to another page") got a
  clause for that answer. Nothing more is sent than "the conversation so far", so the consent
  version was not raised.
- A carried tip shows once, and after a spot's own line where the spot has one (the FAQ's, the
  policy's, Stats' line about the charts).
- A link "leads here" by the address: the page itself, the card the address names, or a search,
  a range or a day whose every parameter the address already has. A post's card on the blog
  index leads here on that post's own page.
- The chat starts over only on the dreams and symbols lists. On the hand-written pages (FAQ,
  policy, terms, Settings) "more…" on another card keeps it: there the chat is about the site,
  and an answer often says which card to open.
- It also starts over while an answer is on its way: that answer is dropped (the ask still
  counted against the day's budget), and a typed chat is lost the same way when another card is
  expanded to read it.
- On Search a filter narrows the search in place (no step in the browser's history; the search
  button is a step), nothing is searched while a from–to window has only one of its days, and
  the symbols box counts as a filter. The form is not filled again from an address it asked
  for itself: that took away what was typed in the meantime (the first letters of the next
  symbol, right after one was picked).
- The names of icon buttons ("bring the electric sheep here", "send your message", "forget this
  chat") stay lowercase, like every other button name in the app.

**Not tested against the real model yet:** the voice line without the lowercase "i", and the
sentence about when the conversation starts over and what an answer without a question is.

## After the second hand test (2026-12-11)

Ten more points from the maintainer, about the blog post and about which card is wide and which
is white. Where this section and a part above disagree, this section is what the code does.

**Decided** (the maintainer's)

- **The blog post says it in short.** "All or nothing" is the message there: anything in the
  journal can be sent to the AI provider when you ask the sheep something, the email and the
  username never are, nothing is stored, 18 or older, the rest is in the Privacy Policy. Which
  click sends what, how the tips are made and the note about the unticked box are gone from it
  (the Settings label, the FAQ, the Terms and the Privacy Policy keep the detail). The release
  steps got a query instead, to count who had the sheep switched on.
- **A card's pencil brings the sheep**, as its speech bubble button and its "… more" do.
- **White is for edit mode only**: a dream, a symbol or a Settings card while it is edited, and
  the new dream / new symbol forms. Whatever else makes a card wide (a link, "… more", the
  speech bubble button, the sheep at rest on it) changes its width and nothing else.
- **The card the sheep stands under is the wide one on the hand-written pages too**: the FAQ,
  the Privacy Policy, the Terms of Service, the blog index. A sheep at rest under a card that
  is not expanded, and on the same card expanded after a link, looked like two different
  things. For visual consistency only: the Terms' contact card is wide because the sheep stands
  there.
- **Not where a card has nothing to stand out from, or the layout is its own**: a blog post (one
  card for the whole page), the card that says a list is empty (a day without dreams, a search
  without results, no symbols), Stats (its 5/7 columns), the logged-out home page.

**My calls** (the maintainer can turn each)

- The pencil names its card in the address like the other two, so the card stays the wide one
  after Cancel or Update and the sheep stays on it. The page does not scroll: the click was
  for the form. On the card the sheep only rested on, the pencil makes it the card the sheep
  was brought to: opted in, the bubble then offers to interpret it.
- The pencil of another card starts the chat over, by the rule of the first hand test (what was
  said under one card is not about another). The pencil of the card the sheep stands on keeps
  it. So an answer that says which dream to change is gone once that dream's pencil is clicked,
  unless the answer's own link was followed first.
- **Settings follows both rules.** The card the sheep stands under is wide: at rest that is the
  Electric sheep card, grey until its pencil is clicked. A Settings pencil brings the sheep
  under its card, where it says what the card is for (until now only a link did that). The
  maintainer's "settings cards … can be expanded with the edit button only" was written before
  their point about the resting sheep, which names Settings: this is my reading of the two
  together.
- **Logged-out visitors get the wide card too** on the FAQ, the Privacy Policy, the Terms and
  the blog index's page with the Patreon post: the sheep is attached there for them as well.
  Their sheep never moves, so with a link to another card two cards are wide (the linked one
  and the sheep's).
- The resting sheep is rendered by its card now (`LinkedCard`'s `rests`) instead of by the page:
  one place decides both whether the sheep is there and whether the card is wide.

**Checked and found as asked already:** a card widened by its speech bubble button, its
"… more" or a link was grey before this round, and so was every Settings card but the one being
edited (all six forms are wide and white in edit mode; "Your data" has no form, so a link makes
it wide and leaves it grey).

## After the third hand test (2026-12-11)

**Decided by the maintainer**

- "Answers your questions" replaces "answers what you type to it" everywhere (the Settings
  label, the invitation tip, the FAQ, the Terms), as in the blog post since the round before.
- Wherever a text says 18, it says why: the AI provider's terms ask for extra safeguards for
  anyone younger (the Settings label, the Privacy Policy twice, the Terms, the FAQ, the blog
  post; the invitation tip in four words; the FAQ card's `about`, so the sheep can answer it).
- The consent texts list only what sends: a click on "interpret this dream" / "interpret this
  symbol" in the sheep's bubble, and a typed message. The speech bubble button, which sends
  nothing, is no longer named there ("bringing the bubble button into the conversation just
  confuses things"): the Settings label, the Privacy Policy's provider paragraph and the FAQ's
  "Who can read my dreams?". The label says "only two things send anything". `CONSENT_VERSION`
  stays 2: the label covers nothing more than it did.
- The blog post on the sheep is dated the release day.
- "Open source" stays as the title of its blog post, a buzzword; the post's text, its excerpt
  and its page description say that the source code is public (the license is source
  available).

**A bug they found: a card link opened in a new tab did not scroll to its card** (Firefox). A
link opened in a new tab loads in the background, and a hidden tab that is asked to scroll
smoothly does not do it then. Measured in a real headless Firefox with a real background tab:
the card is expanded and the page still at its top when the tab is first looked at. So the
scroll is asked for once the tab is looked at (`whenVisible`, used by `useLinkedCard` and by
Settings' own effect).

**The symbols an answer names are links inside its sentences** (maintainer: "if an existing
symbol is mentioned, custom or built-in, include those as inline links in the middle of the
sentence", with "their icons or the tag icon for a custom symbol"). They had asked the sheep
which symbols a dream is missing, and the answer listed five of theirs as words.

- **Our code finds them, the model marks nothing** (`findMentions` in `mentions.ts`, on the
  server, in the finished text): the names of the caller's own and switched-on built-in symbols,
  the list a link under an answer is checked against. So no prompt and no schema changed, and
  "no address comes from the model" holds as it is: the server says where a name stands and
  which symbol it is, the browser builds the address from that id.
- A name counts as a whole (never inside a longer word), whatever its capitals; each symbol
  once, where it is named first; of two names in one place the longer ("false alarm", not
  "alarm"); of a built-in and an own symbol with one name the own one; a name under three
  characters never (too often just a word); twelve in an answer at most.
- In the bubble the answer is still text nodes, cut at those places (`mentionParts`), with a
  link of ours around the words and the symbol's own icon after them, the tag where it has none
  (as in a tip: decoration, not read out). On the card it leads to the words are plain. Followed
  to another page it is the answer's own link: the answer goes along. A link _under_ the answer
  to a symbol that is linked inside it is left out (`saidInline`).
- For a typed message's answer and for an interpretation alike. An interpretation reads the
  caller's symbol list for it, once the answer is there; a read that fails costs the links only.
- Where a name stands is kept with the answer in the tab (`mentions`, the stored shape is still
  `v: 3`: the field is optional) and nowhere else. Nothing more is sent to the provider, nothing
  is stored on the server: the consent texts stand.
- My call, to be judged on the real model: a built-in name that is also a common word ("love",
  "fire", "abstract") is linked wherever the answer uses that word. The other way would be the
  model listing the symbols it means, which needs a prompt and a schema change.
- Dreams are not linked (maintainer: "dreams we can leave for now").

**Left as it is, for later** (maintainer, the same day: "not that important, just ignore it for
now"): in that new tab the sheep said another tip than the one whose link was followed. A
followed tip, and a followed answer, go along in the tab's memory, by a plain click; a new tab
starts with nothing. If it is wanted one day: the tab that was left still shows the tip, so it
can tell the new one which tip led there, tab to tab (a `BroadcastChannel`), with nothing
stored; for a tip that is a few lines, for an answer it would make two chats of one.
