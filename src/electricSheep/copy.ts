import { Routes } from "src/routes"
import type { ReadingPartial, SheepSilence } from "./interpretation"
import { BUILT_IN_GLYPHS, glyph, tipText, type Tip } from "./tips"

// Whatever the sheep says, in a bubble or under one, is written as plain English sentences: a
// capital first letter, "I", a full stop (maintainer, 2026-12-11: "everything in those bubbles
// should not be lowercase"). The rest of the site keeps its lowercase "i", and the labels of
// icon-only buttons stay lowercase like every other one in the app.

// The opt-in's label, rendered as before + never (bold) + after + "More in the Privacy policy." (a
// link). The provider is named in the Privacy Policy, not here (maintainer, 2026-12-08). It is the
// consent text, and the consent is all or nothing (maintainer, 2026-12-10): anything in the
// journal can be sent when you ask the sheep something, what never is sent, that nothing is
// stored, that the box can be unticked. Short on purpose (maintainer, 2026-12-12: "No one would
// check it if they have to read an essay beforehand"): which click sends what, and how much, is
// in the Privacy Policy, and a change there does not change this label. And 18 comes with its
// reason, here and wherever a text says 18 (maintainer, 2026-12-11).
// A new wording that agrees to no more than this one keeps CONSENT_VERSION (below).
// What ticking the box agrees to, as a number: it goes up whenever the label covers more than it
// did (2: a typed message takes the journal along). The Settings card sends it with a tick, and
// `updateUser` takes a tick only with this one (`optInToStore`, src/users/validations.ts): a tab
// left open through a release still shows the label of the release before, and a tick under that
// one is not consent to this one.
export const CONSENT_VERSION = 2

export const SETTINGS_LABEL = {
  before:
    "Opt-in for the electric sheep, your dream copilot: an AI that interprets your dreams and symbols and answers your questions with your journal in front of it. " +
    "By ticking this you confirm that you are 18 or older (our AI provider's terms ask for extra safeguards for anyone younger) " +
    "and agree that anything in your dream journal can be sent to our AI provider when you ask the sheep something. ",
  never: "Your email and username are never sent.",
  after:
    " Nothing of the conversation is stored on our server: it stays in your browser tab until you clear it, go to another page, close the tab or log out. You can untick this box at any time.",
}

export const SILENCE_COPY: Record<SheepSilence, string> = {
  thin: "That is barely a yawn of a dream. Give me a few more lines, the odd details especially, and I will chew on it properly.",
  limit:
    "That is all I can do for today. Even electric sheep run out of battery. Plug me in overnight and ask again tomorrow.",
  declined:
    "This one I would rather not read. No judgement, some dreams are simply above my pay grade (I am paid in grass). Meh!",
  unavailable:
    "The electric sheep is unplugged. Someone tripped over the cable. Try again in a bit.",
}
export const SILENCE_COPY_SYMBOL_THIN =
  "I have met this symbol in fewer than three of your dreams, and two is a coincidence. Tag it a few more times and I will have a theory."
// A typed message's own shrugs, where a card's line would mislead: its day's limit is counted
// apart from the interpretations' (a card's button may still work, so not "all i can do"), and
// nothing was "read". The rest are the card's lines.
export const SILENCE_COPY_TYPED: Partial<Record<SheepSilence, string>> = {
  limit:
    "I am all talked out for today. Even electric sheep run out of battery. Plug me in overnight and we can chat again tomorrow.",
  declined:
    "This one I would rather not answer. No judgement, some questions are simply above my pay grade (I am paid in grass). Meh!",
}
export function silenceText(kind: "dream" | "symbol" | "typed", reason: SheepSilence): string {
  if (kind === "typed") return SILENCE_COPY_TYPED[reason] ?? SILENCE_COPY[reason]
  return kind === "symbol" && reason === "thin" ? SILENCE_COPY_SYMBOL_THIN : SILENCE_COPY[reason]
}
const olderDreams = (count: number) => `${count} older ${count === 1 ? "dream" : "dreams"}`
// cutText is set by any cut (the dream's text, but also a long title, a long symbol name, a long
// note or a long list of symbols), so these lines must stay true for every one of them
export const PARTIAL_COPY = {
  dreamCut:
    "Psst: there was more in this dream than my attention span holds. The overlong parts were trimmed before I read them, so the interpretation only covers what I stayed awake for.",
  symbolCut:
    "Psst: some of the text here was long, so I only read the beginning of the long parts.",
  symbolSkipped: (skipped: number) =>
    `Psst: this symbol is on more dreams than I can read at once, so I read the most recent ones and left out ${olderDreams(
      skipped
    )}.`,
  symbolBoth: (skipped: number) =>
    `Psst: this symbol is on more dreams than I can read at once, so I read the most recent ones, only the beginning of the long parts, and left out ${olderDreams(
      skipped
    )}.`,
}
export function partialNote(
  kind: "dream" | "symbol",
  partial: ReadingPartial | null
): string | null {
  if (!partial) return null
  const { cutText, skippedDreams } = partial
  if (kind === "dream") return cutText ? PARTIAL_COPY.dreamCut : null
  if (skippedDreams && cutText) return PARTIAL_COPY.symbolBoth(skippedDreams)
  if (skippedDreams) return PARTIAL_COPY.symbolSkipped(skippedDreams)
  return cutText ? PARTIAL_COPY.symbolCut : null
}
// short, like the real ones since the prompt asks for one short answer (maintainer, 2026-12-08)
export const PLACEHOLDER_READING =
  "[Placeholder interpretation, no AI was asked] Baa. Every dream has one door too many. Which one did you leave closed?"
// the same for a typed message: it comes with a search for the first word typed (chatPrompt.ts)
export const PLACEHOLDER_ANSWER =
  "[Placeholder answer, no AI was asked] Baa. The journal can look that up for you."
// No AI is asked in placeholder mode, so the answer ends with what one would have been sent with
// the message: how a test sees it (a card that is not the caller's never is), and whoever tries
// the site without a key. `view` and `card` are the server's own words for the page and the card
// (sheepSight.ts), null when there is none.
export function sentAlong(came: {
  dreams: number // whose text went along
  total: number // of the journal
  symbols: number
  view: string | null
  card: string | null
}): string {
  return `Sent along: ${[
    `the ${came.dreams} most recent of your ${came.total} dreams`,
    `your ${came.symbols} symbols`,
    ...(came.view ? [came.view] : []),
    ...(came.card ? [came.card] : []),
  ].join("; ")}.`
}
// under an answer, once: who said it (spec: "the caption that it is an AI and can be wrong")
export const BUBBLE_CAPTION =
  "The electric sheep, your dream copilot, is an AI and can be wrong. Take it lightly."
// The card button's icon, by its accessible name: how a line that shows it inline reads
export const SPEECH_BUBBLE_NAME = "speech bubble"
// A line that points at a card's button shows it: before + the button's own outlined speech bubble
// icon + after (the FAQ's sheep, the Settings preview; a tip has it as a part, tips.ts). What such
// a line reads as, the icon by its name:
export function aroundIconText(copy: { before: string; after: string }): string {
  return copy.before + SPEECH_BUBBLE_NAME + copy.after
}
// The FAQ's sheep, under "What is the electric sheep?": a public page, so text and the icon only
export const FAQ_SHEEP = {
  before: "Like this, tada! Click the ",
  after:
    " button on a card and I come over to it. Ask me to interpret it, or type whatever you want to know, and my answer appears in a bubble just like this one.",
}
// The home page's sheep (logged out, a public page): it says the site's numbers, and its footer
// introduces it by its name (issue #49: "the electric sheep, your dream copilot, not an oracle",
// copilot in lowercase: one more way of referring to the sheep, not a product name). It does not
// say it is an AI, on purpose (maintainer, 2026-12-06): a new visitor should not take the journal
// for another AI app; Settings, the FAQ and the legal pages say it.
export const LANDING_SHEEP_SIGNATURE = "I'm the electric sheep, your dream copilot, not an oracle."
// The other public pages' sheep follow the home page's: plain text, no link, nothing about the
// visitor, and no word about AI. Under the "Support us on Patreon" card of the blog (the post
// itself dreams of the site turning lucid and paying its own hosting):
export const BLOG_PATREON_SHEEP =
  "Psst: the post above dreams of the day the site becomes lucid, grows into a self-aware, self-sustaining entity in the ‘astral’ cloud and pays for its own hosting."
// The privacy policy's, between "Contact" and "The Fun Stuff": only the part above is the policy
export const PRIVACY_SHEEP =
  "The official privacy policy ends here. What follows is just a fun interpretation of it, the human version: it does not change a word above."
// The terms', under the last card
export const TERMS_SHEEP =
  "And that's the end of the terms. I offered to write a fun version too, but the lawyers are still reading my essay."
// The error pages' sheep, under the card that says what went wrong (the 404, Next's error page,
// the app's error boundary): the way back. Hardcoded, in parts like a tip (tips.ts), and the one
// line of a public page's sheep that has links, for a logged-out visitor too (maintainer,
// 2026-12-19): whoever is lost needs a way out, and logged out the footer is the only other one.
// Which of the two it says is all it knows of the visitor. No tips, no chat box: it is not on the
// tour here.
const wayBack = (lead: string): { loggedOut: Tip; loggedIn: Tip } => ({
  loggedOut: [
    `${lead} The way back: the `,
    { link: "home page", href: Routes.Home() },
    ", the ",
    { link: "FAQ", href: Routes.FaqPage() },
    " or the ",
    { link: "Blog", href: Routes.BlogPage() },
    ".",
  ],
  loggedIn: [
    `${lead} The way back: `,
    { link: "your dreams", href: Routes.DreamsPage() },
    ", or let ",
    { link: "Search", href: Routes.SearchPage() },
    " look for what you had in mind.",
  ],
})
export const ERROR_SHEEP = {
  // a page that is not there
  notFound: wayBack("I looked everywhere for this page, even under the wool."),
  // anything else: something broke
  broken: wayBack("Baa. That was not supposed to happen, and it is not your fault."),
}

// The Settings page's sheep, under the electric sheep card (hardcoded): what the box above
// switches on. Off, it has no chat box; on, the box under this very line is the real one.
export const SETTINGS_SHEEP = {
  off: {
    before:
      "Tick the box and I become your dream copilot: a box to type in appears in my bubble, on every page, and each of your dreams and symbols gets a ",
    after:
      " button that brings me over to it, to interpret it or to answer what you ask about it. Until then I only hand out tips.",
  },
  on: {
    before:
      "I am switched on: type to me in the box below, on any page of your journal, or click the ",
    after:
      " button on a dream or a symbol and I come over, ready to interpret it or to talk about it.",
  },
}
// Under every other card of Settings the sheep says what that card is for, and nothing else: on
// this page it never gives a tip (maintainer, 2026-12-10), wherever a link put it. One line per
// card of the registry (src/core/cards.ts; copy.test.ts fails when the two differ), in parts like
// a tip (tips.ts): words, and the icons the page itself uses. Hardcoded: nothing is sent anywhere
// for it.
const FACETS: Tip = [
  "pick a mood",
  glyph("smiley-smiley"),
  ", a type",
  glyph("eye"),
  ", a recall",
  glyph("batteryfull"),
  ", a time of day",
  glyph("sun"),
  " or some symbols",
  glyph("tags"),
]
// every line is one in parts (a Tip), and the cards keep their names as the type's keys
const helpLines = <Card extends string>(lines: Record<Card, Tip>) => lines
export const SETTINGS_HELP = helpLines({
  user: [
    "This card is your account: your email, and your username, which the pencil",
    glyph("pencil"),
    " lets you change. The Delete account",
    glyph("trash"),
    " button is in there too: it takes every dream and every symbol with it, for good.",
  ],
  "change-password": [
    "A new password, whenever you want one: the pencil",
    glyph("pencil"),
    " opens the form, and it asks for the one you have now first.",
  ],
  symbols: [
    "These are the built-in symbols",
    ...BUILT_IN_GLYPHS,
    ". The pencil",
    glyph("pencil"),
    " opens the list: tick the ones you want to tag your dreams with and untick the rest. The symbols you made up yourself",
    glyph("tag"),
    " live on the Symbols page.",
  ],
  bedtime: [
    "Tick this box and the dreams page asks when you went to bed",
    glyph("starry-night"),
    " and when you woke up. The Stats page then draws your nights as a sleep chart.",
  ],
  "advanced-charting": [
    "Tick this box and the Stats page gets a Filters button: ",
    ...FACETS,
    ", and the dream charts follow.",
  ],
  "your-data": [
    "The button above turns your whole journal into a PDF: your dreams, your symbols and your charts, to keep or to print.",
  ],
})
export type SettingsHelpCard = keyof typeof SETTINGS_HELP
// The dreams page's sheep for an empty journal (a fresh sign-up), under the "No dreams on this
// day yet." card: hardcoded, a logged-in page, so it may link. In parts like a tip (tips.ts)
export const WELCOME_SHEEP: Tip = [
  "Welcome to dreamingsheep! This is your dream journal, and it is still empty: add your first dream with the New dream button below. On the ",
  { link: "symbols page", href: Routes.SymbolsPage() },
  " you can look through the built-in symbols",
  ...BUILT_IN_GLYPHS,
  " and create your own",
  glyph("tag"),
  ". ",
  { link: "Settings", href: Routes.SettingsPage() },
  " has a few extra features waiting to be switched on, and the ",
  { link: "FAQ", href: Routes.FaqPage() },
  " and the ",
  { link: "Blog", href: Routes.BlogPage() },
  " walk you through the use cases, to give you a better idea of what is possible.",
]
export function welcomeText(): string {
  return tipText(WELCOME_SHEEP)
}
// A card's speech bubble button brings the sheep to that card, and that is all it does: it sends
// nothing (maintainer, 2026-12-11). `asking` names the page loader in the bubble while the sheep
// thinks, about a card or about what was typed
export const BUTTON_LABELS = {
  call: "bring the electric sheep here",
  asking: "the electric sheep is thinking",
}
// What the sheep says on the card it was brought to (that card's speech bubble button, its
// "… more" or a link), for those who opted in: before + the link that asks for the careful
// interpretation, counted on its own (interpretDream / interpretSymbol) + after. The same link
// stands alone under a conversation. A built-in symbol has no interpretation, only the chat.
export const CARD_HINT = {
  dream: {
    before: "I can interpret this dream for you: ",
    link: "interpret this dream",
    after: ". Or ask me anything about it in the box below.",
  },
  symbol: {
    before: "I can interpret this symbol from the dreams that carry it: ",
    link: "interpret this symbol",
    after: ". Or ask me anything about it in the box below.",
  },
  builtIn: "This one is a built-in symbol: ask me anything about it in the box below.",
}
// The same link where it stands alone, under a conversation: a line of its own starts with a
// capital
export function standalone(link: string): string {
  return link.charAt(0).toUpperCase() + link.slice(1)
}
// The chat box in the sheep's bubble, for those who opted in: a field, a send button and, while
// there is a conversation, the ✕ that forgets it
export const CHAT_LABELS = {
  field: "your message",
  placeholder: "Ask me about your journal…",
  send: "send your message",
  forget: "forget this chat",
}
// The stats page's sheep (hardcoded, nothing is sent anywhere): the line statsSheepLines picks
// from what is in view. With plenty of dreams there is none, and the sheep starts with a tip of
// the tour (tips.ts), as it does on every other page
export const STATS_COPY = {
  noneFiltered:
    "Nothing matches these filters, so the charts have nothing to show. Loosen one or two and I will have something to look at.",
  noneInRange:
    "No dreams in this range. The charts are as empty as a meadow at noon. Try a wider range.",
  noneAtAll: "No dreams yet, so nothing to chart. Log a few dreams first.",
  fewFiltered:
    "Only a handful of dreams match. Loosen the filters for a fuller picture, or are you looking for something very specific?",
  fewNarrow:
    "A narrow window with only a few dreams in it. Try month or all: patterns need room to graze.",
  few: "The charts get more colourful with every dream you log. A dozen or so and patterns start to show.",
  some: "Patterns are starting to show. Keep logging and watch the symbol bubbles grow.",
}
