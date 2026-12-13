import Script from "next/script"
import { useEffect, useState } from "react"
import { analyticsAllowed, GA_MEASUREMENT_ID } from "src/core/analytics"

/**
 * Google Analytics, on dreamingsheep.net only (`analyticsAllowed`). Decided after mount: the server
 * does not know the host the browser sees, and both renders start with nothing, so hydration
 * matches. The scripts are the same ones `_app` always loaded.
 */
export default function Analytics() {
  const [allowed, setAllowed] = useState(false)
  useEffect(() => setAllowed(analyticsAllowed(window.location.hostname)), [])
  if (!allowed) return null
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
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
