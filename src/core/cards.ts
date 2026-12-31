// The linkable cards of the hand-written pages: every card of the FAQ, the Privacy Policy, the
// Terms of Service and Settings, by page and slug. A card is linked as `/<page>?id=<slug>`
// (`src/core/cardLink.ts`). The pages take their slugs from here, and `cards.test.ts` fails when a
// page and this list name different cards.
//
// A slug is an address: once released it does not change, whatever happens to the card's title.
// `about` is one sentence on what the card answers: the electric sheep's index of the cards, so it
// says what is there and no more; it changes in the same commit as the card's text. Of the FAQ,
// the Privacy Policy and the Terms of Service the sheep has the whole text too, read from the
// page itself (src/electricSheep/siteText.ts); of Settings, the line it says under each card.
//
// Blog posts are not listed: their cards on the blog index are linked by the post's own slug.

export type CardPage = "faq" | "privacy-policy" | "terms-of-service" | "settings"

export interface SiteCard {
  page: CardPage
  id: string
  title: string
  about: string
}

const faq = (id: string, title: string, about: string): SiteCard => ({
  page: "faq",
  id,
  title,
  about,
})
const privacy = (id: string, title: string, about: string): SiteCard => ({
  page: "privacy-policy",
  id,
  title,
  about,
})
const terms = (id: string, title: string, about: string): SiteCard => ({
  page: "terms-of-service",
  id,
  title,
  about,
})
const settings = (id: string, title: string, about: string): SiteCard => ({
  page: "settings",
  id,
  title,
  about,
})

export const SITE_CARDS: readonly SiteCard[] = [
  faq("who", "Who?", "What dreamingsheep is: an assistant that keeps track of your dreams."),
  faq(
    "what",
    "What?",
    "That it is an online dream journal for logging dreams and finding patterns."
  ),
  faq("where", "Where?", "That it runs in the web browser, on any device."),
  faq("when", "When?", "When to write a dream down: right after waking, while it is fresh."),
  faq("why", "Why?", "Why keep a dream journal: that is left to you."),
  faq("how", "How?", "How to start: sign up."),
  faq(
    "free",
    "Is it really free?",
    "That it is free forever: no ads, no paid tiers, no paid AI; hosting paid by the maintainer, Patreon for whoever wants to chip in."
  ),
  faq(
    "source-code",
    "Can i see the source code?",
    "That the source code is public on GitHub, source available: anyone can read it and send a pull request, only dreamingsheep.net runs it publicly."
  ),
  faq(
    "new-dream",
    "How do i write down a dream?",
    "How to write a dream down: New dream on the Dreams page, More for time, mood, recall, type and symbols, the star for a favorite."
  ),
  faq(
    "symbols",
    "What are symbols?",
    "What symbols are: tags with icons for what recurs in dreams, built-in or made on the Symbols page."
  ),
  faq(
    "built-in-symbols",
    "Can i hide the built-in symbols i never use?",
    "How to hide built-in symbols: untick them in Settings, Predefined symbols."
  ),
  faq(
    "images",
    "Can i attach images to dreams?",
    "How to attach a picture: make a custom symbol and give it your own drawing or image."
  ),
  faq(
    "missing-symbol-or-type",
    "What if a symbol or dream type is missing?",
    "What to do when a symbol or a dream type is missing: make a custom symbol and filter by it in Search and Stats."
  ),
  faq(
    "search",
    "How do i find an old dream?",
    "How to find a dream: Search by words, and its Filters for symbol, favorite, time, mood, recall, type and range."
  ),
  faq(
    "patterns",
    "How do i analyze my dream patterns?",
    "How to analyse dream patterns: the Stats page's charts over any range (as calendars too, with advanced charting), use case three, and asking the electric sheep what recurs."
  ),
  faq(
    "advanced-charting",
    "What is advanced charting?",
    "What advanced charting is: a Settings switch that gives Stats the filters of Search and calendar views of the dreams, mood and recall charts."
  ),
  faq(
    "sleep",
    "Can i track my sleep?",
    "How to track sleep: switch on Bedtime/Wake-up time in Settings, fill them in on the Dreams page, see the sleep chart on Stats."
  ),
  faq(
    "phone",
    "How can i use dreamingsheep on my phone?",
    "How to use it on a phone: there is no app, add it to your home screen."
  ),
  faq(
    "offline",
    "Does it work offline?",
    "How it works offline: after one online login on the device, read the days opened before and write new dreams that sync later; the rest needs a connection."
  ),
  faq(
    "dictation",
    "Can i dictate a dream instead of typing it?",
    "That a dream can be dictated: the microphone of the phone's keyboard types what is said; a feature of the phone, not of the site, found in the phone's keyboard settings."
  ),
  faq(
    "who-can-read-my-dreams",
    "Who can read my dreams?",
    "Who can read your dreams: only you; the opt-in exception is the electric sheep's AI, sent anything in the journal when asked, never the email or username: it has no idea whose they are."
  ),
  faq(
    "who-can-see-my-symbols",
    "Can someone see the symbols I created?",
    "That nobody else sees the symbols you create; with the electric sheep switched on they can be sent to its AI with the journal when asked, and it has no idea whose they are."
  ),
  faq(
    "public-stats",
    "What about the stats about unicorns on the landing page. Aren't those public?",
    "What the home page's public numbers are: anonymous totals and the most used built-in symbols, never your own."
  ),
  faq(
    "export",
    "Can i export my dream journal?",
    "How to export the journal: download your dreams, symbols and stats as a PDF from Settings."
  ),
  faq(
    "delete-account",
    "How do i delete my account?",
    "How to delete the account: Settings, Account; data removed at once, from the device too, backups overwritten within 90 days."
  ),
  faq(
    "electric-sheep",
    "What is the electric sheep?",
    "The electric sheep: an opt-in AI dream copilot for dreams, symbols and questions; why 18 or older (its AI provider's safeguards); tips for everyone logged in."
  ),
  faq(
    "electric-sheep-ask",
    "How do i ask the electric sheep about a dream?",
    "How to ask the electric sheep: a card's speech bubble button brings it, then its interpret link or a typed question; the only two that send, each with a daily limit."
  ),
  faq(
    "electric-sheep-sends",
    "What does the electric sheep send, and to whom?",
    "What the electric sheep sends: anything in the journal to the AI provider when asked, never the email or username, so it has no idea whose it is; details in the Privacy Policy."
  ),
  faq(
    "electric-sheep-memory",
    "Does the electric sheep remember our chats?",
    "That nothing of a conversation is stored on the server: it lives in the browser tab, forgotten on another page, a closed tab or logout."
  ),
  faq(
    "use-cases",
    "Where can i learn more about various use cases?",
    "Where the use cases are explained: on the blog, and in the electric sheep's tips once logged in (a click on the sheep: the next tip)."
  ),

  privacy(
    "data-we-collect",
    "Data We Collect",
    "What is collected: email, password hash, optional username, the dream journal, anonymous analytics (pages and a few steps, never their content); electric sheep conversations are not stored."
  ),
  privacy("why-we-collect-it", "Why We Collect It", "Why each kind of data is collected."),
  privacy(
    "legal-basis",
    "Legal Basis (GDPR)",
    "The GDPR legal bases: contract, legitimate interest, and the all-or-nothing consent for the electric sheep, how to withdraw it and why its box was unticked for everyone in December 2026."
  ),
  privacy(
    "data-retention",
    "Data Retention",
    "How long data is kept, what happens when you delete your account, how long backups last, and that the electric sheep keeps its conversation in your browser tab only."
  ),
  privacy(
    "your-rights",
    "Your Rights",
    "Your rights over your data: access, correction, deletion, portability and objection, and where to use them."
  ),
  privacy(
    "third-party-services",
    "Third-Party Services",
    "Which outside services receive data and what each gets: for the electric sheep's AI provider, the full list of what asking for an interpretation and a typed message send, and what is never sent."
  ),
  privacy(
    "international-transfers",
    "International Transfers",
    "That some data is processed in the United States, and under what protection."
  ),
  privacy(
    "cookies",
    "Cookies",
    "Which cookies and browser storage are used, the offline copy of the journal and the electric sheep's conversation included."
  ),
  privacy(
    "security",
    "Security",
    "How your data is protected, and what to mind on a shared device."
  ),
  privacy("contact", "Contact", "Where to send privacy questions."),
  privacy(
    "the-fun-stuff",
    "The Fun Stuff",
    "The privacy policy once more, in the sheep's own words."
  ),

  terms(
    "what-is-dreamingsheep",
    "1. What is dreamingsheep?",
    "What dreamingsheep is, who makes it, and that it is free, as-is and for personal use."
  ),
  terms(
    "acceptance",
    "2. Acceptance of Terms",
    "That using the site means accepting these terms and the privacy policy."
  ),
  terms(
    "user-accounts",
    "3. User Accounts",
    "The rules for accounts: a valid email, a minimum age, one account per person."
  ),
  terms(
    "your-content",
    "4. Your Content",
    "That your dreams and symbols stay yours, and the little the site may do with them."
  ),
  terms("acceptable-use", "5. Acceptable Use", "What is not allowed on the site."),
  terms(
    "service-availability",
    "6. Service Availability",
    "That the service comes without guarantees, the electric sheep and its daily limits included."
  ),
  terms(
    "limitation-of-liability",
    "7. Limitation of Liability",
    "The limits of liability, and that this is no substitute for professional help."
  ),
  terms(
    "account-termination",
    "8. Account Termination",
    "How an account ends: by you, for breaking the terms, after long inactivity, or as a sign-up that was never confirmed."
  ),
  terms("changes", "9. Changes to Terms", "How changes to the terms are announced."),
  terms("contact", "10. Contact", "Where to send questions about the terms."),

  settings("user", "Account", "Your email and username, and deleting your account."),
  settings("change-password", "Change password", "Changing your password."),
  settings(
    "symbols",
    "Predefined symbols",
    "Which of the built-in symbols are switched on for you."
  ),
  settings(
    "bedtime",
    "Bedtime/Wake-up time",
    "Switching bedtime and wake-up time tracking on or off, for a sleep chart on the Stats page."
  ),
  settings(
    "advanced-charting",
    "Advanced charting",
    "Switching advanced charting on or off: Stats charts that follow your filters."
  ),
  settings(
    "electric-sheep",
    "Electric sheep",
    "Switching the electric sheep, your dream copilot, on or off: its box is the all-or-nothing consent that anything in the journal can be sent when an interpretation is asked for or a message is typed."
  ),
  settings("your-data", "Your data", "Downloading your dreams, symbols and stats as a PDF."),
]

export function cardsOf(page: CardPage): SiteCard[] {
  return SITE_CARDS.filter((card) => card.page === page)
}

// tells the cards of one page by their slugs (the sheep's usual spot on a page: LinkedCard)
export function isCardOf(page: CardPage): (id: string) => boolean {
  return (id) => !!findCard(page, id)
}

export function findCard(page: CardPage, id: string): SiteCard | undefined {
  return SITE_CARDS.find((card) => card.page === page && card.id === id)
}
