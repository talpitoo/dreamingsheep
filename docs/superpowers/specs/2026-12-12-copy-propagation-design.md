# Copy that keeps itself in step: design

Approved by the maintainer on 2026-12-12 ("yes pls"). It is a small change, so this is the short form.

## Why

The site's words are tied together. The electric sheep's system prompt reads the FAQ, the
Privacy Policy, the Terms and the blog, and every card has a one-line `about` written by hand.
The Privacy Policy quotes limits that live in the code. The policies carry dates, and the
consent label carries a version. Changing a word in one place does not carry it to the others
("updating a word or a copy at one place might not propagate it across"). The maintainer asked
for "some check, lint or skill", at least before a commit.

## What reads what already (no change)

- `siteText.ts` reads the FAQ, the Privacy Policy, the Terms and every blog post from the pages'
  own source, so the sheep's brain follows any rewording with the next deploy.
- The consent label and the lines under Settings' cards come from `copy.ts`, which both the page
  and the prompt import.
- `cards.test.ts` fails when a page and the card registry name different cards.

## What can drift, and the check for each

| Drift                                                                                    | Check                                                                                                                                                   |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A card's text changes; its `about` in `cards.ts` does not                                | **fingerprint**: `copyStamps.test.ts` fails, names the card and its `about`                                                                             |
| The Privacy Policy's or the Terms' text changes; the "Last updated" date does not        | **fingerprint** of the whole page: the test fails and shows the date                                                                                    |
| The consent label changes; nobody asks whether it now agrees to more (`CONSENT_VERSION`) | **fingerprint** of the label: the test fails and asks that question                                                                                     |
| A limit in the code changes; the Privacy Policy still quotes the old number              | `policyNumbers.test.ts`: every number the policy quotes is formatted from its constant, and a number the policy quotes that no constant backs fails too |
| An answer made untrue by a new feature ("No one.")                                       | no test can judge this: the **copy-change skill** carries the map of which promise lives where                                                          |

The fingerprints sit in `src/core/copyStamps.json`. `npm run copy:stamp` records the new ones
after the twins have been read. It is the conscious step, the way a snapshot test is updated.

Both tests run with `npm test`, so CI runs them too. The pre-commit hook also runs them whenever
a file they watch is staged (the three pages, `cards.ts`, `copy.ts`, the prompt builders that hold
the limits, the stamps). That takes a few seconds.

## Approaches considered

- **A skill alone.** It works only when an AI agent edits; the maintainer's own edits would pass
  unchecked.
- **A lint rule.** It sees syntax, not meaning, and cannot read the policy against the code.
- **Tests + hook + skill** (chosen). The mechanical twins are checked by tests; the semantic ones
  get a checklist.

## Non-goals

No new dependency (frozen dependencies: vitest runs the checks, tsx is already there). No
rewrite of the e2e copy checks: they stay.
