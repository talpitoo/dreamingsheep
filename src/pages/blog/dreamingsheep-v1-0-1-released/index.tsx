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
import blogDna from "public/assets/blog-dna.gif"
import Link from "next/link"

const ArticlePageDreamingsheepV101Released: BlitzPage<{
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
              <CardHeader title="dreamingsheep v1.0.1 released" className="pb-0" component="h1" />
              <CardHeader subheader="Mon Nov 6 2023" className="py-0" />
              <CardContent>
                <Image
                  src={blogDna}
                  alt="Animation of a rotating DNA structure"
                  width={181}
                  height={313}
                  className="w-full h-auto object-cover aspect-square"
                />
                {/* NOTE: custom image classes */}
                <Typography variant="body1" className="mb-4">
                  {" "}
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Long time no sleep,
                </Typography>
                <Typography variant="body1" className="mb-4">
                  starting today, the DNS¹ (<em>Deoxyribonucleic</em> System) of our development
                  server points to the live IP address, which in translation means that{" "}
                  <em>dreamingsheep</em>&apos;s DNA¹ has officially come to life!
                </Typography>
                <code className="block mb-4">
                  git checkout master
                  <br />
                  git tag -a v1.0.1 -m &quot;Release version 1.0.1&quot;
                  <br />
                  git push origin v1.0.1
                </code>
                <Typography variant="body1" className="mb-4">
                  In case you were under the false impression that we were running some kind of
                  woo-woo website, the above commands should make it clear that we are doing serious
                  business here! If you are still a bit suspicious, you can perform a forensic DNA
                  test (DNS lookup²) on the sweat and blood that went into our creation.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  If you haven&apos;t done so already, for context, please read the{" "}
                  <Link href={Routes.ArticlePageLifePurposeMilestoneOne()}>
                    Life purpose, milestone #1
                  </Link>
                  , then <Link href="/">sign up</Link> and follow your dreams!
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Happy dream logging!
                </Typography>
                <hr />
                <Typography variant="body1">
                  <small>
                    1 - fun fact: in Hungarian,{" "}
                    <Link href="https://hu.wikipedia.org/wiki/Domain_Name_System" passHref={true}>
                      DNS
                    </Link>{" "}
                    and{" "}
                    <Link href="https://hu.wikipedia.org/wiki/Dezoxiribonukleinsav" passHref={true}>
                      DNA
                    </Link>{" "}
                    use the same abbreviation
                  </small>
                  <br />
                  <small>
                    2 - DNS lookup is like a phone book for the internet, translating user-friendly
                    domain names (like www.example.com) into the numerical IP addresses that
                    computers use to find the website.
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

ArticlePageDreamingsheepV101Released.authenticate = false
ArticlePageDreamingsheepV101Released.getLayout = (page) => (
  <Layout
    title="dreamingsheep v1.0.1 released"
    description="dreamingsheep v1.0.1 is live: the dream journal's DNS — ahem, DNA — has officially come to life on the production server."
    ogCoverImage={blogDna}
    ogCoverImageSecondary={ogCoverImageBlog}
  >
    {page}
  </Layout>
)

// the related posts are read from the articles' data.md at BUILD time, so these pages
// stay the prerendered .html they have always been (see getRelatedBlogs)
export const getStaticProps: GetStaticProps = async () => ({
  props: {
    related: getRelatedBlogs("dreamingsheep-v1-0-1-released"),
    article: getArticle("dreamingsheep-v1-0-1-released"),
  },
})

export default ArticlePageDreamingsheepV101Released
