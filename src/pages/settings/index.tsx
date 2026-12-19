import classnames from "src/utils/classnames"
import PageTitle from "src/core/components/PageTitle"
import Image from "next/image"
import { useSession } from "src/auth/client"
import { AppPage as BlitzPage } from "src/core/types"
import { Routes } from "src/routes"
import { getQueryClient, queryKeyFor, rpcFetch, useQuery } from "src/core/rpc-client"
import { useRouter } from "next/router"
import React, { Fragment, Suspense, useEffect, useState } from "react"
import { refreshAfterSettingsSave } from "src/settings/afterSave"
import { autocompleteSymbolsParams } from "src/dreams/components/SymbolsAutocomplete"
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
  // A new answer (after a save, or when the window gets the focus back) reaches the cards as
  // their `initialValues`, and never an edit in progress: a form reads them once, when it is made
  const [user] = useQuery(getUser, params, {
    enabled: !!session.userId && (online || hasCached),
  })
  // how many saves went through: the cards' forms are made anew after each one (UpdateUserForm)
  const [saves, setSaves] = useState(0)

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
              // A save used to end in a full reload of the page (2023-11, the fix for
              // https://gitlab.com/talpitoo/dreamingsheep/-/issues/110: with a refetch of this
              // one query the rest of the app kept its old answers, and a card saved later undid
              // the one before). Since 2026-12-19 it stays: a card sends its own fields only
              // (settingsPayload.ts), the query cache is refreshed by name (afterSave.ts), and
              // the cards are made anew from the row as the server has it (`saves`). The page
              // stays as it is otherwise, like after Cancel: the card closes, the sheep stays.
              <UpdateUserForm
                initialValues={{ ...user }}
                saves={saves}
                onSuccess={async () => {
                  await refreshAfterSettingsSave(getQueryClient(), () =>
                    rpcFetch("getAutocompleteSymbols", autocompleteSymbolsParams(params.id))
                  )
                  setSaves((count) => count + 1)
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
