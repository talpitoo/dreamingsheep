import Image from "next/image"
import PageTitle from "src/core/components/PageTitle"
import { Fragment, Suspense } from "react"
import Layout from "src/core/layouts/Layout"
import { Card, CardContent, CardHeader, Container, Grid, Typography } from "@mui/material"
import sheepRecall from "public/assets/sheep-recall.png"
import ogCoverImageBlog from "public/assets/cover1200x630-blog.jpg"
import blogBrainstorming from "public/assets/blog-brainstorming.png"
import titleBlog from "public/assets/title-blog.png"
import AuthenticationContainer from "src/core/components/AuthenticationContainer"
import SheepGridContainer from "src/core/components/SheepGridContainer"
import { Routes } from "src/routes"
import { AppPage as BlitzPage } from "src/core/types"
import RelatedPosts from "src/core/components/RelatedPosts"
import { getArticle, getRelatedBlogs, type Blog } from "src/pages/api/blog/get-blogs"
import ArticleHead from "src/core/components/ArticleHead"
import type { Article } from "src/core/seo"
import type { GetStaticProps } from "next"

const ArticlePageTheBrainstorming: BlitzPage<{ related: Blog[]; article: Article | null }> = ({
  related,
  article,
}) => {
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
              <CardHeader title="The brainstorming" className="pb-0" component="h1" />
              <CardHeader subheader="Fri Apr 7 2023" className="py-0" />
              <CardContent>
                <Image
                  src={blogBrainstorming}
                  alt="an early draft of dreamingsheep"
                  width={1349}
                  height={1701}
                  className="w-full h-auto"
                />
                <Typography variant="body1" className="mb-4">
                  {" "}
                </Typography>
                <Typography variant="body1" className="mb-4">
                  The challenge was to create an app that would be the go-to dream journal for
                  dreamers of all colors: generic enough to cover a broad range of use cases, yet
                  with opinionated defaults to make it simple, fun, and intuitive for newcomers. In
                  the upcoming blog posts, some of these use cases will be expanded on.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  I had some initial ideas and sketches, but once i received the sheep mascot, it
                  was so good that i immediately discarded any ideas of fancy UI libraries and
                  decided to keep the rest of the layout minimalistic and low-key, resembling a
                  suprematist¹ painting.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  The hardest nut to crack was the dream types. Trying to categorize dream (and in
                  general, consciousness) states is a futile quest. If i had spent all my time
                  pondering it, dreamingsheep would still be in the works today. So don&apos;t take
                  the categories too seriously, but let your dreams roam free, unbounded by labels
                  and classifications.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Many hours were spent brainstorming whether to enable public dreams. Similar
                  websites have either a forum or you can interpret each other&apos;s dreams.
                  However, here the focus is on your personal journey. The intention wasn&apos;t to
                  create a community to entertain each other, but rather to encourage you to pull up
                  your sleeves and dream yourself up to the <em>‘next dimension’</em>. Then we can
                  meet and party all night in the <em>‘astral realm’</em>.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  TL;DR: no likes, no <em>seen</em>, no distractions!
                </Typography>
                <hr />
                <Typography variant="body1">
                  <small>
                    1 - an abstract art based upon “the supremacy of pure artistic feeling” rather
                    than on visual depiction of objects (Malevich, Kazimir)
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

ArticlePageTheBrainstorming.authenticate = false
ArticlePageTheBrainstorming.getLayout = (page) => (
  <Layout
    title="The brainstorming"
    description="Designing the go-to dream journal for dreamers of all colors: generic enough for every use case, opinionated enough to stay simple and fun."
    ogCoverImage={blogBrainstorming}
    ogCoverImageSecondary={ogCoverImageBlog}
  >
    {page}
  </Layout>
)

// the related posts are read from the articles' data.md at BUILD time, so these pages
// stay the prerendered .html they have always been (see getRelatedBlogs)
export const getStaticProps: GetStaticProps = async () => ({
  props: {
    related: getRelatedBlogs("the-brainstorming"),
    article: getArticle("the-brainstorming"),
  },
})

export default ArticlePageTheBrainstorming
