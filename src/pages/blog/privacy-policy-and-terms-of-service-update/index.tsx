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
import sheepPrivacy from "public/assets/sheep-privacy.png"
import Link from "next/link"

const ArticlePagePrivacyPolicyAndTermsOfServiceUpdate: BlitzPage<{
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
                title="Privacy policy and Terms of service update"
                className="pb-0"
                component="h1"
              />
              <CardHeader subheader="Sat Feb 14 2026" className="py-0" />
              <CardContent>
                <Image
                  src={sheepPrivacy}
                  alt="privacy sheep"
                  width={384}
                  height={384}
                  className="w-full h-auto object-cover aspect-square"
                />
                <Typography variant="body1" className="mb-4">
                  {" "}
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Long time no sleep,
                </Typography>
                <Typography variant="body1" className="mb-4">
                  We&apos;ve updated our{" "}
                  <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link> and added{" "}
                  <Link href={Routes.TermsOfServicePage()}>Terms of service</Link> to be more
                  transparent about how <em>dreamingsheep</em> handles your data.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  <strong>Nothing has changed</strong>&#32;about what we collect or how we use it.
                  We&apos;ve just documented it properly. Think of it as finally writing down the
                  dream you&apos;ve been meaning to log for months.
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Here&apos;s the TL;DR:
                </Typography>
                <Typography variant="body1" component="div">
                  <ul>
                    <li>
                      We collect your <strong>email</strong> (for login) and your{" "}
                      <strong>dream entries</strong>&#32;(because that&apos;s literally what the app
                      does)
                    </li>
                    <li>We don&apos;t sell, share, or secretly analyze your dreams</li>
                    <li>You can export or delete everything anytime from Settings</li>
                    <li>
                      Google Analytics is anonymous — we just want to know if anyone actually clicks
                      on things
                    </li>
                  </ul>
                </Typography>
                <Typography variant="body1" className="mb-4">
                  If you signed up at any point in the past, you already agreed to let us guard your
                  dreams. Now it&apos;s just in writing. No new soul-stealing clause was added —
                  that was always the case <span className="lucidicon lucidicon-scream"></span>{" "}
                  bwahaha!
                </Typography>
                <Typography variant="body1" className="mb-4">
                  Read the full <Link href={Routes.PrivacyPolicyPage()}>Privacy policy</Link> and{" "}
                  <Link href={Routes.TermsOfServicePage()}>Terms of service</Link>, and as always —
                  sweet dreams!
                </Typography>
                <Typography variant="body1">Meh!</Typography>
              </CardContent>
            </Card>

            <RelatedPosts blogs={related} />
          </Grid>
        </Grid>
      </Container>
    </Fragment>
  )
}

ArticlePagePrivacyPolicyAndTermsOfServiceUpdate.authenticate = false
ArticlePagePrivacyPolicyAndTermsOfServiceUpdate.getLayout = (page) => (
  <Layout
    title="Privacy policy and Terms of service update"
    description="We updated the Privacy policy and added Terms of service — nothing changed about what dreamingsheep collects, it's just properly documented."
    ogCoverImage={sheepPrivacy}
    ogCoverImageSecondary={ogCoverImageBlog}
  >
    {page}
  </Layout>
)

// the related posts are read from the articles' data.md at BUILD time, so these pages
// stay the prerendered .html they have always been (see getRelatedBlogs)
export const getStaticProps: GetStaticProps = async () => ({
  props: {
    related: getRelatedBlogs("privacy-policy-and-terms-of-service-update"),
    article: getArticle("privacy-policy-and-terms-of-service-update"),
  },
})

export default ArticlePagePrivacyPolicyAndTermsOfServiceUpdate
