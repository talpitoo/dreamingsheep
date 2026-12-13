import classnames from "src/utils/classnames"
import PageTitle from "src/core/components/PageTitle"
import Image from "next/image"
import { useSession } from "src/auth/client"
import { AppPage as BlitzPage } from "src/core/types"
import { Routes } from "src/routes"
import { getQueryClient, queryKeyFor, useQuery } from "src/core/rpc-client"
import { useRouter } from "next/router"
import React, { Fragment, Suspense, useEffect } from "react"
import { linkedCardId } from "src/core/cardLink"
import Layout from "src/core/layouts/Layout"
import { getUser } from "src/users/client"
import { UpdateUserForm } from "src/users/components/UpdateUserForm"
import { Alert, Container, Grid, Box } from "@mui/material"
import titleSettings from "public/assets/title-settings.png"
import sheepSettings from "public/assets/sheep-settings.png"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import { useOnlineStatus } from "src/core/offline/onlineStatus"

export const Settings = () => {
  const router = useRouter()
  const session = useSession()
  const online = useOnlineStatus()
  const params = { id: session.userId! }
  const hasCached = !!getQueryClient().getQueryData(queryKeyFor(getUser, params))
  const [user, { refetch }] = useQuery(getUser, params, {
    // NOTE: `staleTime: Infinity` was a fix for https://gitlab.com/talpitoo/dreamingsheep/-/issues/110 —
    // it ensured the query never refreshes and overwrites the form data while the user is editing
    // staleTime: Infinity,
    enabled: !!session.userId && (online || hasCached),
  })

  useEffect(() => {
    if (!session.userId) router.push(Routes.Home())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Fragment>
      <Container>
        <Grid container>
          <Grid item md={2} className="grid-spacer-md-2" />
          <Grid item xs={12} sm={6} md={4}>
            <Box
              className={classnames(
                "w-1/2 sm:w-full",
                user ? "m-auto" : "mt-0 mx-auto -mb-8 sm:m-auto"
              )}
            >
              <Image
                src={sheepSettings}
                alt="settings sheep"
                width={384}
                height={384}
                className="w-full h-auto"
              />
            </Box>
          </Grid>
        </Grid>
        <Grid container>
          <Grid item md={2} className="grid-spacer-md-2" />
          <Grid item xs={12} md={8}>
            <PageTitle image={titleSettings} text="Settings" width={130} height={55} />
            {/* offline the page is sheep + title + notice — nothing here can be changed without
                the server, so nothing is shown (a settings save would only pause until reconnect) */}
            {online && user ? (
              // NOTE: reload instead of refetch is a fix for https://gitlab.com/talpitoo/dreamingsheep/-/issues/110.
              // TODO (future-feature): debug further and restore the refetch variant
              // <UpdateUserForm initialValues={{ ...user }} onSuccess={refetch} />
              <UpdateUserForm
                initialValues={{ ...user }}
                // a card opened by a link (`?id=`) would open again after the reload: the
                // address loses the link first. Still a full reload, see the note above
                onSuccess={async () => {
                  if (linkedCardId(router.query))
                    await router.replace(Routes.SettingsPage(), undefined, {
                      shallow: true,
                      scroll: false,
                    })
                  router.reload()
                }}
              />
            ) : (
              <Alert severity="info">
                settings aren&apos;t available offline — reconnect to change anything here
              </Alert>
            )}
          </Grid>
        </Grid>
      </Container>
    </Fragment>
  )
}

// no wrapping <div>: inside Layout's centered flex column a plain div shrinks to its content, and
// offline the content is one Alert — the Container must stay the flex item, like every other page
const SettingsPage: BlitzPage = () => {
  return (
    <Suspense fallback={<LoadingSpiral />}>
      <Settings />
    </Suspense>
  )
}

SettingsPage.authenticate = true
SettingsPage.getLayout = (page) => (
  <Layout title="Settings" noindex>
    {page}
  </Layout>
)

export default SettingsPage
