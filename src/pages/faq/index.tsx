import Link from "next/link"
import PageTitle from "src/core/components/PageTitle"
import Image from "next/image"
import { AppPage as BlitzPage } from "src/core/types"
import { Routes } from "src/routes"
import { Fragment, Suspense } from "react"
import Layout from "src/core/layouts/Layout"
import { CardContent, CardHeader, Container, Grid, Typography, Button } from "@mui/material"
import { isCardOf } from "src/core/cards"
import { LinkedCard } from "src/core/components/LinkedCard"
import { CardFilterBox, CardFilterEmpty, CardFilterProvider } from "src/core/components/CardFilter"
import YouTubeVideo from "src/core/components/YouTubeVideo"
import { LinkWhenLoggedIn } from "src/core/components/LinkWhenLoggedIn"
import sheepFaq from "public/assets/sheep-faq.png"
import ogCoverImageFaq from "public/assets/cover1200x630-faq.jpg"
import titleFaq from "public/assets/title-faq.png"
import logoLanding from "public/assets/logo-dreamingsheep-landing.png"
import slideDevicesScatter from "public/assets/landing/slide-devices-scatter.png"
import sheepFalseAwakening from "public/assets/sheep-false-awakening.png"
import faqNewDream from "public/assets/faq/faq-new-dream.jpg"
import faqSymbols from "public/assets/faq/faq-symbols.png"
import faqBuiltInSymbols from "public/assets/faq/faq-built-in-symbols.jpg"
import faqImages from "public/assets/faq/faq-images.jpg"
import faqMissingSymbol from "public/assets/faq/faq-missing-symbol.jpg"
import faqSearch from "public/assets/faq/faq-search.jpg"
import faqPatterns from "public/assets/faq/faq-patterns.jpg"
import faqAdvancedCharting from "public/assets/faq/faq-advanced-charting.jpg"
import faqSleep from "public/assets/faq/faq-sleep.jpg"
import faqExport from "public/assets/faq/faq-export.jpg"
import faqDeleteAccount from "public/assets/faq/faq-delete-account.jpg"
import faqElectricSheepAsk from "public/assets/faq/faq-electric-sheep-ask.jpg"
import sheepPrivacy from "public/assets/sheep-privacy.png"
import twinPeaksJustYouAndIPoster from "public/assets/TwinPeaks-JustYouAndI-poster.jpg"
import AuthenticationContainer from "src/core/components/AuthenticationContainer"
import SheepGridContainer from "src/core/components/SheepGridContainer"
import { FAQ_SHEEP } from "src/electricSheep/copy"
import { AroundSpeechBubble, SpeechBubbleIcon } from "src/electricSheep/components/SpeechBubbleIcon"

const FaqPage: BlitzPage = () => {
  return (
    // the box under the title hides the cards without the words typed (CardFilter): every
    // LinkedCard of the page reads its own text. The electric sheep's PAGE_NOTES names it
    <CardFilterProvider>
      <Container>
        <Suspense
          fallback={
            <SheepGridContainer
              imageComponent={
                <Image
                  src={sheepFaq}
                  alt="FAQ sheep"
                  width={384}
                  height={384}
                  className="w-full h-auto"
                />
              }
            />
          }
        >
          <AuthenticationContainer
            imageComponent={
              <Image
                src={sheepFaq}
                alt="FAQ sheep"
                width={384}
                height={384}
                className="w-full h-auto"
              />
            }
          />
        </Suspense>

        <Grid container>
          <Grid item md={2} className="grid-spacer-md-2" />
          <Grid item md={8}>
            <PageTitle image={titleFaq} text="FAQ" width={68} height={55} />
            <CardFilterBox placeholder="type to find a question..." label="find a question" />

            <LinkedCard id="who" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Who?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Dreamingsheep is your virtual assistant keeping track of your (
                  <Link href="https://en.wikipedia.org/wiki/Lucid_dream">
                    lucid <span className="lucidicon-eye"></span>
                  </Link>
                  ) dreams, or in broader terms, your altered states of consciousness{" "}
                  <span className="lucidicon-meditation"></span>
                  <span className="lucidicon-mushroom"></span>.
                </Typography>
                <Image
                  src={logoLanding}
                  alt="dreamingsheep: the name in a hand-drawn line and a blue sheep"
                  width={736}
                  height={368}
                  className="block w-full h-auto sm:-my-10"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="what" className="bg-mui-secondary-light mb-4">
              <CardHeader title="What?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  It is an{" "}
                  <strong>
                    <em>online dream journal</em>
                  </strong>{" "}
                  where you can log and analyze your dreams. Find connections in your dream patterns
                  like mood, theme, recall, sleep cycle, repeating symbols{" "}
                  <span className="lucidicon-unicorn"></span> and others.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="where" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Where?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">In your web browser on any of your devices.</Typography>
                <Image
                  src={slideDevicesScatter}
                  alt="the journal on a tablet and a phone, cards of the app around them: charts, symbols and a dream"
                  width={736}
                  height={1030}
                  className="block mt-8 sm:mx-8 w-full sm:w-[calc(100%-4rem)] h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="when" className="bg-mui-secondary-light mb-4">
              <CardHeader title="When?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Right after you awaken while your memories are fresh.
                </Typography>
                <Image
                  src={sheepFalseAwakening}
                  alt="the sheep of a false awakening"
                  width={368}
                  height={368}
                  className="block mx-auto w-full h-auto max-w-92 sm:-my-10"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="why" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Why?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  That is up to you. Dreamingsheep&apos;s favorite activity is to practice{" "}
                  <span className="lucidicon-superhero"></span> flying.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="how" className="bg-mui-secondary-light mb-4">
              <CardHeader title="How?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  <Link href={Routes.SignupPage()}>Sign up</Link> and have a good sleep. Sweet
                  dreams! <span className="lucidicon-zzz"></span>
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="free" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Is it really free?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Yes, and forever: no ads, no paid tiers, no premium sheep. The hosting is paid for
                  out of my own pocket &ldquo;for the greater good,&rdquo; and anyone who feels like
                  it can chip in. More in{" "}
                  <Link href={Routes.ArticlePageSupportUsOnPatreon()}>Support us on Patreon</Link>.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="source-code" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Can i see the source code?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Yes, it is public on{" "}
                  <Link href="https://github.com/talpitoo/dreamingsheep">GitHub</Link>. Issues and
                  pull requests are welcome. Under its source-available license, anyone can read the
                  code, but only dreamingsheep.net may run it publicly. More in{" "}
                  <Link href={Routes.ArticlePageDreamingsheepIsNowOpenSource()}>
                    dreamingsheep is now open source
                  </Link>
                  .
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="new-dream" className="bg-mui-secondary-light mb-4">
              <CardHeader title="How do i write down a dream?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  On the <LinkWhenLoggedIn href={Routes.DreamsPage()}>Dreams</LinkWhenLoggedIn> page
                  press <b>New dream</b>, give it a title and a few words, and <b>Add</b>.{" "}
                  <b>More</b> opens the rest: the time of dreaming, mood, recall, type and its
                  symbols. The star <span className="lucidicon-star-full"></span> in the title marks
                  a favorite.
                </Typography>
                <Image
                  src={faqNewDream}
                  alt="a dream's form with More open: title, text, time of dreaming, mood, recall, type and symbols, the New dream button under it"
                  width={736}
                  height={732}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="symbols" className="bg-mui-secondary-light mb-4">
              <CardHeader title="What are symbols?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Tags for what keeps showing up in your dreams, each with its little icon: flying{" "}
                  <span className="lucidicon-superhero"></span>, unicorns{" "}
                  <span className="lucidicon-unicorn"></span>, your ex. Some come built in, the rest
                  you make yourself on the{" "}
                  <LinkWhenLoggedIn href={Routes.SymbolsPage()}>Symbols</LinkWhenLoggedIn> page.
                </Typography>
                <Image
                  src={faqSymbols}
                  alt="twelve of the built-in symbols: nightmare, falling, flying, music, zombies, unicorn, dracula, mermaid, dragon, self-transforming machine elves, aliens and love"
                  width={539}
                  height={335}
                  className="block mx-auto mt-4 max-w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="built-in-symbols" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="Can i hide the built-in symbols i never use?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  Yes:{" "}
                  <LinkWhenLoggedIn href={Routes.SettingsPage({ id: "symbols" })}>
                    Settings
                  </LinkWhenLoggedIn>
                  , <b>Predefined symbols</b>. Untick the ones you never dream of, and they leave
                  your symbol pickers and the{" "}
                  <LinkWhenLoggedIn href={Routes.SymbolsPage()}>Symbols</LinkWhenLoggedIn> page.
                </Typography>
                <Image
                  src={faqBuiltInSymbols}
                  alt="the Predefined symbols card of Settings, some symbols switched on, some off"
                  width={736}
                  height={509}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="images" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Can i attach images to dreams?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Yes. Create a custom symbol <span className="lucidicon-tag"></span> and attach
                  your own drawing or image to capture the essence precisely. More in{" "}
                  <Link href={Routes.ArticlePageUseCaseOneCustomDrawing()}>
                    Use case one: Custom drawing
                  </Link>
                  .
                </Typography>
                <Image
                  src={faqImages}
                  alt="a custom symbol in edit mode, the loch ness monster, its picture an old engraving of a long-necked dragon"
                  width={736}
                  height={662}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="missing-symbol-or-type" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="What if a symbol or dream type is missing?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  Make your own. Missing the five (or six) senses among the built-in symbols? Create
                  a custom symbol for each, and you are all set. The same goes for a missing dream
                  type (or really any other category): tag your déjà vu, float-tank or insomnia
                  experiences with a custom symbol and filter by them in{" "}
                  <LinkWhenLoggedIn href={Routes.SearchPage()}>Search</LinkWhenLoggedIn> and{" "}
                  <LinkWhenLoggedIn href={Routes.StatsPage()}>Stats</LinkWhenLoggedIn>.
                </Typography>
                <Image
                  src={faqMissingSymbol}
                  alt="Create a new symbol? over a new dream's form: float-tank, typed into its symbols box"
                  width={736}
                  height={639}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="search" className="bg-mui-secondary-light mb-4">
              <CardHeader title="How do i find an old dream?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  <LinkWhenLoggedIn href={Routes.SearchPage()}>Search</LinkWhenLoggedIn> finds your
                  dreams by any word in them. Its <b>Filters</b> button narrows them down by symbol,
                  favorite, time of dreaming, mood, recall, type and time range, each filter applied
                  as you click it.
                </Typography>
                <Image
                  src={faqSearch}
                  alt="Search with its filters open: range, favorite, time of dreaming, mood, recall, type and symbols"
                  width={736}
                  height={700}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="patterns" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="How do i analyze my dream patterns?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  The <LinkWhenLoggedIn href={Routes.StatsPage()}>Stats</LinkWhenLoggedIn> page
                  charts your dreams, moods, types, recall and symbols over any time range, out of
                  the box, and with advanced charting as calendars too. Walkthrough in{" "}
                  <Link href={Routes.ArticlePageUseCaseThreeOffTheCharts()}>
                    Use case three: Off the charts
                  </Link>
                  . What it all means is left to your intuition (or ask the electric sheep what
                  recurs).
                </Typography>
                <Image
                  src={faqPatterns}
                  alt="four charts of Stats around the precognition sheep: the symbols, the dreams as a calendar, the types and the sleep"
                  width={736}
                  height={552}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="advanced-charting" className="bg-mui-secondary-light mb-4">
              <CardHeader title="What is advanced charting?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  A switch in{" "}
                  <LinkWhenLoggedIn href={Routes.SettingsPage({ id: "advanced-charting" })}>
                    Settings
                  </LinkWhenLoggedIn>{" "}
                  for criss-cross questions:{" "}
                  <LinkWhenLoggedIn href={Routes.StatsPage()}>Stats</LinkWhenLoggedIn> gets the
                  filters of <LinkWhenLoggedIn href={Routes.SearchPage()}>Search</LinkWhenLoggedIn>,
                  and every chart redraws around them. The dreams, mood and recall charts can also
                  turn into calendars, a little square for each day.
                </Typography>
                <Image
                  src={faqAdvancedCharting}
                  alt="the Advanced charting card of Settings, its box ticked"
                  width={736}
                  height={271}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="sleep" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Can i track my sleep?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Yes: switch on <b>Bedtime/Wake-up time</b> in{" "}
                  <LinkWhenLoggedIn href={Routes.SettingsPage({ id: "bedtime" })}>
                    Settings
                  </LinkWhenLoggedIn>
                  , and each day of the{" "}
                  <LinkWhenLoggedIn href={Routes.DreamsPage()}>Dreams</LinkWhenLoggedIn> page gets a
                  field for both (its <b>now</b> button saves you the typing at 3 a.m.).{" "}
                  <LinkWhenLoggedIn href={Routes.StatsPage()}>Stats</LinkWhenLoggedIn> then draws
                  your nights as a sleep chart.
                </Typography>
                <Image
                  src={faqSleep}
                  alt="the sleep chart of Stats, its smooth line between bedtime and wake-up time"
                  width={736}
                  height={361}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="phone" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="How can i use dreamingsheep on my phone?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  There is no app to download (and that is a feature). Add <em>dreamingsheep</em> to
                  your home screen <span className="lucidicon-device"></span> and it behaves just
                  like one, minus the tracking that comes with the app ecosystem. Keep your phone by
                  the pillow and record a few keywords right away while your memories are fresh.
                  Step-by-step instructions in{" "}
                  <Link href={Routes.ArticlePageUseCaseTwoAddToHomeScreen()}>
                    Use case two: Add to home screen
                  </Link>
                  .
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="offline" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Does it work offline?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Yes, once you have logged in on that device with a connection. Without one you can
                  read the days you opened before and write new dreams, which wait on the device and
                  sync when you are back; editing, Search, Stats and Settings need the real
                  database. More in{" "}
                  <Link href={Routes.ArticlePageUseCaseFourDreamingOffline()}>
                    Use case four: Dreaming offline
                  </Link>
                  .
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="dictation" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="Can i dictate a dream instead of typing it?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  Yes. Tap the microphone on your phone&apos;s keyboard and talk: the words land in
                  the dream as if you had typed them. It is a feature of your phone, not of{" "}
                  <em>dreamingsheep</em>, so if the microphone is not there, look it up in your
                  phone&apos;s keyboard settings. More in{" "}
                  <Link href={Routes.ArticlePageUseCaseSixTellItToTheMic()}>
                    Use case six: Tell it to the mic
                  </Link>
                  .
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="who-can-read-my-dreams" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Who can read my dreams?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" className="mb-4">
                  Unlike other dream journaling websites that either have a forum or allow users to
                  interpret each other&apos;s public dreams (learn more in{" "}
                  <Link href={Routes.ArticlePageTheBrainstorming()}>The brainstorming</Link>), here,
                  no one has access to your dream garden. Just you.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  One footnote, and it is opt-in: if you switch on the electric sheep in{" "}
                  <LinkWhenLoggedIn href={Routes.SettingsPage({ id: "electric-sheep" })}>
                    Settings
                  </LinkWhenLoggedIn>
                  , you agree that anything in your dream journal can be sent to our AI provider
                  when you ask the sheep something. So: no one, plus an AI that has no idea whose
                  dreams it is reading. Never your email or username (unless you sign your dreams
                  with them). The full list is in the{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link>.
                </Typography>
                <YouTubeVideo
                  id="XEn-mmFiYDs"
                  title="Just You and I – James' Song, Twin Peaks"
                  poster={twinPeaksJustYouAndIPoster}
                />
                {/* NOTE: A/B video https://www.youtube-nocookie.com/embed/UwJvuo37dMw */}
                <Typography variant="body1" className="mt-4">
                  Still don&apos;t believe us? Read more in the{" "}
                  <Link href={Routes.ArticlePagePrivacyPolicyAndTermsOfServiceUpdate()}>
                    Privacy policy and Terms of service update
                  </Link>{" "}
                  on the blog, or head straight to the{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link>.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="who-can-see-my-symbols" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="Can someone see the symbols I created?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  No one. Well, almost: if you switch on the electric sheep, they can be sent to our
                  AI provider with the rest of your journal when you ask it something. The AI reads
                  them, and has no idea whose they are.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="public-stats" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="What about the stats about unicorns on the landing page. Aren't those public?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  Those statistics are anonymous and pertain to the total number of dreams and the
                  most frequently used predefined/built-in symbols (excluding the ones created by
                  you). Your personal creations remain private.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="export" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Can i export my dream journal?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Of course, your dreams are yours. Head to the{" "}
                  <LinkWhenLoggedIn href={Routes.SettingsPage({ id: "your-data" })}>
                    Settings
                  </LinkWhenLoggedIn>{" "}
                  page and download your dreams, symbols and stats as a PDF, ready to print.
                </Typography>
                <Image
                  src={faqExport}
                  alt="the Your data card of Settings: download dreamjournal.pdf with all your dreams, symbols and stats"
                  width={736}
                  height={215}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="delete-account" className="bg-mui-secondary-light mb-4">
              <CardHeader title="How do i delete my account?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  <LinkWhenLoggedIn href={Routes.SettingsPage({ id: "user" })}>
                    Settings
                  </LinkWhenLoggedIn>
                  , <b>Account</b>, <b>Delete account</b>. Your data is removed at once, the copy on
                  this device too, and the backups overwrite it within 90 days. Export your dreams
                  first if you would like to keep them.
                </Typography>
                <Image
                  src={faqDeleteAccount}
                  alt="the Account card of Settings in edit mode, its Delete account button"
                  width={736}
                  height={347}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            {/* the sheep's usual spot is under this card. A public page: text and the button's
                own icon, nothing about the visitor, no link. Logged in it gives the tour from
                here (a click: the next tip), unless a link has moved it to another card */}
            <LinkedCard
              id="electric-sheep"
              className="bg-mui-secondary-light mb-4"
              rests={{
                isCard: isCardOf("faq"),
                className: "mb-4",
                first: (
                  <Typography variant="body2">
                    <AroundSpeechBubble copy={FAQ_SHEEP} />
                  </Typography>
                ),
              }}
            >
              <CardHeader title="What is the electric sheep?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1" className="mb-4">
                  Your dream copilot, not an oracle: an AI that interprets your dreams and symbols
                  and answers your questions. It is off until you opt in on the{" "}
                  <LinkWhenLoggedIn href={Routes.SettingsPage({ id: "electric-sheep" })}>
                    Settings
                  </LinkWhenLoggedIn>{" "}
                  page, and it is for dreamers aged 18 or older: our AI provider&apos;s terms ask
                  for extra safeguards for anyone younger. More in{" "}
                  <Link href={Routes.ArticlePageUseCaseFiveDreamInterpretation()}>
                    Use case five: Dream interpretation
                  </Link>
                  .
                </Typography>
                <Typography variant="body1">
                  Switched off, it is still around: once you are logged in, a sheep on every page
                  hands out tips about the journal.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="electric-sheep-ask" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="How do i ask the electric sheep about a dream?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  Click the <SpeechBubbleIcon />
                  &#32;button on a dream or symbol card, and the sheep comes over to it. In its
                  bubble, <b>interpret this dream</b> asks for an interpretation, or type your own
                  question into its box: those two are the only things that send anything, and each
                  has a daily limit.
                </Typography>
                <Image
                  src={faqElectricSheepAsk}
                  alt="a dream card with the electric sheep under it, offering to interpret this dream"
                  width={736}
                  height={335}
                  className="block mt-4 w-full h-auto"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="electric-sheep-sends" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="What does the electric sheep send, and to whom?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  When you ask it something, anything in your dream journal can be sent to our AI
                  provider; your email and username never are, so it has no idea whose journal it is
                  reading. What is sent, and to whom, is in the{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link>.
                </Typography>
                <Image
                  src={sheepPrivacy}
                  alt="the privacy sheep"
                  width={368}
                  height={368}
                  className="block mx-auto w-full h-auto max-w-92 sm:-my-10"
                />
              </CardContent>
            </LinkedCard>

            <LinkedCard id="electric-sheep-memory" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="Does the electric sheep remember our chats?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  Nothing of the conversation is stored on our server: it lives in your browser tab
                  and is forgotten when you go to another page, close the tab or log out.
                </Typography>
              </CardContent>
            </LinkedCard>

            <LinkedCard id="use-cases" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="Where can i learn more about various use cases?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  On the{" "}
                  <Link href={Routes.BlogPage()} passHref={true}>
                    Blog
                  </Link>
                  , or from the electric sheep&apos;s tips once you are logged in (clicking the
                  sheep cycles the tips).
                </Typography>
              </CardContent>
            </LinkedCard>

            <CardFilterEmpty
              says={(query) => (
                <Fragment>
                  Not a word about “{query}” here (yet). Ask us below, and it might become the next
                  question.
                </Fragment>
              )}
            />

            <p className="mt-4 text-right">
              <Link href="mailto:meh@dreamingsheep.net" passHref={true}>
                <Button variant="contained">Ask</Button>
              </Link>
            </p>
          </Grid>
        </Grid>
      </Container>
    </CardFilterProvider>
  )
}

FaqPage.authenticate = false
FaqPage.getLayout = (page) => (
  <Layout
    title="FAQ"
    description="Frequently asked questions about dreamingsheep — privacy, dream statistics, symbols, lucid dreams, and why the dream journal is free (forever)."
    ogCoverImage={ogCoverImageFaq.src}
  >
    {page}
  </Layout>
)

export default FaqPage
