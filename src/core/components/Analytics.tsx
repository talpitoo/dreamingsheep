import Script from "next/script"
import { useEffect, useState } from "react"
import {
  analyticsAllowed,
  GA_MEASUREMENT_ID,
  internalMark,
  markInternal,
  sendPending,
  track,
} from "src/core/analytics"
import { useQuery } from "src/core/rpc-client"
import { getCurrentUser } from "src/users/client"

/**
 * Google Analytics, on dreamingsheep.net only (`analyticsAllowed`). Decided after mount: the server
 * does not know the host the browser sees, and both renders start with nothing, so hydration
 * matches. The scripts are the same ones `_app` always loaded.
 */
export default function Analytics() {
  const [allowed, setAllowed] = useState(false)
  useEffect(() => setAllowed(analyticsAllowed(window.location.hostname)), [])
  // the maintainer's own visits are marked internal (`internalMark`): GA starts once the server
  // has said who is logged in on this load (the footer asks it on every page, so this asks nothing
  // more). Not on the answer the offline snapshot restores at boot, which may be from before the
  // list named the account: that one keeps the time it was fetched on an earlier load, so data
  // newer than this document is the server's, and only that data marks a visit (after an error
  // the restored data is still there: GA starts then, unmarked). A login on a page GA already
  // started on marks what follows. A logout on a page that stays (the home page, the blog index,
  // the FAQ, the Privacy Policy) leaves the tab marked until the next full load: the same person,
  // on the maintainer's own device
  const [user, { dataUpdatedAt, errorUpdatedAt }] = useQuery(getCurrentUser, null, {
    suspense: false,
  })
  const current = dataUpdatedAt >= performance.timeOrigin
  const answered = current || errorUpdatedAt >= performance.timeOrigin
  const internal = current ? user?.internal : undefined
  useEffect(() => {
    if (allowed) markInternal(internal)
  }, [allowed, internal])
  // added to the home screen (the browser's own event): the offline use case
  useEffect(() => {
    if (!allowed) return
    const installed = () => track({ name: "app_install" })
    window.addEventListener("appinstalled", installed)
    return () => window.removeEventListener("appinstalled", installed)
  }, [allowed])
  if (!allowed || !answered) return null
  return (
    <>
      {/* loaded after the inline script below has defined gtag: the steps the page before left
          for this one go out now (trackOnNextPage) */}
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
        onLoad={sendPending}
      />
      <Script
        id="google-analytics"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
          window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            gtag('config', '${GA_MEASUREMENT_ID}', Object.assign({
              page_path: window.location.pathname,
            }, ${JSON.stringify(internalMark(internal))}));
        `,
        }}
      />
    </>
  )
}
