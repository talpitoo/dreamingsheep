import Image from "next/image"
import type { AppProps } from "next/app"
import { useRouter } from "next/router"
import { ErrorBoundary, FallbackProps } from "react-error-boundary"
import { QueryClientProvider, useQueryErrorResetBoundary } from "@tanstack/react-query"

// fonts.css and swiper/css are imported FROM index.css so they land in a cascade layer —
// see the comment there (issue #1)
import "src/styles/index.css"

import LoginForm from "src/auth/components/LoginForm"
import CreateInstantSymbolProvider from "src/contexts/CreateInstantSymbolContext"
import Theme from "src/styles/Theme"
import React, { useEffect, useState } from "react"

import CssBaseline from "@mui/material/CssBaseline"
import { StyledEngineProvider, ThemeProvider } from "@mui/material/styles"
import { LocalizationProvider } from "@mui/x-date-pickers"
import { AdapterLuxon } from "@mui/x-date-pickers/AdapterLuxon"
import Layout from "src/core/layouts/Layout"
import { Alert, Button, Container, Grid, Box, Typography } from "@mui/material"
import sheepSignup from "public/assets/sheep-signup.png"
import sheepOffline from "public/assets/sheep-offline.png"
import titleDreamingsheep from "public/assets/title-dreamingsheep.png"
import CustomErrorContainer from "src/core/components/CustomErrorContainer"
import { AuthenticationError, AuthorizationError } from "src/core/errors"
import { getQueryClient } from "src/core/rpc-client"
import OfflineSupport from "src/core/offline/OfflineSupport"
import Analytics from "src/core/components/Analytics"
import ConversationPage from "src/electricSheep/components/ConversationPage"
import { isBrowserOnline } from "src/core/offline/onlineStatus"
import { readPublicDataFromCookie, useSession } from "src/auth/client"
import { WayBackSheep } from "src/electricSheep/components/WayBackSheep"
import type { AppPage } from "src/core/types"
import { CacheProvider, EmotionCache } from "@emotion/react"
import Head from "next/head"
import createEmotionCache from "src/createEmotionCache"

const clientSideEmotionCache = createEmotionCache()
const queryClient = getQueryClient()

export interface MyAppProps extends AppProps {
  emotionCache?: EmotionCache
  Component: AppProps["Component"] & AppPage
}

export default function App({
  Component,
  emotionCache = clientSideEmotionCache,
  pageProps,
}: MyAppProps) {
  const getLayout = Component.getLayout || ((page) => page)

  return (
    <>
      <QueryClientProvider client={queryClient}>
        {/* inside the provider: it asks who is logged in (the maintainer's visits are internal) */}
        <Analytics />
        <LocalizationProvider dateAdapter={AdapterLuxon}>
          <CacheProvider value={emotionCache}>
            {/* Both providers hand MUI a cache whose every rule is wrapped in `@layer mui`
                (issue #1) — and both are needed. On the server Next ends up with TWO instances of
                @emotion/react (its exports map offers an ESM and a CJS build, and this file's
                import resolves differently from @mui/styled-engine's), so the CacheProvider above
                never reaches MUI's components there: they read their own instance's default cache.
                StyledEngineProvider is imported from MUI, i.e. from that same instance, so it is
                the one that lands. Keep the CacheProvider too: it is what _document.tsx extracts
                server-side styles from, and it layers the client cache. */}
            <StyledEngineProvider enableCssLayer>
              <ThemeProvider theme={Theme}>
                <CssBaseline />
                <AppErrorBoundary>
                  <CreateInstantSymbolProvider>
                    {/* outside AuthGuard and ahead of the page: it mounts in the very first commit,
                        so its query-cache hydration is done before a private page body first
                        renders; outside getLayout, so it is identical on every page */}
                    <OfflineSupport />
                    {/* the chat with the electric sheep ends on any other page than its own, one
                        without a sheep too: so here, once, and not with the sheep */}
                    <ConversationPage />
                    {getLayout(
                      <AuthGuard Component={Component}>
                        <Component {...pageProps} />
                      </AuthGuard>
                    )}
                  </CreateInstantSymbolProvider>
                </AppErrorBoundary>
              </ThemeProvider>
            </StyledEngineProvider>
          </CacheProvider>
        </LocalizationProvider>
      </QueryClientProvider>
    </>
  )
}

// The boundary keeps what it caught until it is told to let go, and a link is not a reload: a
// click on one (the error sheep's way back, the top bar, the footer) changed the address and left
// the error page standing. So the address is a reset key: another page is another try. What
// failed is forgotten with it (`onReset`, for a reset by key too), or the way back to the page
// that crashed would show its old error from the cache instead of asking again.
function AppErrorBoundary({ children }: { children: React.ReactNode }) {
  const { reset } = useQueryErrorResetBoundary()
  const { asPath } = useRouter()
  return (
    <ErrorBoundary
      FallbackComponent={RootErrorFallback}
      resetKeys={[asPath]}
      onReset={() => {
        reset()
        void getQueryClient().resetQueries({
          predicate: (query) => query.state.status === "error",
        })
      }}
    >
      {children}
    </ErrorBoundary>
  )
}

// Honors the Blitz-era page statics. authenticate=true throws AuthenticationError
// from render (after mount, when the session cookie is readable) so the SAME
// ErrorBoundary login fallback appears as before; redirectAuthenticatedTo pushes
// away logged-in visitors of the signup/verify/forgot/reset pages.
function AuthGuard({ Component, children }: { Component: AppPage; children: React.ReactNode }) {
  const session = useSession()
  const router = useRouter()
  const [authError, setAuthError] = useState<Error | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    // read the cookie directly: during hydration the store still reports the
    // (empty) server snapshot, and deciding on it would throw the login
    // fallback for perfectly logged-in visitors on a full page load
    const userId = (readPublicDataFromCookie().userId as number | undefined) ?? null
    if (Component.authenticate === true && !userId) {
      // the worker's runtime page cache is for logged-in sessions only: this shell was just
      // stored by a navigation nobody is logged in for (a bookmark to /dreams after a logout, an
      // expired session), and it must not be what a slow-link "/" is answered with later —
      // same message as logout; the precache (public shells) is untouched
      navigator.serviceWorker?.controller?.postMessage("ds-logout")
      setAuthError(new AuthenticationError())
    } else if (authError && userId) {
      setAuthError(null)
    }
    if (Component.redirectAuthenticatedTo && userId) {
      const to = Component.redirectAuthenticatedTo
      void router.push(typeof to === "function" ? to() : to)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Component, session.userId])

  if (authError) throw authError
  // Private pages never render their body on the server (spike finding: their
  // components destructure query results, and server-side query data is
  // undefined) — the layout chrome still SSRs because AuthGuard sits inside
  // getLayout. The body appears on mount, where suspense fallbacks take over.
  if (Component.authenticate === true && !mounted) {
    return null
  }
  // suppressFirstRenderFlicker parity: Blitz hid the first paint of pages that
  // set this flag (Home uses it) until the client knows the session
  if (Component.suppressFirstRenderFlicker && !mounted) {
    return <div style={{ visibility: "hidden" }}>{children}</div>
  }
  return <>{children}</>
}

function RootErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  if (error instanceof AuthenticationError) {
    return (
      <Layout>
        <Container>
          {/* error/login fallback states must never be indexed (the other branches
              get this via CustomErrorContainer) */}
          <Head>
            <meta name="robots" content="noindex" />
          </Head>
          <Grid container className="mb-4">
            <Grid container item sm={12} justifyContent="center">
              <Alert severity="warning">Your session expired. Please log in.</Alert>
            </Grid>
          </Grid>
          <Grid container>
            <Grid item md={2} className="grid-spacer-md-2" />
            <Grid item xs={12} sm={6} md={4}>
              <Box className="w-1/2 sm:w-full mt-0 mx-auto -mb-8 sm:m-auto">
                <Image
                  src={sheepSignup}
                  alt="signup sheep"
                  width={384}
                  height={384}
                  className="w-full h-auto"
                />
              </Box>
            </Grid>
            <Grid item sm={6} md={4} className="text-center w-full">
              <Image
                src={titleDreamingsheep}
                alt="dreamingsheep"
                width={325}
                height={75}
                className="w-full h-auto max-w-[325px]"
              />
              <LoginForm onSuccess={resetErrorBoundary} />
            </Grid>
          </Grid>
        </Container>
      </Layout>
    )
  }

  if (error instanceof AuthorizationError) {
    return (
      <Layout>
        <CustomErrorContainer
          statusCode={error.statusCode}
          title="Not authorized"
          sheep={<WayBackSheep kind="broken" />}
        >
          <Typography variant="body1">Sorry, you are not authorized to access this.</Typography>
        </CustomErrorContainer>
      </Layout>
    )
  }

  // a query with no cached data destructured offline throws a plain TypeError (not one
  // of our own error classes) — caught here instead of falling through to the generic
  // "unexpected failure" branch below, so a dropped connection doesn't look like a bug.
  // Built on the AuthenticationError branch's own Container/Grid layout, not
  // CustomErrorContainer: that component always renders its own generic error sheep +
  // title regardless of what's passed as children, which would put two sheep on the
  // page here — and it needs its own noindex tag for the same reason that branch does
  if (error instanceof TypeError && !isBrowserOnline()) {
    return (
      <Layout>
        <Container>
          <Head>
            <meta name="robots" content="noindex" />
          </Head>
          <Grid container>
            <Grid item md={2} className="grid-spacer-md-2" />
            <Grid item xs={12} sm={6} md={4}>
              <Box className="w-1/2 sm:w-full mt-0 mx-auto -mb-8 sm:m-auto">
                <Image
                  src={sheepOffline}
                  alt="offline sheep"
                  width={384}
                  height={384}
                  className="w-full h-auto"
                />
              </Box>
            </Grid>
            <Grid item sm={6} md={4} className="text-center w-full">
              <Alert severity="info" className="mb-4">
                this page needs a connection — your dreams are safe on this device
              </Alert>
              <Button variant="contained" onClick={resetErrorBoundary}>
                try again
              </Button>
            </Grid>
          </Grid>
        </Container>
      </Layout>
    )
  }

  // wrapped in Layout so error states (offline, unexpected failures, ...) keep the
  // header/footer instead of rendering a bare page
  return (
    <Layout>
      <CustomErrorContainer
        statusCode={(error as { statusCode?: number }).statusCode || 400}
        title="Something went wrong"
        sheep={<WayBackSheep kind="broken" />}
      >
        <Typography variant="body1" className="mb-4">
          This page tripped over something. Reloading it usually helps; if it keeps happening, the
          line below is what it said, and we would love to hear about it.
        </Typography>
        {/* what the error itself says, as it always showed here: the one thing to quote in a
            report */}
        <Typography variant="body1">
          <code>{error.message || error.name}</code>
        </Typography>
      </CustomErrorContainer>
    </Layout>
  )
}
