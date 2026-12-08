import type { ReadingPartial, SheepSilence } from "./interpretation"

export const SETTINGS_LABEL =
  "Opt-in for the electric sheep, an AI that reads a dream or one of your own symbols when you ask it to. " +
  "By ticking this you confirm that you are 18 or older and agree that what you ask it to read is sent to " +
  "Anthropic's Claude: for a dream its title, text, date, time of day, mood, type, recall, the names of its symbols " +
  "with how many of your dreams carry each, and how many dreams your journal holds; for a symbol its name, your note " +
  "on it, how many of your dreams carry it, and from up to 30 of the most recent ones their date, title, mood, " +
  "other symbol names and an excerpt of the text. Never your email or username. " +
  "The interpretation is saved next to the dream or symbol."

export const SILENCE_COPY: Record<SheepSilence, string> = {
  thin: "that is barely a yawn of a dream. give me a few more lines, the odd details especially, and i will chew on it properly.",
  limit:
    "that is all i can do for today. even electric sheep run out of battery. plug me in overnight and ask again tomorrow.",
  declined:
    "this one i would rather not read. no judgement, some dreams are simply above my pay grade (i am paid in grass). Meh!",
  unavailable:
    "the electric sheep is unplugged. someone tripped over the cable, or it wandered off to count humans. try again in a bit.",
}
export const SILENCE_COPY_SYMBOL_THIN =
  "i have met this symbol in fewer than three of your dreams, and two is a coincidence. tag it a few more times and i will have a theory."
export function silenceText(kind: "dream" | "symbol", reason: SheepSilence): string {
  return kind === "symbol" && reason === "thin" ? SILENCE_COPY_SYMBOL_THIN : SILENCE_COPY[reason]
}
// cutText is set by any cut (the dream's text, but also a long title, a long symbol name, a long
// note or a long list of symbols), so these lines must stay true for every one of them
export const PARTIAL_COPY = {
  dreamCut:
    "psst: there was more in this dream than my attention span holds. the overlong parts were trimmed before i read them, so the interpretation only covers what i stayed awake for.",
  symbolCut:
    "psst: some of what i was handed here was long, so i only read how the long parts begin.",
  symbolSkipped: (skipped: number) =>
    `psst: this symbol lives in more dreams than i can chew at once. i read the most recent ones and left the older ${skipped} in the meadow.`,
  symbolBoth: (skipped: number) =>
    `psst: this symbol lives in more dreams than i can chew at once. i read the most recent ones, only the beginnings of the long parts, and left the older ${skipped} in the meadow.`,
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
export const PLACEHOLDER_READING =
  "[placeholder interpretation, no AI was asked] baa. i read this twice, once forwards and once the way dreams are meant to be read. " +
  "the place felt familiar and still slightly wrong, like a house you grew up in with one extra door.\n\n" +
  "if this were a real interpretation i would now ask you something: which part of it were you still thinking about at breakfast? " +
  "“Is It Future Or Is It Past?”"
export const BUBBLE_CAPTION =
  "interpreted by the electric sheep, a dream oracle AI · take it lightly"
// The teaser a freshly loaded day or symbols page opens when nothing there is interpreted yet
// (every width; hardcoded, nothing is sent anywhere). Each is rendered as before + the card
// button's own outlined speech bubble icon (or, for optIn, a link to Settings) + after.
export const TEASER_COPY = {
  dream: {
    before: "psst: did you know that i can interpret your dreams? click the ",
    after:
      " on a dream and i will tell you what i see in it, right here. nothing leaves your journal before you click.",
  },
  symbol: {
    before: "psst: i interpret your own symbols too. click the ",
    after:
      " on one of them and i will read the dreams that carry it and tell you what i see. nothing leaves your journal before you click.",
  },
  optIn: {
    before:
      "psst: i am the electric sheep, a dream oracle AI that interprets a dream or one of your symbols when you ask it to. i am asleep for now: wake me up in ",
    after: " (opt-in, 18+, and nothing is sent before you click).",
  },
  // a symbols page of someone without a single symbol of their own (opted in or not): it is about
  // the symbols, not the AI. Around a link to Settings, like optIn
  builtIn: {
    before:
      "psst: these are the built-in symbols. which of them show up here, and in your dream form, you pick in ",
    after:
      ' (Predefined symbols). missing one, like the five (or six) senses? make your own with "New symbol" below: it can even carry your own drawing.',
  },
  iconName: "speech bubble", // the icon's accessible name
}
// The FAQ's sheep, under "What is the electric sheep?": a public page, so plain text only
export const FAQ_SHEEP =
  "like this, tada! on your dreams and symbols pages i hang out on a card, and when you click its speech bubble button my interpretation appears in a bubble just like this one. (this one is hardcoded, no AI was asked. i only speak when spoken to.)"
// The home page's sheep (logged out, a public page): it says the site's numbers, and its footer
// introduces it. It does not say it is an AI, on purpose (maintainer, 2026-12-06): a new visitor
// should not take the journal for another AI app; Settings, the FAQ and the legal pages say it.
export const LANDING_SHEEP_SIGNATURE = "i'm the electric sheep, a dream oracle, your assistant"
// The other public pages' sheep follow the home page's: plain text, no link, nothing about the
// visitor, and no word about AI. Under the "Support us on Patreon" card of the blog (the post
// itself dreams of the site turning lucid and paying its own hosting):
export const BLOG_PATREON_SHEEP =
  "psst: this whole meadow is one shepherd's pet project. it is free forever, and every server bill comes out of that shepherd's own pocket. the post above dreams of the day the site turns lucid and pays its own hosting. i'm working on it. until then, a few coins on Patreon keep the meadow dreaming."
// The privacy policy's, between "Contact" and "The Fun Stuff": only the part above is the policy
export const PRIVACY_SHEEP =
  "the official privacy policy ends here. what follows is just a fun interpretation of it, the human version: it does not change a word above."
// The terms', under the last card
export const TERMS_SHEEP =
  "and that's the end of the terms. there is no fun version of these: i offered to write one, and the lawyers are still reading my offer. (the privacy policy has one.)"
// The Settings page's sheep, under the electric sheep card (a preview, hardcoded)
export const SETTINGS_SHEEP = {
  off: "tick the box and it will look like this: i hang out on one of your dreams, you click its speech bubble button, and my interpretation appears right under the card. (only a preview, no AI was asked.)",
  on: "this is how it looks: i hang out on one of your dreams, you click its speech bubble button, and my interpretation appears right under the card. (only a preview, no AI was asked.)",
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
// from what is in view (with plenty of dreams, one of plentyLines at random), then a Settings tip
// while a stats setting is off
export const STATS_COPY = {
  noneFiltered:
    "nothing matches these filters, so the charts have nothing to chew on. loosen one or two and i will have something to look at.",
  noneInRange:
    "no dreams in this range. the charts are as empty as a meadow at noon. try a wider range, or all of them.",
  noneAtAll:
    "no dreams yet, so nothing to chart. log a few and these charts will wake up, i promise.",
  fewFiltered:
    "only a handful of dreams match, the charts are still yawning. loosen the filters for a fuller picture.",
  fewNarrow:
    "a narrow window with only a few dreams in it. try month or all: patterns need room to graze.",
  few: "the charts get more colourful with every dream you log. a dozen or so and patterns start to show.",
  some: "patterns are starting to show. keep logging and watch the symbol bubbles grow.",
  plenty: [
    "plenty to chew on. the biggest bubble is the symbol your nights keep coming back to.",
    "a good harvest. the mood line says how your nights felt, the type pie how lucid they were.",
    "a well-fed chart. remember: patterns, not prophecies. your intuition does the interpreting.",
  ],
  // with plenty of dreams in view the sheep says a plenty line or one of these, at random: a new
  // one on every visit, and whenever plenty comes back after a thinner stretch
  didYouKnow: [
    "did you know the symbols chart has a custom only box? tick it and only the symbols you made yourself are left to bubble.",
    "did you know you can chart any stretch of nights? pick from–to among the range buttons, then the first and the last day.",
    "did you know you can star a dream? search can then find your favorites in one go.",
    "did you know the search box up top looks through every dream you ever logged, whatever range this page shows?",
    "did you know Settings can turn your dreams, symbols and these charts into a PDF, ready to print?",
    "did you know the dreams calendar has a tab on each side? they jump to the previous or the next day with a dream.",
    "did you know a symbol can carry your own drawing? make one on the symbols page and attach the picture.",
    "did you know you can add dreamingsheep to your home screen and log a dream even without a connection?",
  ],
  // only while advanced charting is on: the button is not there otherwise
  didYouKnowAdvancedCharting:
    "did you know View as list, just below, shows the very dreams behind these charts?",
  // only while bedtime tracking is on: the sleep chart is not there otherwise
  didYouKnowSleepTracking:
    "did you know the sleep chart has a smooth box? tick it and your nights become one flowing line.",
  // the tip is rendered as before + a link to Settings + after
  tipAdvancedCharting: {
    before: "psst: switch on advanced charting in ",
    after:
      " and this page grows filters: pick a mood, a symbol or a dream type and every chart redraws for those dreams only.",
  },
  tipSleepTracking: {
    before: "psst: switch on bedtime tracking in ",
    after: " and a sleep chart joins these, up top: when you fell asleep, when you woke up.",
  },
}
