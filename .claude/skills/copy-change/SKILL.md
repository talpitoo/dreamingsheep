---
name: copy-change
description: Use before changing any user-facing text of dreamingsheep (a card of the FAQ, the Privacy Policy, the Terms or Settings, the consent label, a tip or a line of the electric sheep, a blog post, a control's name, a limit the Privacy Policy quotes) — the map of where each promise is said, what reads it, and the checks that fail until its twins are updated.
---

# Changing copy in dreamingsheep

The site's words are tied together: the electric sheep's brain reads most of them, and the same
promise is made in several places. Design:
[docs/superpowers/specs/2026-12-12-copy-propagation-design.md](../../../docs/superpowers/specs/2026-12-12-copy-propagation-design.md).

## 1. What follows by itself

- **The FAQ, the Privacy Policy, the Terms and every blog post** reach the sheep's system prompt
  from the pages' own source (`src/electricSheep/siteText.ts`). Nothing to copy by hand. Keep a
  card's text inside its `LinkedCard` (the extraction reads cards by `id`).
- **The consent label and the lines under Settings' cards** are imported from
  `src/electricSheep/copy.ts` by both the page and the prompt.

## 2. Twins written by hand: change them in the same commit

| When this changes                                                   | Also change                                                                                                               |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| A card of the FAQ, the Privacy Policy, the Terms or Settings        | its `about` in `src/core/cards.ts` (the sheep's one line about it, 200 characters at most); a new card is added there too |
| A Settings card's purpose                                           | its line under the card, `SETTINGS_HELP` in `copy.ts`                                                                     |
| A page's controls (a button's label, a filter, a switch)            | `PAGE_NOTES` in `src/electricSheep/chatPrompt.ts`, and the tips that name it (`src/electricSheep/tips.ts`)                |
| The Privacy Policy's or the Terms' text                             | their "Last updated" date (a typo fix may keep it), and with a new date that page's `lastmod` in `public/sitemap.xml`     |
| What the consent label agrees to                                    | `CONSENT_VERSION` in `copy.ts`, only if it agrees to more than before (then the release unticks the box: root CLAUDE.md)  |
| A limit the Privacy Policy quotes (`prompts.ts`, `journal.ts`, ...) | the policy's sentence, and the numbers in both CLAUDE.md files                                                            |
| What the sheep sends (`buildChatPrompt`, `buildJournal`, ...)       | the Privacy Policy and the Terms; the short texts below only if one of their statements stops being true                  |
| A blog post's title, date or excerpt                                | its `data.md`, which feeds the blog index card, "More from the blog" and what search engines read (`getArticle`)          |
| A new blog post, or a post's date                                   | its `<url>` and `lastmod` in `public/sitemap.xml` (`src/sitemap.test.ts` fails until it is there)                         |

## 3. Promises said in several places

Read every place before changing one of these, and keep them saying the same thing:

- **What can be sent, to whom, when**: the consent label (`SETTINGS_LABEL`), the FAQ ("Who can read
  my dreams?", "Can someone see the symbols I created?", and the electric sheep's four cards:
  `electric-sheep`, `electric-sheep-ask`, `electric-sheep-sends`, `electric-sheep-memory`), the
  Privacy Policy (Data We Collect, Legal Basis, Data Retention, Third-Party Services, Cookies), the
  Terms. Not the blog post `use-case-five-dream-interpretation`: it leaves the small print to the
  Privacy Policy (maintainer, 2026-12-15). The short texts say: anything in the
  journal, to our AI provider, when you ask the sheep something; email and username never; the
  provider is named in the Privacy Policy only.
- **18 or older, with its reason** (the AI provider's terms ask for extra safeguards for anyone
  younger): wherever 18 is said.
- **Nothing stored on our server; the conversation lives in the tab**: the same texts.
- **Dictating a dream is the phone keyboard's feature, not ours** (maintainer, 2026-12-30): the
  FAQ card `dictation`, the post `use-case-six-tell-it-to-the-mic` and two tips. They say whose
  microphone it is and where to switch it on (the phone's keyboard settings), and promise nothing
  about how well it listens: the site only ever gets text.
- **Who can see what** (dreams, symbols, the home page's numbers): a new feature that sends or shows
  something can make an old answer untrue ("No one."). After adding one, read the FAQ top to bottom.

## 4. Run the checks

```sh
grep -rn "<the old words>" src test CLAUDE.md src/CLAUDE.md   # tests pin copy too (test/e2e/public.e2e.test.ts)
npm test                                                     # copyStamps + policyNumbers among them
npm run copy:stamp                                           # only after the twins above were read
```

- `src/core/copyStamps.test.ts` fails when a card, a policy or the consent label changed since
  its fingerprint was recorded, and says what to read. `npm run copy:stamp` records the new
  fingerprints in `src/core/copyStamps.json`: run it only once the twins are updated.
- `src/electricSheep/policyNumbers.test.ts` fails when a limit the policy quotes no longer matches
  its constant, and when the policy, the Terms or the FAQ quote a number no constant backs (a
  number that is not a limit goes into its `NOT_CODE` list, with what it is).
- The pre-commit hook runs both when a text they watch is staged (`lint-staged.config.js`).
- The e2e copy checks (`test/e2e/public.e2e.test.ts`, `settings-stats.e2e.test.ts`) need a
  running server: run them for a changed page.

## 5. Tone

Lowercase "i" and footnotes on the site; ordinary English in the sheep's bubble (root CLAUDE.md).
The short texts stay short: the details belong to the Privacy Policy.
