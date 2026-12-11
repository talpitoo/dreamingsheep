import { useEffect, useState } from "react"
import Router from "next/router"

// How many times a link has led to the page one is already on. Such a link mounts nothing: the
// address changes under a page that read it when it arrived (the Stats page's range and filters),
// so that page has to read it again. A number that goes up with each one, for an effect to
// depend on. The page's own rewrites of its address (a card named by "… more", a parameter taken
// out) are shallow and are not arrivals: what they say is already on screen.
export function useSamePageArrivals(): number {
  const [arrivals, setArrivals] = useState(0)
  useEffect(() => {
    const page = Router.pathname
    const arrived = (_url: string, { shallow }: { shallow: boolean }) => {
      if (!shallow && Router.pathname === page) setArrivals((count) => count + 1)
    }
    Router.events.on("routeChangeComplete", arrived)
    return () => Router.events.off("routeChangeComplete", arrived)
  }, [])
  return arrivals
}

export default useSamePageArrivals
