import type { ReadingPartial, SheepSilence } from "./interpretation"

export const SETTINGS_LABEL =
  "Opt-in for the electric sheep, an AI that reads a dream or one of your own symbols when you ask it to. " +
  "By ticking this you confirm that you are 18 or older and agree that what you ask it to read is sent to " +
  "Anthropic's Claude: for a dream its title, text, date, time of day, mood, type, recall and symbol names; " +
  "for a symbol its name, your note on it and excerpts of the dreams tagged with it. Never your email or username. " +
  "The interpretation is saved next to the dream or symbol."

export const SILENCE_COPY: Record<SheepSilence, string> = {
  thin: "that is barely a yawn of a dream. give me a few more lines, the odd details especially, and i will chew on it properly.",
  limit:
    "that was my last interpretation for today. even electric sheep run out of battery. plug me in overnight and ask again tomorrow.",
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
export const PARTIAL_COPY = {
  dreamCut:
    "psst: this dream was longer than my attention span. i read the first part and dozed off before the end, so the interpretation only covers what i stayed awake for.",
  symbolCut: "psst: some of these dreams were long, so i only read how they begin.",
  symbolSkipped: (skipped: number) =>
    `psst: this symbol lives in more dreams than i can chew at once. i read the most recent ones and left the older ${skipped} in the meadow.`,
  symbolBoth: (skipped: number) =>
    `psst: this symbol lives in more dreams than i can chew at once. i read the most recent ones, only the beginnings of the long ones, and left the older ${skipped} in the meadow.`,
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
export const BUBBLE_CAPTION = "written by the electric sheep, an AI · a mirror, not advice"
export const BUTTON_LABELS = {
  ask: "ask the electric sheep",
  asking: "the electric sheep is interpreting",
  show: "show the electric sheep's interpretation",
  hide: "hide the electric sheep's interpretation",
  forget: "forget this interpretation",
}
export const DIALOG = { title: "The electric sheep says", forget: "Forget", close: "Close" }
export const FORGET_DIALOG = {
  title: "Forget this interpretation?",
  message:
    "The electric sheep's interpretation will be gone for good. You can ask for a new one, which will not be the same.",
  button: "Forget",
}
export const EXPORT_LABEL = "the electric sheep (AI):"
