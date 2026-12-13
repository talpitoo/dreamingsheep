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
import blogUseCaseTwoAddToHomeScreen from "public/assets/blog-add-to-home-screen.jpg"
import Link from "next/link"

const ArticlePageUseCaseTwoAddToHomeScreen: BlitzPage<{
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
                title="Use case two: Add to home screen"
                className="pb-0"
                component="h1"
              />
              <CardHeader subheader="Sun Oct 22 2023" className="py-0" />
              <CardContent>
                <Image
                  src={blogUseCaseTwoAddToHomeScreen}
                  alt="The Floating Island by Araiko-O"
                  width={900}
                  height={692}
                  className="w-full h-auto"
                />
                <Typography variant="body1" className="mb-4">
                  {" "}
                </Typography>
                <Typography variant="body1" className="mb-4">
                  You can add <em>dreamingsheep</em>&#32;to your home screen and use it just like an
                  app, minus the tracking of your personal data, which is an inseparable part of the
                  app ecosystem. We&apos;re going to <em>“steal your soul”</em> anyway{" "}
                  <span className="lucidicon lucidicon-smiley-smiley"></span>, as explicitly stated
                  in the{" "}
                  <Link href={Routes.PrivacyPolicyPage()} passHref={true}>
                    Privacy policy
                  </Link>
                  . This way, you can keep your phone by your pillow (of course, in airplane mode to
                  keep your sweet dreams undisturbed) in case you awaken in the middle of the night.
                  Then, record a few initial keywords right away while your memories are fresh (for
                  this, you used to need to be online — not anymore, see{" "}
                  <Link href={Routes.ArticlePageUseCaseFourDreamingOffline()} passHref={true}>
                    use case four
                  </Link>
                  ). Later, while sipping your morning coffee and indulging in cherry pie, log in
                  from your laptop to fill in the gaps, correct any typos, or, who knows, maybe they
                  were intentional? Attach symbols, arrange your dream garden, and keep an eye on
                  the Stats page as those charts come to life.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  To add the app to the home screen:
                </Typography>
                <ul>
                  <li>Open the your favorite browser on your device.</li>
                  <li>Visit the dreamingsheep website.</li>
                  <li>Tap the share/three-dot menu icon somewhere in the corner.</li>
                  <li>Select “Add to Home screen.”</li>
                  <li>Name the app if prompted and tap “Add.”</li>
                </ul>
                <Typography variant="body1">
                  Remember that the exact steps may vary slightly depending on your device and
                  browser version, but these instructions should work for most up-to-date versions
                  of the popular browsers. Happy <em>&apos;addtohomescreening&apos;</em>!{" "}
                  <span className="lucidicon lucidicon-device"></span>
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

ArticlePageUseCaseTwoAddToHomeScreen.authenticate = false
ArticlePageUseCaseTwoAddToHomeScreen.getLayout = (page) => (
  <Layout
    title="Use case two: Add to home screen"
    description="Add dreamingsheep to your home screen and use the dream journal like an app — minus the tracking that usually comes with the app ecosystem."
    ogCoverImage={blogUseCaseTwoAddToHomeScreen}
    ogCoverImageSecondary={ogCoverImageBlog}
  >
    {page}
  </Layout>
)

// the related posts are read from the articles' data.md at BUILD time, so these pages
// stay the prerendered .html they have always been (see getRelatedBlogs)
export const getStaticProps: GetStaticProps = async () => ({
  props: {
    related: getRelatedBlogs("use-case-two-add-to-home-screen"),
    article: getArticle("use-case-two-add-to-home-screen"),
  },
})

export default ArticlePageUseCaseTwoAddToHomeScreen
