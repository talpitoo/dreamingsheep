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
//   only while that control is there.

export type TipPart =
  | string
  | { link: string; href: RouteUrlObject } // a link inside the sentence
  | { icon: "speech bubble" } // the card button's own icon, shown inline
export type Tip = readonly TipPart[]

export interface TipContext {
  optedIn: boolean // the electric sheep is switched on
  advancedCharting: boolean
  trackSleepingTime: boolean
}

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

const ALWAYS: Tip[] = [
  [
    "did you know the symbols chart has a custom only checkbox? tick it and only the symbols you made yourself are left to bubble.",
  ],
  [
    "did you know you can chart any stretch of nights? pick from–to among the range buttons, then the first and the last day.",
  ],
  ["did you know you can star a dream? search can then find your favorites in one go."],
  [
    "did you know ",
    settings("your-data"),
    " can turn your dreams, symbols and charts into a PDF, ready to print?",
  ],
  [
    "did you know the dreams calendar has a tab on each side? they jump to the previous or the next day with a dream.",
  ],
  ["did you know the dreams calendar tints the days that have a dream?"],
  [
    "did you know a symbol can carry your own drawing? make one on the symbols page and attach the picture.",
  ],
  [
    "did you know you can make a symbol while writing a dream? type a new name into the symbols box.",
  ],
  [
    "did you know the built-in symbols can be switched off one by one? ",
    settings("symbols"),
    " has the whole list.",
  ],
  [
    "did you know search has filters? mood, type, recall, time of day, a range of days and your symbols, in any mix.",
  ],
  // two cards of Settings (Your data, Account): a link to the page, not to one of them. On
  // Settings the sheep says what the linked card is for, so a link names a card only where the
  // tip is about that one card
  [
    "did you know you can take everything with you, or delete it all? both are in ",
    { link: "Settings", href: Routes.SettingsPage() },
    ".",
  ],
  // the home screen, four ways
  [
    "did you know you can add dreamingsheep to your home screen and log a dream even without a connection? ",
    post(OFFLINE_POST, "read more on the blog"),
    ".",
  ],
  [
    "did you know dreamingsheep can sit on your home screen like an app? no app store, nothing to install, no permissions to grant. ",
    post(HOME_SCREEN_POST, "here is how"),
    ".",
  ],
  [
    "did you know that on your home screen i still work without a connection? a dream written offline is sent when you are back. ",
    post(OFFLINE_POST, "more on the blog"),
    ".",
  ],
  [
    "did you know an app wants your contacts, your location and your photos, and a home screen shortcut wants none of them? ",
    post(HOME_SCREEN_POST, "add me to yours"),
    ".",
  ],
]

const ADVANCED_CHARTING_ON: Tip[] = [
  [
    "did you know View as list, on the ",
    { link: "Stats page", href: Routes.StatsPage() },
    ", shows the very dreams behind the charts?",
  ],
  ["did you know a search can become charts? View stats, on the search page, keeps your filters."],
]
const ADVANCED_CHARTING_OFF: Tip[] = [
  [
    "psst: switch on advanced charting in ",
    settings("advanced-charting"),
    " to filter the charts and look for specific patterns.",
  ],
]
const SLEEP_TRACKING_ON: Tip[] = [
  [
    "did you know the sleep chart has a smooth checkbox? tick it and your nights become one flowing line.",
  ],
]
const SLEEP_TRACKING_OFF: Tip[] = [
  [
    "psst: switch on bedtime tracking in ",
    settings("bedtime"),
    " and a sleep chart (bedtime/wake-up time) joins your stats.",
  ],
]
// opted in: the button is on the cards, so the tips may point at it. It brings the sheep to its
// card; the interpretation is the link in the bubble then, and the tips name both
const OPTED_IN: Tip[] = [
  [
    "psst: did you know that i can interpret your dreams? click the ",
    { icon: "speech bubble" },
    " on a dream to bring me over, then interpret this dream in my bubble, and i will tell you the future.",
  ],
  [
    "psst: i interpret your own symbols too. click the ",
    { icon: "speech bubble" },
    " on one of them, then interpret this symbol, and i will read the dreams that carry it and tell you your fortune.",
  ],
  [
    "psst: click the ",
    { icon: "speech bubble" },
    " on a dream or a symbol and i come over to it: whatever you type to me then is about that card.",
  ],
  [
    "psst: you can type to me in the box below. ask where something is in your journal, or for your flying dreams of last month, and i will answer with links that take you there.",
  ],
]
// not opted in: one invitation among the other tips, never a line that is always there
const NOT_OPTED_IN: Tip[] = [
  [
    "psst: i am the electric sheep, your dream copilot: an AI that interprets a dream or one of your symbols and answers what you type to it. i am asleep for now: wake me up in ",
    settings("electric-sheep"),
    " (opt-in, 18+, see the ",
    { link: "Privacy Policy", href: Routes.PrivacyPolicyPage() },
    ").",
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

// What a tip reads as: its links by their words, the icon by its name
export function tipText(tip: Tip): string {
  return tip
    .map((part) => (typeof part === "string" ? part : "link" in part ? part.link : part.icon))
    .join("")
}

// Where a tip's links lead, in order
export function tipLinks(tip: Tip): RouteUrlObject[] {
  return tip.flatMap((part) => (typeof part !== "string" && "link" in part ? [part.href] : []))
}
