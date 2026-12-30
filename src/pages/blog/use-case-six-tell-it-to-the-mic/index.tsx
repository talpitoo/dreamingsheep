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
import blogDictating from "public/assets/blog-sheep-twin-peaks-red-room.jpg"
import Link from "next/link"

const ArticlePageUseCaseSixTellItToTheMic: BlitzPage<{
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
                title="Use case six: Tell it to the mic"
                className="pb-0"
                component="h1"
              />
              <CardHeader subheader="Fri Jan 1 2027" className="py-0" />
              <CardContent>
                <Image
                  src={blogDictating}
                  alt="a sheep in a black suit and tie talks into a tape recorder, a mug of coffee in its other hand and an owl on its back, in a room of red curtains with a zigzag floor"
                  width={1024}
                  height={768}
                  className="w-full h-auto"
                />
                <Typography variant="body1" className="mb-4">
                  <em>
                    “Diane, it is 3:14 in the morning. I have just had the dream with the owls
                    again, and they were not what they seemed.”
                  </em>
                  ¹
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Agent Cooper had it figured out decades ago: at that hour you don&apos;t write,
                  you talk. The alarm rang, you hit snooze, the dream is still warm but your eyes
                  refuse to open. The phone is as bright as the full moon, and by the third typo the
                  whole thing is gone.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  So tap the microphone on your phone&apos;s keyboard and tell the dream instead of
                  typing it. Tidy it up in the morning, or leave it: a misheard word may well be the
                  most dreamlike part.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Technically, it is not a feature of <em>dreamingsheep</em>&#32;but of your
                  phone&apos;s. If the microphone is not on your keyboard, look it up in your
                  phone&apos;s keyboard settings (it goes by “voice typing” or “dictation”), and
                  make sure it listens in the language you dream in. It is the keyboard that
                  listens, not us: all we ever get is the text.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  It goes well with{" "}
                  <Link href={Routes.ArticlePageUseCaseTwoAddToHomeScreen()}>
                    Use case two: Add to home screen
                  </Link>
                  .
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Good night, Diane. Meh!
                </Typography>

                <hr />
                <Typography variant="body1">
                  <small>
                    1 - what Special Agent Dale Cooper of Twin Peaks, who reports everything to his
                    tape recorder, might say at that hour
                  </small>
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

ArticlePageUseCaseSixTellItToTheMic.authenticate = false
ArticlePageUseCaseSixTellItToTheMic.getLayout = (page) => (
  <Layout
    title="Use case six: Tell it to the mic"
    description="Too sleepy to type? Dictate your dream: tap the microphone on your phone's keyboard and talk. It is your phone's feature, not ours: dreamingsheep only gets the text."
    ogCoverImage={blogDictating}
    ogCoverImageSecondary={ogCoverImageBlog}
  >
    {page}
  </Layout>
)

// the related posts are read from the articles' data.md at BUILD time, so these pages
// stay the prerendered .html they have always been (see getRelatedBlogs)
export const getStaticProps: GetStaticProps = async () => ({
  props: {
    related: getRelatedBlogs("use-case-six-tell-it-to-the-mic"),
    article: getArticle("use-case-six-tell-it-to-the-mic"),
  },
})

export default ArticlePageUseCaseSixTellItToTheMic
