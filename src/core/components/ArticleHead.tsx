import Head from "next/head"
import { blogPostingJsonLd, type Article } from "src/core/seo"

// What a blog post adds to the head for search engines and link previews: it is an article
// (keyed, in place of the layout's "website"), on the day its data.md says, described as a
// BlogPosting. A post renders it with the `article` of its static props (getArticle); a post
// whose data.md has no readable date gets none of it.
const ArticleHead = ({ article }: { article: Article | null }) => {
  if (!article) return null
  return (
    <Head>
      <meta property="og:type" content="article" key="og:type" />
      <meta property="article:published_time" content={article.day} key="article:published_time" />
      <script
        type="application/ld+json"
        key="article-ld-json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogPostingJsonLd(article)) }}
      />
    </Head>
  )
}

export default ArticleHead
