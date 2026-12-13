import Script from "next/script"
import { useEffect, useState } from "react"
import { analyticsAllowed, GA_MEASUREMENT_ID, sendPending, track } from "src/core/analytics"

/**
 * Google Analytics, on dreamingsheep.net only (`analyticsAllowed`). Decided after mount: the server
 * does not know the host the browser sees, and both renders start with nothing, so hydration
 * matches. The scripts are the same ones `_app` always loaded.
 */
export default function Analytics() {
  const [allowed, setAllowed] = useState(false)
  useEffect(() => setAllowed(analyticsAllowed(window.location.hostname)), [])
  // added to the home screen (the browser's own event): the offline use case
  useEffect(() => {
    if (!allowed) return
    const installed = () => track({ name: "app_install" })
    window.addEventListener("appinstalled", installed)
    return () => window.removeEventListener("appinstalled", installed)
  }, [allowed])
  if (!allowed) return null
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

            gtag('config', '${GA_MEASUREMENT_ID}', {
              page_path: window.location.pathname,
            });
        `,
        }}
      />
    </>
  )
}
