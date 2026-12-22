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
import sheepFaq from "public/assets/sheep-faq.png"
import ogCoverImageFaq from "public/assets/cover1200x630-faq.jpg"
import titleFaq from "public/assets/title-faq.png"
import twinPeaksJustYouAndIPoster from "public/assets/TwinPeaks-JustYouAndI-poster.jpg"
import AuthenticationContainer from "src/core/components/AuthenticationContainer"
import SheepGridContainer from "src/core/components/SheepGridContainer"
import { FAQ_SHEEP } from "src/electricSheep/copy"
import { AroundSpeechBubble } from "src/electricSheep/components/SpeechBubbleIcon"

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
              </CardContent>
            </LinkedCard>

            <LinkedCard id="when" className="bg-mui-secondary-light mb-4">
              <CardHeader title="When?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Right after you awaken while your memories are fresh.
                </Typography>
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
                  One footnote, and it is opt-in: if you switch on the electric sheep in Settings,
                  you agree that anything in your dream journal can be sent to our AI provider when
                  you ask the sheep something. So: no one, plus an AI that has no idea whose dreams
                  it is reading. Never your email or username (unless you sign your dreams with
                  them). The full list is in the{" "}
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
                  .
                </Typography>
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
                  experiences with a custom symbol and filter by them in Search and Stats.
                </Typography>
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

            <LinkedCard id="patterns" className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="How do i analyze my dream patterns?"
                className="pb-0"
                component="h2"
              />
              <CardContent>
                <Typography variant="body1">
                  The Stats page charts your moods, themes, recall and sleep out of the box. For
                  criss-cross questions flip the Advanced charting switch in Settings and every
                  chart redraws around your filters. Walkthrough in{" "}
                  <Link href={Routes.ArticlePageUseCaseThreeOffTheCharts()}>
                    Use case three: Off the charts
                  </Link>
                  . Switch on the electric sheep and you can ask it what recurs, too. What it all
                  means is left to your intuition.
                </Typography>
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
                  and answers your questions. When you ask it something, anything in your dream
                  journal can be sent to our AI provider; your email and username never are, so it
                  has no idea whose journal it is reading. It is off until you opt in on the
                  Settings page, and it is for dreamers aged 18 or older: our AI provider&apos;s
                  terms ask for extra safeguards for anyone younger. What is sent, and to whom, is
                  in the <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link>. Nothing of
                  the conversation is stored on our server: it lives in your browser tab and is
                  forgotten when you go to another page or log out. More in{" "}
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

            <LinkedCard id="export" className="bg-mui-secondary-light mb-4">
              <CardHeader title="Can i export my dream journal?" className="pb-0" component="h2" />
              <CardContent>
                <Typography variant="body1">
                  Of course, your dreams are yours. Head to the Settings page and download your
                  dreams, symbols and stats as a PDF, ready to print.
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
