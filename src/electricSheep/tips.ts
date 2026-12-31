import { Routes, type RouteUrlObject } from "src/routes"

// The electric sheep's tips: a small product tour, for everyone who is logged in. Hardcoded text,
// nothing of the AI in it, nothing sent anywhere. A tip is about the whole journal, not the page
// it shows on, and may link to another page or to a card of one (`?id=`, src/core/cardLink.ts).
//
// The copy lives here, with the pool, so it is edited in one place. Rules it keeps (tips.test.ts):
// - a tip about a blog post links to its card on the blog index, never to the article;
// - the home screen has several tips, so it comes up more often: it is the journal's answer to
//   the app stores. Each says one true thing. The claim is "no app store, nothing installed, no
//   permissions", never "nothing is collected" or "no tracking": the Privacy Policy says what is;
// - an invitation to switch something on shows only while it is off, and a tip about a control
//   only while that control is there;
// - whatever the sheep says is written as plain English sentences: a capital first letter, "I",
//   a full stop (maintainer, 2026-12-11; the rest of the site keeps its lowercase "i");
// - a thing the journal has an icon for is shown with that icon, the very one the page uses
//   (maintainer, 2026-12-11): the tag of a symbol of one's own, a few of the built-in ones, the
//   favorite's star, the faces, batteries and suns of a dream's footer, the home screen's device.

// A glyph of the site's icon font (`lucidicon-<name>`, src/styles/fonts.css): decoration, right
// after the word it belongs to, and not read out (the word is there)
export const TIP_GLYPHS = [
  "device", // the home screen
  "tag", // a symbol of one's own
  "tags", // a dream's symbols
  "star-full", // a favorite
  "smiley-smiley", // mood
  "eye", // type
  "batteryfull", // recall
  "sun", // time of day
  "sunset", // evening
  "starry-night", // bedtime, and the night of a dream's time of day
  "pencil", // a card's edit button
  "trash", // a delete button
  // built-in symbols
  "dracula",
  "unicorn",
  "scream", // nightmare
  "alien",
  "zombie",
  "c-3po", // replicants/AI
  "superhero", // flying
] as const
export type TipGlyph = typeof TIP_GLYPHS[number]

// One line of the sheep's own, in parts: a tip, the welcome, what a card of Settings is for
export type TipPart =
  | string
  | { link: string; href: RouteUrlObject } // a link inside the sentence
  | { icon: "speech bubble" } // the card button's own icon, in place of its name
  | { glyph: TipGlyph }
export type Tip = readonly TipPart[]

export interface TipContext {
  optedIn: boolean // the electric sheep is switched on
  advancedCharting: boolean
  trackSleepingTime: boolean
}

export const glyph = (name: TipGlyph): TipPart => ({ glyph: name })
const settings = (card: string, link = "Settings"): TipPart => ({
  link,
  href: Routes.SettingsPage({ id: card }),
})
const post = (slug: string, link: string): TipPart => ({
  link,
  href: Routes.BlogPage({ id: slug }),
})
const HOME_SCREEN_POST = "use-case-two-add-to-home-screen"
const OFFLINE_POST = "use-case-four-dreaming-offline"
const DICTATION_POST = "use-case-six-tell-it-to-the-mic"
const BUBBLE: TipPart = { icon: "speech bubble" }
// a few of the built-in symbols, the ones that make people smile
export const BUILT_IN_GLYPHS: TipPart[] = [
  glyph("dracula"),
  glyph("unicorn"),
  glyph("scream"),
  glyph("alien"),
  glyph("zombie"),
  glyph("c-3po"),
]

const ALWAYS: Tip[] = [
  [
    "Did you know the symbols chart has a custom only checkbox? Tick it and only the symbols you made yourself",
    glyph("tag"),
    " are left to bubble.",
  ],
  [
    "Did you know you can chart any stretch of nights? Pick from–to among the range buttons, then the first and the last day.",
  ],
  [
    "Did you know you can star",
    glyph("star-full"),
    " a dream? Search can then find your favorites in one go.",
  ],
  [
    "Did you know ",
    settings("your-data"),
    " can turn your dreams, symbols and charts into a PDF, ready to print?",
  ],
  [
    "Did you know the dreams calendar has a tab on each side? They jump to the previous or the next day with a dream.",
  ],
  ["Did you know the dreams calendar tints the days that have a dream?"],
  [
    "Did you know a symbol can carry your own drawing 🖼️? Make one on the symbols page and attach the picture.",
  ],
  [
    "Did you know you can make a symbol",
    glyph("tag"),
    " while writing a dream? Type a new name into the symbols box.",
  ],
  [
    "Did you know the built-in symbols",
    ...BUILT_IN_GLYPHS,
    " can be switched off one by one? ",
    settings("symbols"),
    " has the whole list.",
  ],
  [
    "Did you know search has filters? Mood",
    glyph("smiley-smiley"),
    ", type",
    glyph("eye"),
    ", recall",
    glyph("batteryfull"),
    ", time of day",
    glyph("sun"),
    ", a range of days and your symbols",
    glyph("tags"),
    ", in any mix.",
  ],
  // two cards of Settings (Your data, Account): a link to the page, not to one of them. On
  // Settings the sheep says what the linked card is for, so a link names a card only where the
  // tip is about that one card
  [
    "Did you know you can take everything with you, or delete it all? Both are in ",
    { link: "Settings", href: Routes.SettingsPage() },
    ".",
  ],
  // the home screen, four ways
  [
    "Did you know you can add dreamingsheep to your home screen",
    glyph("device"),
    " and log a dream even without a connection? ",
    post(OFFLINE_POST, "Read more on the blog"),
    ".",
  ],
  [
    "Did you know dreamingsheep can sit on your home screen",
    glyph("device"),
    " like an app? No app store, nothing to install, no permissions to grant. ",
    post(HOME_SCREEN_POST, "Here is how"),
    ".",
  ],
  [
    "Did you know that on your home screen",
    glyph("device"),
    " I still work without a connection? A dream written offline is sent when you are back. ",
    post(OFFLINE_POST, "More on the blog"),
    ".",
  ],
  [
    "Did you know an app wants your contacts, your location and your photos, and a home screen",
    glyph("device"),
    " shortcut wants none of them? ",
    post(HOME_SCREEN_POST, "Add me to yours"),
    ".",
  ],
  // dictating a dream, two ways (maintainer, 2026-12-30). The microphone is the phone
  // keyboard's, not ours: the tips say so, and promise nothing about how well it listens
  [
    "Did you know you can tell me a dream instead of typing it? Tap the microphone 🎤 on your phone's keyboard and talk, eyes closed. ",
    post(DICTATION_POST, "More on the blog"),
    ".",
  ],
  [
    "Did you know your phone's keyboard has a microphone that types what you say? Handy when your eyes refuse to open. If it is not there, look in the keyboard's settings: it is your phone's feature, not mine. ",
    post(DICTATION_POST, "Read more on the blog"),
    ".",
  ],
]

// A dream has one mood, one type, one time of day; a filter takes several of each (maintainer,
// 2026-12-19: "the filters are multiple choice on the search and stats pages"). Search has those
// filters for everyone, Stats only with advanced charting: the tip names the pages that have them
const multipleChoice = (pages: string): Tip => [
  `Did you know that the filters are multiple choice on the ${pages}? A dream has one time of day, but you can look for evening`,
  glyph("sunset"),
  " and night",
  glyph("starry-night"),
  " dreams at once.",
]
const ADVANCED_CHARTING_ON: Tip[] = [
  [
    "Did you know View as list, on the ",
    { link: "Stats page", href: Routes.StatsPage() },
    ", shows the very dreams behind the charts?",
  ],
  ["Did you know a search can become charts? View stats, on the search page, keeps your filters."],
  multipleChoice("search and stats pages"),
  // the checkbox of the dreams, mood and recall cards (v6.4.0), there with advanced charting only
  [
    "Did you know the dreams, mood and recall charts have a calendar checkbox? Tick it and every day becomes a little square.",
  ],
]
const ADVANCED_CHARTING_OFF: Tip[] = [
  [
    "Psst: switch on advanced charting in ",
    settings("advanced-charting"),
    " to filter the charts and look for specific patterns.",
  ],
  multipleChoice("search page"),
]
const SLEEP_TRACKING_ON: Tip[] = [
  [
    "Did you know the sleep chart has a smooth checkbox? Tick it and your nights become one flowing line.",
  ],
]
const SLEEP_TRACKING_OFF: Tip[] = [
  [
    "Psst: switch on bedtime",
    glyph("starry-night"),
    " tracking in ",
    settings("bedtime"),
    " and a sleep chart (bedtime/wake-up time) joins your stats.",
  ],
]
// opted in: the button is on the cards, so the tips may point at it. It brings the sheep to its
// card; the interpretation is the link in the bubble then, and the tips name both
const OPTED_IN: Tip[] = [
  [
    "Psst: did you know that I can interpret your dreams? Click the ",
    BUBBLE,
    " on a dream to bring me over, then interpret this dream in my bubble, and I will tell you the future.",
  ],
  [
    "Psst: I interpret your own symbols",
    glyph("tag"),
    " too. Click the ",
    BUBBLE,
    " on one of them, then interpret this symbol, and I will read the dreams that carry it and tell you your fortune.",
  ],
  [
    "Psst: click the ",
    BUBBLE,
    " on a dream or a symbol and I come over to it: whatever you type to me then is about that card.",
  ],
  [
    "Psst: you can type to me in the box below. Ask where something is in your journal, or for your flying",
    glyph("superhero"),
    " dreams of last month, and I will answer with links that take you there.",
  ],
]
// not opted in: the invitation, never a line that is always there. Like the home screen it comes
// several ways, so it comes up about one tap in five (round 1 of the persona run, 2026-12-12: 19
// taps without it; maintainer: "prioritize it with various permutations … only while opted out").
// Each one is opt-in and 18+ with its reason.
const AGE = "opt-in, 18+ because of the AI provider's safeguards"
const NOT_OPTED_IN: Tip[] = [
  [
    "Psst: I am the electric sheep, your dream copilot: an AI that interprets a dream or one of your symbols",
    glyph("tag"),
    ` and answers your questions. I am asleep for now: wake me up in `,
    settings("electric-sheep"),
    ` (${AGE}, see the `,
    { link: "Privacy policy", href: Routes.PrivacyPolicyPage() },
    ").",
  ],
  [
    "Psst: I can do more than tips. Wake me up in ",
    settings("electric-sheep"),
    ` and a box to type in appears in my bubble, on every page: ask me where something is in your journal (${AGE}).`,
  ],
  [
    "Psst: ask me which symbols",
    glyph("tags"),
    " a dream is missing, or what your Mondays have in common. I am asleep for now: wake me up in ",
    settings("electric-sheep"),
    ` (${AGE}).`,
  ],
  [
    "Psst: under the wool I am an AI, a dream copilot, not an oracle. I sleep until you switch me on in ",
    settings("electric-sheep"),
    ` (${AGE}).`,
  ],
  // the fifth way (2026-12-30): two tips about dictating joined the pool, and four invitations
  // among 24 tips were no longer one tap in five
  [
    "Psst: ask me how many flying",
    glyph("superhero"),
    " dreams you had last month, and I will answer with links that take you there. I am asleep for now: wake me up in ",
    settings("electric-sheep"),
    ` (${AGE}).`,
  ],
]

export function tipPool({ optedIn, advancedCharting, trackSleepingTime }: TipContext): Tip[] {
  return [
    ...ALWAYS,
    ...(advancedCharting ? ADVANCED_CHARTING_ON : ADVANCED_CHARTING_OFF),
    ...(trackSleepingTime ? SLEEP_TRACKING_ON : SLEEP_TRACKING_OFF),
    ...(optedIn ? OPTED_IN : NOT_OPTED_IN),
  ]
}

// One of the pool at random (random in [0, 1), Math.random's), never the one shown just before
// while there is another
export function nextTip<T>(pool: readonly T[], previous: T | null, random: number): T {
  const others = pool.length > 1 ? pool.filter((tip) => tip !== previous) : pool
  return others[Math.min(Math.floor(random * others.length), others.length - 1)]!
}

// What a line reads as: its links by their words, the card button's icon by its name. A glyph is
// not read: it stands right after the word it belongs to.
export function tipText(tip: Tip): string {
  return tip
    .map((part) =>
      typeof part === "string" ? part : "link" in part ? part.link : "icon" in part ? part.icon : ""
    )
    .join("")
}

// Where a tip's links lead, in order
export function tipLinks(tip: Tip): RouteUrlObject[] {
  return tip.flatMap((part) => (typeof part !== "string" && "link" in part ? [part.href] : []))
}

// The tip that goes along to the page its own link leads to (maintainer, 2026-12-11: "for every
// page jump show the last tip which lead there"): the sheep of that page says it as its first
// tip, where it would have picked a new one (after the spot's own line, where it has one). It is
// that page's only: on any other it is nobody's.
export interface CarriedTip {
  tip: Tip
  to: string // the pathname its link leads to
}
export function carriedTo(carried: CarriedTip | null, pathname: string): Tip | null {
  return carried && carried.to === pathname ? carried.tip : null
}
