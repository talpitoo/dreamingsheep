import { GetServerSideProps } from "next"
import PageTitle from "src/core/components/PageTitle"
import Link from "next/link"
import Image from "next/image"
import { fallbackToOfflineCover } from "src/core/offline/coverFallback"
import { InferGetServerSidePropsType } from "next"
import { useRouter } from "next/router"
import { AppPage as BlitzPage } from "src/core/types"
import Layout from "src/core/layouts/Layout"
import {
  CardContent,
  CardHeader,
  Container,
  Grid,
  Typography,
  Pagination,
  Paper,
} from "@mui/material"
import sheepRecall from "public/assets/sheep-recall.png"
import titleBlog from "public/assets/title-blog.png"
import ogCoverImageBlog from "public/assets/cover1200x630-blog.jpg"
import { getBlogs } from "src/pages/api/blog/get-blogs"
import { Fragment, Suspense, useEffect } from "react"
import { linkedCardId } from "src/core/cardLink"
import { LinkedCard } from "src/core/components/LinkedCard"
import AuthenticationContainer from "src/core/components/AuthenticationContainer"
import SheepGridContainer from "src/core/components/SheepGridContainer"
import { ITEMS_PER_PAGE } from "src/core/constants/general"
import { SheepSays } from "src/electricSheep/components/SheepSays"
import { BLOG_PATREON_SHEEP } from "src/electricSheep/copy"

const PATREON_POST = "support-us-on-patreon"

const BlogPage: BlitzPage<InferGetServerSidePropsType<typeof getServerSideProps>> = ({ blogs }) => {
  const router = useRouter()
  const page = Number(router.query.page) || 1

  function onPageChange(_, page: number) {
    router.push({ query: { page: page } })
  }

  // a link to a post's card (`/blog?id=<slug>`) names no page: show the one that card is on, as
  // the symbols page does for a symbol
  const linked = linkedCardId(router.query)
  const hasPage = !!router.query.page
  useEffect(() => {
    if (!router.isReady || hasPage || !linked) return
    const index = blogs.findIndex((blog) => blog.href === linked)
    const itsPage = Math.floor(index / ITEMS_PER_PAGE) + 1
    if (index < 0 || itsPage === 1) return
    void router.replace({ query: { ...router.query, page: itsPage } }, undefined, {
      shallow: true,
      scroll: false,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, hasPage, linked])

  return (
    <Fragment>
      <Container>
        <Suspense
          fallback={
            <SheepGridContainer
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
            <PageTitle image={titleBlog} text="Blog" width={63} height={55} />

            {blogs.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE).map((blog, index) => (
              <Fragment key={index}>
                <LinkedCard id={blog.href} className="bg-mui-secondary-light mb-4">
                  <CardHeader
                    title={<Link href={`blog/${blog.href}`}>{blog.title}</Link>}
                    className="pb-0"
                    component="h2"
                  />
                  <CardHeader subheader={blog.date} className="py-0" />

                  <CardContent>
                    <Grid container>
                      <Grid item xs sm={3}>
                        {/* https://images.pexels.com/photos/5243591/pexels-photo-5243591.jpeg */}
                        <Link href={`blog/${blog.href}`}>
                          <div className="relative w-full h-full">
                            <Image
                              src={blog.imageUrl}
                              alt={blog.title}
                              width={184}
                              height={184}
                              className="object-cover cursor-pointer w-full h-auto aspect-square mb-2 sm:mb-0"
                              onError={fallbackToOfflineCover}
                              // fill
                            />
                          </div>
                        </Link>
                      </Grid>
                      <Grid item sm={9}>
                        {/* excerpts come from the articles' markdown and may contain a bare URL —
                          "https://github.com/talpitoo/dreamingsheep" in the open-source post. An
                          unbreakable 41-character word sets this flex item's min-content width, and
                          a flex item never shrinks below that, so every card on the page grew to
                          335px and got clipped on a 320px screen. `anywhere` is the fix and
                          `break-word` is not: only `anywhere` counts the break opportunities it
                          introduces towards the intrinsic min-content size. */}
                        <Typography
                          variant="body1"
                          className="ml-0 sm:ml-4 [overflow-wrap:anywhere]"
                        >
                          {blog.content}
                          <Link href={`blog/${blog.href}`}>Read more</Link>
                        </Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </LinkedCard>
                {/* the blog's one sheep, under the Patreon post on whichever page it lands (a public
                  page: plain text, no link, the card above has it) */}
                {blog.href === PATREON_POST && (
                  <SheepSays className="mb-4">
                    <Typography variant="body2">{BLOG_PATREON_SHEEP}</Typography>
                  </SheepSays>
                )}
              </Fragment>
            ))}

            <Paper className="inline-block">
              <Pagination
                count={Math.ceil(blogs.length / ITEMS_PER_PAGE)}
                page={page}
                onChange={onPageChange}
                color="primary"
                shape="rounded"
              />
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Fragment>
  )
}

BlogPage.authenticate = false
BlogPage.getLayout = (page) => (
  <Layout
    title="Blog"
    description="Sheep-sized news from the dreamingsheep meadow: release notes, use cases, and the story of how an online dream journal came to be."
    ogCoverImage={ogCoverImageBlog.src}
  >
    {page}
  </Layout>
)

export const getServerSideProps: GetServerSideProps = async () => {
  const blogs = getBlogs()

  return {
    props: {
      blogs,
    },
  }
}

export default BlogPage
