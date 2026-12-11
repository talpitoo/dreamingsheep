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
import blogElectric from "public/assets/screenshot-use-case-five-electric-sheep.png"
import Link from "next/link"

const ArticlePageUseCaseFiveDreamInterpretation: BlitzPage<{ related: Blog[] }> = ({ related }) => {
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
                title="Use case five: Dream interpretation"
                className="pb-0"
                component="h1"
              />
              <CardHeader subheader="Tue Dec 8 2026" className="py-0" />
              <CardContent>
                <Image
                  src={blogElectric}
                  alt="the electric sheep"
                  width={768}
                  height={768}
                  className="w-full h-auto"
                />
                <Typography variant="body1" className="mb-4">
                  Meet the electric sheep, your dream copilot: it interprets your dreams and your
                  symbols, answers what you type to it, and it sleeps until you wake it up.
                </Typography>
                <Typography variant="h6" component="h2">
                  An AI, not an oracle
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Remember the &quot;neu(t)ral tool&quot; idea from{" "}
                  <Link href={Routes.ArticlePageTheBrainstorming()}>The brainstorming</Link>? Less{" "}
                  <em>“fallen out tooth mean X, black crow means Y”</em>&#32;and more statistical
                  analysis. The electric sheep sticks to that: it owns no dream dictionary, it looks
                  at what is odd and what repeats, and asks you a question back. It predicts
                  nothing. It is an AI, so it can be wrong, and nothing it says is advice. Take what
                  resonates, leave the rest in the meadow.
                </Typography>
                <Typography variant="h6" component="h2">
                  A sheep on every page
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Once you are logged in, the sheep stands on every page with a tip about the
                  journal; click it for the next one. The tips are written by hand, and nothing is
                  sent anywhere for them. Switch the sheep on, and a box to type in appears in its
                  bubble. Ask it where something is in your journal, how many flying dreams you had
                  last month, or which symbols a dream is missing, and it answers from your journal,
                  with links that take you there. It only points the way: it cannot change or delete
                  anything.
                </Typography>
                <Typography variant="h6" component="h2">
                  What is sent to the AI provider
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Switching the sheep on is all or nothing: you agree that anything in your dream
                  journal can be sent to the AI provider. The speech bubble button on a dream or a
                  symbol brings the sheep over to it, and sends nothing. Click &quot;interpret this
                  dream&quot; in its bubble, and that dream is sent; click &quot;interpret this
                  symbol&quot; on one of your own symbols, and that symbol is sent along with the
                  dreams it is on. Type to the sheep, and what you type is sent with the
                  conversation so far, the page in front of you, your symbols, your journal&apos;s
                  numbers and your most recent dreams. Nothing is sent before that click or that
                  message. Your email, your username and anything else that links a dream to your
                  account are never sent (a name you wrote into a dream does go with it). The AI
                  provider may not use any of it to train its models; the details are in the{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy Policy</Link>.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Nothing the sheep says is stored on our server: the conversation stays in your
                  browser tab until you forget it, go to another page (an answer whose link you
                  follow comes along), close the tab or log out.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  You can switch it on in Settings if you are 18 or older, because its AI
                  provider&apos;s terms ask for extra safeguards for anyone younger. If you had
                  switched it on before the sheep learned to answer what you type, it is off again:
                  what is sent has changed, so the box was unticked for everyone. Tick it again if
                  you agree.
                </Typography>
                <Typography variant="h6" component="h2">
                  Do androids dream of electric sheep?
                </Typography>
                <Typography variant="body1" className="mb-4">
                  I&apos;ve seen things you people wouldn&apos;t believe. All those dreams will be
                  lost in time, like tears in rain¹… unless you write them down. Sweet dreams.
                </Typography>

                <hr />
                <Typography variant="body1">
                  <small>1 - Roy Batty in Blade Runner</small>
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

ArticlePageUseCaseFiveDreamInterpretation.authenticate = false
ArticlePageUseCaseFiveDreamInterpretation.getLayout = (page) => (
  <Layout
    title="Use case five: Dream interpretation"
    description="Meet the electric sheep, your dream copilot: an opt-in AI (18+) that interprets a dream or one of your symbols when you ask and answers what you type. It owns no dream dictionary and predicts nothing."
    ogCoverImage={blogElectric.src}
    ogCoverImageSecondary={ogCoverImageBlog.src}
  >
    {page}
  </Layout>
)

// the related posts are read from the articles' data.md at BUILD time, so these pages
// stay the prerendered .html they have always been (see getRelatedBlogs)
export const getStaticProps: GetStaticProps = async () => ({
  props: { related: getRelatedBlogs("use-case-five-dream-interpretation") },
})

export default ArticlePageUseCaseFiveDreamInterpretation
