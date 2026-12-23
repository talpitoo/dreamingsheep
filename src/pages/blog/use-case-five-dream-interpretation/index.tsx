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
import { getArticle, getRelatedBlogs, type Blog } from "src/pages/api/blog/get-blogs"
import ArticleHead from "src/core/components/ArticleHead"
import type { Article } from "src/core/seo"
import type { GetStaticProps } from "next"
import Image from "next/image"
import blogElectric from "public/assets/screenshot-use-case-five-electric-sheep.png"
import sheepElectricRobot from "public/assets/sheep-electric-jetpack.png"
import Link from "next/link"
import { LinkWhenLoggedIn } from "src/core/components/LinkWhenLoggedIn"

const ArticlePageUseCaseFiveDreamInterpretation: BlitzPage<{
  related: Blog[]
  article: Article | null
}> = ({ related, article }) => {
  return (
    <Fragment>
      <ArticleHead article={article} />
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
              <CardHeader subheader="Fri Dec 11 2026" className="py-0" />
              <CardContent>
                <Image
                  src={blogElectric}
                  alt="the electric sheep"
                  width={768}
                  height={768}
                  className="w-full h-auto"
                />
                <Typography variant="body1" className="mb-4">
                  Meet the electric sheep, your dream copilot.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  You can ask it to interpret your dreams and symbols, to show you around, or even
                  whether a tree falling in the forest makes a sound when no one is there to hear
                  it. Ask it how many flying
                  <span aria-hidden className="lucidicon-superhero ml-1" /> dreams you had last
                  month, or which symbols a dream is missing. It only points the way: it cannot
                  change or delete anything.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  You can switch it on in{" "}
                  <LinkWhenLoggedIn href={Routes.SettingsPage({ id: "electric-sheep" })}>
                    Settings
                  </LinkWhenLoggedIn>{" "}
                  if you are 18 or older, because its AI provider&apos;s terms ask for extra
                  safeguards for anyone younger. The small print lives in the{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link>.
                </Typography>
                <Typography variant="h6" component="h2">
                  An AI, not an oracle
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Remember the &quot;neu(t)ral tool&quot; idea from{" "}
                  <Link href={Routes.ArticlePageTheBrainstorming()}>The brainstorming</Link>? Less{" "}
                  <em>“fallen out tooth mean X, black crow means Y”</em>&#32;and more statistical
                  analysis. The electric sheep sticks to that: it owns no dream dictionary and looks
                  at what is odd and what repeats. It predicts nothing. It is an AI, so it can be
                  wrong, and nothing it says is advice. Take what resonates, leave the rest in the
                  meadow.
                </Typography>
                <Typography variant="h6" component="h2">
                  Do androids dream of electric sheep?
                </Typography>
                <Typography variant="body1" className="mb-4">
                  I&apos;ve seen things you people wouldn&apos;t believe. All those dreams will be
                  lost in time, like tears in rain¹… unless you write them down.
                </Typography>
                <Image
                  src={sheepElectricRobot}
                  alt="the electric sheep as a robot"
                  width={368}
                  height={368}
                  className="block mx-auto w-full h-auto max-w-92 sm:-mb-10"
                />
                <Typography variant="body1" className="mb-4">
                  Meh!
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
    description="Meet the electric sheep, your dream copilot: an opt-in AI (18+) that interprets a dream or one of your symbols when you ask and answers your questions. It owns no dream dictionary and predicts nothing."
    ogCoverImage={blogElectric}
    ogCoverImageSecondary={ogCoverImageBlog}
  >
    {page}
  </Layout>
)

// the related posts are read from the articles' data.md at BUILD time, so these pages
// stay the prerendered .html they have always been (see getRelatedBlogs)
export const getStaticProps: GetStaticProps = async () => ({
  props: {
    related: getRelatedBlogs("use-case-five-dream-interpretation"),
    article: getArticle("use-case-five-dream-interpretation"),
  },
})

export default ArticlePageUseCaseFiveDreamInterpretation
