import { Routes } from "src/routes"
import PageTitle from "src/core/components/PageTitle"
import { Fragment, Suspense } from "react"
import Layout from "src/core/layouts/Layout"
import { Card, CardContent, CardHeader, Container, Grid, Typography } from "@mui/material"
import sheepRecall from "public/assets/sheep-recall.png"
import ogCoverImageBlog from "public/assets/cover1200x630-blog.jpg"
import titleBlog from "public/assets/title-blog.png"
import AuthenticationContainer from "src/core/components/AuthenticationContainer"
import SheepGridContainer from "src/core/components/SheepGridContainer"
import { AppPage as BlitzPage } from "src/core/types"
import RelatedPosts from "src/core/components/RelatedPosts"
import { getRelatedBlogs, type Blog } from "src/pages/api/blog/get-blogs"
import type { GetStaticProps } from "next"
import Image from "next/image"
import blogElectric from "public/assets/sheep-electric.png"
import Link from "next/link"

const ArticlePageUseCaseFiveTheElectricSheep: BlitzPage<{ related: Blog[] }> = ({ related }) => {
  return (
    <Fragment>
      <Container>
        <Suspense
          fallback={
            <SheepGridContainer
              sheepHref={Routes.BlogPage()}
              imageComponent={
                <Image
                  src={sheepRecall}
                  alt="blog sheep"
                  width={384}
                  height={384}
                  className="w-full h-auto"
                />
              }
            />
          }
        >
          <AuthenticationContainer
            sheepHref={Routes.BlogPage()}
            imageComponent={
              <Image
                src={sheepRecall}
                alt="blog sheep"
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
            <PageTitle as="div" image={titleBlog} text="Blog" width={63} height={55} />

            <Card className="bg-mui-secondary-light mb-4">
              <CardHeader
                title="Use case five: The electric sheep"
                className="pb-0"
                component="h1"
              />
              <CardHeader subheader="Sat Dec 5 2026" className="py-0" />
              <CardContent>
                <Image
                  src={blogElectric}
                  alt="the electric sheep"
                  width={768}
                  height={768}
                  className="w-full h-auto"
                />
                <Typography variant="body1" className="mb-4">
                  Do dreaming sheep dream of electric sheep? This one does. There is a new sheep in
                  the journal: pick a dream, ask it, and it reads the dream back to you. It is
                  optional, it is off until you switch it on, and it is an <strong>AI</strong>, so
                  let us be honest about what it is, what it is not, and what it sees.
                </Typography>
                <Typography variant="h6" component="h2">
                  A mirror, not a dictionary
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Remember the &quot;neu(t)ral tool&quot; idea from{" "}
                  <Link href={Routes.ArticlePageTheBrainstorming()}>The brainstorming</Link>? Less
                  &quot;fallen out tooth means X&quot;, more patterns. The electric sheep keeps to
                  that. It does not own a dream dictionary. It looks at what is odd, what repeats,
                  and asks you a question back. A mirror with a sense of humour, and the
                  interpretation stays with you, where it always was.
                </Typography>
                <Typography variant="h6" component="h2">
                  Switching it on
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Go to <Link href={Routes.SettingsPage()}>Settings</Link>, find the card called
                  Electric sheep, click its pencil, tick the box and press Update. By ticking it you
                  confirm that you are 18 or older (the sheep is for grown-up dreamers only; the
                  rest of the site stays open from 16) and agree to what is described below. To send
                  the sheep away, take the same road back: pencil, untick, Update. It disappears
                  again (the interpretations it already wrote are kept until you bin them).
                </Typography>
                <Typography variant="h6" component="h2">
                  Asking it
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Once it is on, every dream and every symbol you created yourself gets a small
                  chat-bubble button (the built-in symbols do not, they have no stories of their
                  own). Click it and the sheep reads that one dream or that one symbol. The
                  interpretation appears in a speech bubble under the dream, with the sheep standing
                  on the dream&apos;s edge on a wide screen, or hanging from it, upside down, on a
                  narrow one. The interpretation is saved next to the dream or the symbol, so asking
                  again just shows it and sends nothing. The trash can on an interpretation deletes
                  it, after a confirmation. Saved interpretations also go away with the dream, the
                  symbol or the account, and a saved interpretation is printed in the PDF export
                  after the dream&apos;s description.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  The sheep does not read what is not there: a dream shorter than 40 characters is
                  too thin to chew on, and a symbol needs to be on at least three of your dreams
                  before it has a pattern. When a very long dream had to be cut, or a symbol lives
                  in more dreams than fit, the interpretation says so.
                </Typography>
                <Typography variant="h6" component="h2">
                  What leaves the building
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Nothing is sent unless you ticked the box <em>and</em>&#32;clicked the button. One
                  click sends one dream or one symbol, to Anthropic&apos;s Claude, the AI that
                  writes the interpretations.
                </Typography>
                <ul>
                  <li>
                    for a <strong>dream</strong>: its title and text as you wrote it (text beyond
                    8,000 characters is cut off), its date and time of day, type, recall and mood,
                    the names of its symbols with how many of your dreams carry each, and the total
                    number of dreams in your journal;
                  </li>
                  <li>
                    for a <strong>symbol</strong>: its name, your own note on it, how many dreams it
                    is on, and for up to the 30 most recent of those dreams the date, title, mood,
                    the names of their other symbols and an excerpt of the text (up to 1,500
                    characters each).
                  </li>
                </ul>
                <Typography variant="body1" className="mb-4">
                  What never leaves: your email, your username and any account identifier. The sheep
                  does read the dream as you wrote it, though, so a name you wrote into a dream
                  travels with it. Anthropic may not use it to train its models; the details, and
                  what it keeps and for how long, are in the{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy Policy</Link>. Offline, the
                  electric sheep is not shown at all.
                </Typography>
                <Typography variant="h6" component="h2">
                  Free, with a battery
                </Typography>
                <Typography variant="body1" className="mb-4">
                  It is free, like everything here. Each dreamer gets 20 interpretations a day
                  (dreams and symbols together, counted by the UTC clock). After that the sheep
                  needs to recharge until tomorrow.
                </Typography>
                <Typography variant="h6" component="h2">
                  An AI, not an oracle
                </Typography>
                <Typography variant="body1" className="mb-4">
                  The interpretations are written by an AI. They can be wrong, they are not advice
                  of any kind, and nothing they state as fact should be relied on without checking
                  it yourself. Take what resonates, leave the rest in the meadow.
                </Typography>
                <Typography variant="body1">
                  Do dreaming sheep dream of electric sheep? Ask one. Meh! Long time no sleep!{" "}
                  <span className="lucidicon lucidicon-unicorn"></span>
                </Typography>
              </CardContent>
            </Card>

            <RelatedPosts blogs={related} />
          </Grid>
        </Grid>
      </Container>
    </Fragment>
  )
}

ArticlePageUseCaseFiveTheElectricSheep.authenticate = false
ArticlePageUseCaseFiveTheElectricSheep.getLayout = (page) => (
  <Layout
    title="Use case five: The electric sheep"
    description="a new sheep in the journal: ask it, and it reads a dream or one of your symbols back to you. Opt-in, 18+, no dream dictionary, and a clear account of what it sees."
    ogCoverImage={blogElectric.src}
    ogCoverImageSecondary={ogCoverImageBlog.src}
  >
    {page}
  </Layout>
)

// the related posts are read from the articles' data.md at BUILD time, so these pages
// stay the prerendered .html they have always been (see getRelatedBlogs)
export const getStaticProps: GetStaticProps = async () => ({
  props: { related: getRelatedBlogs("use-case-five-the-electric-sheep") },
})

export default ArticlePageUseCaseFiveTheElectricSheep
