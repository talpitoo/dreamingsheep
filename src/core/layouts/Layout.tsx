import Head from "next/head"
import { useRouter } from "next/router"
import Footer from "src/core/layouts/Footer"
import Header from "src/core/layouts/Header"
import OfflineBanner from "src/core/offline/OfflineBanner"
import React, { Fragment, ReactNode, Suspense } from "react"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import ogCoverImageDefault from "public/assets/cover1200x630.jpg"
// import faviconSvg from "public/assets/icon.svg"
// import faviconPng196 from "public/assets/cover196x196.png"
// import faviconPng160 from "public/assets/cover160x160.png"
// import faviconPng96 from "public/assets/cover96x96.png"
// import faviconPng32 from "public/assets/cover32x32.png"
import faviconApple from "public/assets/apple-icon.png"
import type { StaticImageData } from "next/image"
import { ogImage, SITE } from "src/core/seo"

type LayoutProps = {
  title?: string
  description?: string
  // an imported picture (its real size is told) or the address of one (told without a size)
  ogCoverImage?: string | StaticImageData
  ogCoverImageSecondary?: string | StaticImageData
  // a page that has no business in search results: the private ones, the account helpers
  noindex?: boolean
  children: ReactNode
  childrenContainerClassName?: string
}

const DESCRIPTION = "dreamingsheep, an online journal for your dreams and beyond"

const Layout = ({
  title,
  description,
  ogCoverImage,
  ogCoverImageSecondary,
  noindex,
  children,
  childrenContainerClassName,
}: LayoutProps) => {
  const router = useRouter()
  const ogImages = [ogImage(ogCoverImage ?? ogCoverImageDefault)]
  if (ogCoverImageSecondary) ogImages.push(ogImage(ogCoverImageSecondary))
  const pageTitle = title ? `${title} | dreamingsheep` : "dreamingsheep"
  const pageDescription = description || DESCRIPTION
  // bare domain + query-less path: one canonical per page, no ?utm_/?page= duplicates,
  // and it reasserts the non-www preference on every page
  const canonicalUrl = `${SITE}${(router.asPath ?? "/").split("?")[0]?.split("#")[0]}`

  return (
    <Fragment>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        {noindex && <meta name="robots" content="noindex" />}
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:site_name" content="dreamingsheep" />
        {/* keyed: a blog post says "article" instead (src/core/components/ArticleHead.tsx) */}
        <meta property="og:type" content="website" key="og:type" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="icon" href={faviconApple.src} type="image/png" />
        {/* <link rel="icon" href={faviconSvg.src} type="image/svg+xml" />
        <link rel="icon" sizes="196x196" href={faviconPng196.src} type="image/png" />
        <link rel="icon" sizes="160x160" href={faviconPng160.src} type="image/png" />
        <link rel="icon" sizes="96x96" href={faviconPng96.src} type="image/png" />
        <link rel="icon" sizes="32x32" href={faviconPng32.src} type="image/png" /> */}
        <link rel="apple-touch-icon" href={faviconApple.src} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />

        {/* each picture's size right after it, where it is known; X's card takes the first */}
        <meta name="twitter:image" content={ogImages[0]!.url} />
        {ogImages.map((image) => (
          <Fragment key={image.url}>
            <meta property="og:image" content={image.url} />
            {image.width && <meta property="og:image:width" content={String(image.width)} />}
            {image.height && <meta property="og:image:height" content={String(image.height)} />}
          </Fragment>
        ))}
        <noscript>
          {/* eslint-disable-next-line @next/next/no-css-tags */}
          <link rel="stylesheet" href="/styles/noscript.css" />
        </noscript>
      </Head>

      <div className="min-h-screen overflow-x-hidden flex flex-col items-center justify-center w-full">
        <noscript>
          <p id="no-script-content">Please enable JavaScript or write your dreams on a paper 😊.</p>
        </noscript>
        <Suspense fallback={<></>}>
          <Header />
        </Suspense>
        <OfflineBanner />
        <div
          className={`min-h-screen-minus-header overflow-x-hidden flex flex-col items-center justify-between w-full ${
            childrenContainerClassName || "py-6"
          }`}
        >
          <Suspense fallback={<LoadingSpiral />}>{children}</Suspense>
          <Footer />
        </div>
      </div>
    </Fragment>
  )
}

export default Layout
