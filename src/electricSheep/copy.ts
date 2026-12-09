import type { ReadingPartial, SheepSilence } from "./interpretation"

// The opt-in's label, rendered as before + never (bold) + after + "More in the Privacy Policy." (a
// link). The provider is named in the Privacy Policy, not here (maintainer, 2026-12-08).
export const SETTINGS_LABEL = {
  before:
    "Opt-in for the electric sheep, an AI that reads a dream or one of your own symbols when you ask it to. " +
    "By ticking this you confirm that you are 18 or older and agree that what you ask it to read is sent to " +
    "our AI provider: for a dream its title, text, date, time of day, mood, type, recall, the names of its symbols " +
    "with how many of your dreams carry each, and how many dreams your journal holds; for a symbol its name, your note " +
    "on it, how many of your dreams carry it, and from the most recent ones, as many as fit (up to 200), their date, " +
    "title, mood, other symbol names and text. ",
  never: "Your email and username are never sent.",
  after: " The interpretation is saved next to the dream or symbol.",
}

export const SILENCE_COPY: Record<SheepSilence, string> = {
  thin: "that is barely a yawn of a dream. give me a few more lines, the odd details especially, and i will chew on it properly.",
  limit:
    "that is all i can do for today. even electric sheep run out of battery. plug me in overnight and ask again tomorrow.",
  declined:
    "this one i would rather not read. no judgement, some dreams are simply above my pay grade (i am paid in grass). Meh!",
  unavailable:
    "the electric sheep is unplugged. someone tripped over the cable. try again in a bit.",
}
export const SILENCE_COPY_SYMBOL_THIN =
  "i have met this symbol in fewer than three of your dreams, and two is a coincidence. tag it a few more times and i will have a theory."
export function silenceText(kind: "dream" | "symbol", reason: SheepSilence): string {
  return kind === "symbol" && reason === "thin" ? SILENCE_COPY_SYMBOL_THIN : SILENCE_COPY[reason]
}
const olderDreams = (count: number) => `${count} older ${count === 1 ? "dream" : "dreams"}`
// cutText is set by any cut (the dream's text, but also a long title, a long symbol name, a long
// note or a long list of symbols), so these lines must stay true for every one of them
export const PARTIAL_COPY = {
  dreamCut:
    "psst: there was more in this dream than my attention span holds. the overlong parts were trimmed before i read them, so the interpretation only covers what i stayed awake for.",
  symbolCut:
    "psst: some of the text here was long, so i only read the beginning of the long parts.",
  symbolSkipped: (skipped: number) =>
    `psst: this symbol is on more dreams than i can read at once, so i read the most recent ones and left out ${olderDreams(
      skipped
    )}.`,
  symbolBoth: (skipped: number) =>
    `psst: this symbol is on more dreams than i can read at once, so i read the most recent ones, only the beginning of the long parts, and left out ${olderDreams(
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
  "[placeholder interpretation, no AI was asked] baa. every dream has one door too many. which one did you leave closed?"
export const BUBBLE_CAPTION =
  "interpreted by the electric sheep, a dream oracle AI · take it lightly"
// The teaser a freshly loaded day or symbols page opens when nothing there is interpreted yet
// (every width; hardcoded, nothing is sent anywhere). Each is rendered as before + the card
// button's own outlined speech bubble icon + after; optIn as before + a link to Settings +
// middle + a link to the Privacy Policy + after.
export const TEASER_COPY = {
  dream: {
    before: "psst: did you know that i can interpret your dreams? click the ",
    after: " on a dream and i will tell you the future.",
  },
  symbol: {
    before: "psst: i interpret your own symbols too. click the ",
    after: " on one of them and i will read the dreams that carry it and tell you your fortune.",
  },
  optIn: {
    before:
      "psst: i am the electric sheep, a dream oracle AI that interprets a dream or one of your symbols. i am asleep for now: wake me up in ",
    middle: " (opt-in, 18+, see the ",
    after: ").",
  },
  // a symbols page of someone without a single symbol of their own (opted in or not): it is about
  // the symbols, not the AI. Around a link to Settings, like optIn
  builtIn: {
    before: "psst: these are the built-in symbols for an easier start, chosen in ",
    after: ". you are free to create your own symbols too.",
  },
  iconName: "speech bubble", // the icon's accessible name
}
// A line that points at a card's button shows it: before + the button's own outlined speech bubble
// icon + after (the teasers above, the FAQ's sheep, the Settings preview). What such a line reads
// as, the icon by its name:
export function aroundIconText(copy: { before: string; after: string }): string {
  return copy.before + TEASER_COPY.iconName + copy.after
}
// The FAQ's sheep, under "What is the electric sheep?": a public page, so text and the icon only
export const FAQ_SHEEP = {
  before: "like this, tada! i hang out on a card, and when you click its ",
  after: " button my interpretation appears in a bubble just like this one.",
}
// The home page's sheep (logged out, a public page): it says the site's numbers, and its footer
// introduces it. It does not say it is an AI, on purpose (maintainer, 2026-12-06): a new visitor
// should not take the journal for another AI app; Settings, the FAQ and the legal pages say it.
export const LANDING_SHEEP_SIGNATURE = "i'm the electric sheep, a dream oracle, your assistant"
// The other public pages' sheep follow the home page's: plain text, no link, nothing about the
// visitor, and no word about AI. Under the "Support us on Patreon" card of the blog (the post
// itself dreams of the site turning lucid and paying its own hosting):
export const BLOG_PATREON_SHEEP =
  "psst: the post above dreams of the day the site becomes lucid, grows into a self-aware, self-sustaining entity in the ‘astral’ cloud and pays for its own hosting."
// The privacy policy's, between "Contact" and "The Fun Stuff": only the part above is the policy
export const PRIVACY_SHEEP =
  "the official privacy policy ends here. what follows is just a fun interpretation of it, the human version: it does not change a word above."
// The terms', under the last card
export const TERMS_SHEEP =
  "and that's the end of the terms. i offered to write a fun version too, but the lawyers are still reading my essay."
// The Settings page's sheep, under the electric sheep card (a preview, hardcoded)
export const SETTINGS_SHEEP = {
  off: {
    before:
      "tick the box and it will look like this: i hang out on one of your dreams or symbols, you click its ",
    after: " button, and my interpretation appears right under the card. (this is only a preview.)",
  },
  on: {
    before: "this is how it looks: i hang out on one of your dreams or symbols, you click its ",
    after: " button, and my interpretation appears right under the card. (this is only a preview.)",
  },
}
// The dreams page's sheep for an empty journal (a fresh sign-up), under the "No dreams on this
// day yet." card: hardcoded, a logged-in page, so it may link. Text and links in order; `to` is
// the page's path
export const WELCOME_SHEEP: (
  | string
  | { link: string; to: "symbols" | "settings" | "faq" | "blog" }
)[] = [
  "welcome to dreamingsheep! this is your dream journal, and it is still empty: add your first dream with the New dream button below. on the ",
  { link: "symbols page", to: "symbols" },
  " you can look through the built-in symbols and create your own. ",
  { link: "Settings", to: "settings" },
  " has a few extra features waiting to be switched on, and the ",
  { link: "FAQ", to: "faq" },
  " and the ",
  { link: "blog", to: "blog" },
  " walk you through the use cases, to give you a better idea of what is possible.",
]
export function welcomeText(): string {
  return WELCOME_SHEEP.map((part) => (typeof part === "string" ? part : part.link)).join("")
}
export const BUTTON_LABELS = {
  ask: "ask the electric sheep",
  asking: "the electric sheep is interpreting",
  show: "show the electric sheep's interpretation",
  hide: "hide the electric sheep's interpretation",
  forget: "forget this interpretation",
}
export const FORGET_DIALOG = {
  title: "Forget this interpretation?",
  message:
    "The electric sheep's interpretation will be gone for good. You can ask for a new one, which will not be the same.",
  button: "Forget",
}
export const EXPORT_LABEL = "the electric sheep (AI):"
// The stats page's sheep (hardcoded, nothing is sent anywhere): one line picked by statsSheepLines
// from what is in view (with plenty of dreams, a did-you-know tip at random: plentyLines), then a
// Settings tip while a stats setting is off
export const STATS_COPY = {
  noneFiltered:
    "nothing matches these filters, so the charts have nothing to show. loosen one or two and i will have something to look at.",
  noneInRange:
    "no dreams in this range. the charts are as empty as a meadow at noon. try a wider range.",
  noneAtAll: "no dreams yet, so nothing to chart. log a few dreams first.",
  fewFiltered:
    "only a handful of dreams match. loosen the filters for a fuller picture, or are you looking for something very specific?",
  fewNarrow:
    "a narrow window with only a few dreams in it. try month or all: patterns need room to graze.",
  few: "the charts get more colourful with every dream you log. a dozen or so and patterns start to show.",
  some: "patterns are starting to show. keep logging and watch the symbol bubbles grow.",
  // with plenty of dreams in view (or some, in a narrower range or behind a filter) the sheep
  // says one of these, at random: a new one on every visit, and whenever that comes back after a
  // thinner stretch
  didYouKnow: [
    "did you know the symbols chart has a custom only checkbox? tick it and only the symbols you made yourself are left to bubble.",
    "did you know you can chart any stretch of nights? pick from–to among the range buttons, then the first and the last day.",
    "did you know you can star a dream? search can then find your favorites in one go.",
    "did you know Settings can turn your dreams, symbols and these charts into a PDF, ready to print?",
    "did you know the dreams calendar has a tab on each side? they jump to the previous or the next day with a dream.",
    "did you know a symbol can carry your own drawing? make one on the symbols page and attach the picture.",
  ],
  // one of the tips above too, with a link to the blog post on offline mode: rendered as before +
  // the link + after
  didYouKnowOffline: {
    before:
      "did you know you can add dreamingsheep to your home screen and log a dream even without a connection? ",
    link: "read more on the blog",
    after: ".",
  },
  // only while advanced charting is on: the button is not there otherwise
  didYouKnowAdvancedCharting:
    "did you know View as list, just below, shows the very dreams behind these charts?",
  // only while bedtime tracking is on: the sleep chart is not there otherwise
  didYouKnowSleepTracking:
    "did you know the sleep chart has a smooth checkbox? tick it and your nights become one flowing line.",
  // the tip is rendered as before + a link to Settings + after
  tipAdvancedCharting: {
    before: "psst: switch on advanced charting in ",
    after: " to filter the charts and look for specific patterns.",
  },
  tipSleepTracking: {
    before: "psst: switch on bedtime tracking in ",
    after: " and a sleep chart (bedtime/wake-up time) joins these.",
  },
}
