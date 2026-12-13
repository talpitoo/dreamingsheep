import classnames from "src/utils/classnames"
import PageTitle from "src/core/components/PageTitle"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/router"
import { getQueryClient, queryKeyFor, usePaginatedQuery, useQuery } from "src/core/rpc-client"
import { AppPage as BlitzPage } from "src/core/types"
import { Routes } from "src/routes"
import Layout from "src/core/layouts/Layout"
import { useCurrentUser } from "src/core/hooks/useCurrentUser"
import { useOnlineStatus } from "src/core/offline/onlineStatus"
import { getDreams } from "src/dreams/client"
import React, { Fragment, Suspense, useCallback, useMemo, useRef } from "react"
import titleSearch from "public/assets/title-search.png"
import sheepSearch from "public/assets/sheep-search.png"
import { Alert, Button, Container, Grid, Typography, Box } from "@mui/material"
import { DreamTime, DreamType, RecallTime, Symbol } from "db"
import { DreamList } from "src/dreams/components/DreamList"
import { DreamSearchForm } from "src/dreams/components/DreamSearchForm"
import { getSymbols } from "src/symbols/client"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import SheepLink from "src/core/components/SheepLink"
import { ITEMS_PER_PAGE } from "src/core/constants/general"
import {
  buildDreamSearchWhere,
  parseDreamSearchQuery,
  safeDecodeURI,
} from "src/dreams/utils/buildDreamSearchWhere"
import { isCompleteCustomRange, rangeFromQuery, rangeToQuery } from "src/stats/helpers/range"
import { addressKey, arrivedAt, askedFor, type OwnSearch } from "src/dreams/utils/searchAtOnce"
import { filtersInView, usePageView } from "src/electricSheep/pageView"

export const SearchList = () => {
  const router = useRouter()
  const page = Number(router.query.page) || 1
  const [{ dreams, count }, { isLoading, isPreviousData, refetch }] = usePaginatedQuery(getDreams, {
    orderBy: { id: "desc" },
    skip: ITEMS_PER_PAGE * (page - 1),
    take: ITEMS_PER_PAGE,
    where: buildDreamSearchWhere(parseDreamSearchQuery(router.query)),
  })
  // The filters in use, for a message typed to the electric sheep (pageView.ts).
  // keepPreviousData keeps the last results on screen while the next ones are on their way:
  // until they are in, the filters that go along are the ones those results were found with,
  // not the ones of the address (as AdvancedStats does for its charts).
  const filters = filtersInView(parseDreamSearchQuery(router.query))
  const inView = useRef(filters)
  if (!isPreviousData) inView.current = filters
  usePageView("search", inView.current && { search: inView.current })
  function onPageChange(_, page: number) {
    router.push({ query: { ...router.query, page: page } })
  }
  return (
    <Fragment>
      <Typography variant="h4" className="text-white mb-2" component="p">
        {count} result{count === 1 ? "" : "s"}
      </Typography>
      <DreamList
        isLoading={isLoading}
        dreams={dreams}
        count={count}
        page={page}
        itemPerPage={ITEMS_PER_PAGE}
        refetchList={refetch}
        onPageChange={onPageChange}
        noDreamMessage="No dreams matching your query."
      />
    </Fragment>
  )
}

const SearchPage: BlitzPage = () => {
  const router = useRouter()
  const user = useCurrentUser()
  const online = useOnlineStatus()
  const symbolsParams = {
    where: {
      id: {
        in: parseDreamSearchQuery(router.query).symbolIds,
      },
    },
  }
  const hasCachedSymbols = !!getQueryClient().getQueryData(queryKeyFor(getSymbols, symbolsParams))
  // offline and this exact symbol filter was never cached: the query is disabled
  // (enabled: false), so `symbolsResult` stays undefined without suspending — read
  // it via optional chaining below rather than destructuring, so the page can't
  // crash on it
  // keepPreviousData: a filter applies as it is clicked, so the symbols of the address change
  // under an open form, and a query that waited for them would take the form (and its open
  // filter panel) away meanwhile
  const [symbolsResult, { isLoading, isPreviousData }] = useQuery(getSymbols, symbolsParams, {
    enabled: online || hasCachedSymbols,
    keepPreviousData: true,
  })
  const symbols = symbolsResult?.symbols
  // the sheep leads back to the first page of THESE results: every filter kept, `page` dropped.
  // Null on page 1, where it would only reload what you are looking at
  const sheepHref = useMemo(() => {
    const { page, ...firstPage } = router.query
    return Number(page) > 1 ? { pathname: Routes.SearchPage().pathname, query: firstPage } : null
  }, [router.query])

  const addressValues = useMemo(() => {
    const values = parseDreamSearchQuery(router.query)
    return {
      c: router.query.c ? safeDecodeURI(router.query.c as string) : "",
      q: values.q ?? "",
      favorite: values.favorite ?? "",
      time: values.time as DreamTime[],
      mood: values.mood as number[],
      recall: values.recall as RecallTime[],
      type: values.type as DreamType[],
      symbols: (symbols ?? []) as Symbol[],
      range: values.range ?? "all",
      from: values.custom?.from ?? "",
      to: values.custom?.to ?? "",
    }
  }, [router.query, symbols])
  // The form is filled from an address that is somebody else's: Back, a link, the navbar's
  // search. One it asked for itself (`search`, below) tells it nothing new, and filling it again
  // would take away what is typed meanwhile, the first letters of the next symbol above all.
  const here = addressKey(router.query)
  const own = useRef<OwnSearch | null>(null)
  const arrival = arrivedAt(own.current, here)
  own.current = arrival.own
  // while the symbols a new address names are on their way, the form keeps what it has (the
  // ones of the address before would take a symbol out of it for a moment)
  const settledValues = useRef(addressValues)
  if (arrival.fill && !isPreviousData) settledValues.current = addressValues
  const initialValues = settledValues.current

  // the current search filters, in the shared URL param format, for the "View stats" deep link.
  // The range is always said, "all" too: without one Stats would use the range it remembers
  const statsQuery = useMemo(() => {
    const keys = ["q", "favorite", "time", "mood", "recall", "type", "symbols"]
    const range = rangeFromQuery(router.query)
    return {
      ...Object.fromEntries(
        keys.filter((key) => router.query[key]).map((key) => [key, router.query[key] as string])
      ),
      ...rangeToQuery(range?.range ?? "all", range?.custom, true),
    }
  }, [router.query])

  // The search button (and Enter) is a new search: a step in the browser's history. A filter
  // clicked in the panel narrows the one on screen, in place: five toggles are not five steps
  // back.
  function search(data, how: "push" | "replace" = "push") {
    // A from–to window without both of its days is no range, here as in an address: the search
    // finds everything, and the form is filled with what was searched, so it says "all" (from
    // here: the address may be the one on screen already, which fills nothing)
    if (data.range === "custom" && !isCompleteCustomRange({ from: data.from, to: data.to })) {
      data = { ...data, range: "all", from: "", to: "" }
      settledValues.current = data
    }
    const to = Routes.SearchPage({
      ...(data.q && { q: encodeURI(data.q as string) }),
      ...(data.favorite && { favorite: encodeURI(data.favorite as string) }),
      ...(data.time.length > 0 && { time: encodeURI(data.time.join(",") as string) }),
      ...(data.mood.length > 0 && { mood: encodeURI(data.mood.join(",") as string) }),
      ...(data.recall.length > 0 && { recall: encodeURI(data.recall.join(",") as string) }),
      ...(data.type.length > 0 && { type: encodeURI(data.type.join(",") as string) }),
      ...(data.symbols.length > 0 && {
        symbols: encodeURI(data.symbols.map((val) => val.id).join(",") as string),
      }),
      // "all" is the absence of a range here
      ...rangeToQuery(data.range || "all", { from: data.from, to: data.to }, false),
    })
    // the address this leads to is the form's own: it is not filled from it again
    own.current = askedFor(own.current, here, addressKey(to.query ?? {}))
    void router[how](to)
  }

  // the latest `search`, for the form's subscription: it is set up once
  const latestSearch = useRef(search)
  latestSearch.current = search
  const narrow = useCallback((values) => latestSearch.current(values, "replace"), [])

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
              <SheepLink href={sheepHref}>
                <Image
                  src={sheepSearch}
                  alt="dreams sheep"
                  width={384}
                  height={384}
                  className="w-full h-auto"
                />
              </SheepLink>
            </Box>
          </Grid>
        </Grid>
        <Grid container>
          <Grid item md={2} className="grid-spacer-md-2" />
          <Grid item xs={12} md={8}>
            <PageTitle image={titleSearch} text="Search" width={100} height={55} />

            {online ? (
              // the collapsible filter panel keeps SymbolsAutocomplete mounted underneath
              // (same "Collapse never unmounts" shape as the stats filter panel), and that
              // fires its own symbols query — so the form joins SearchList behind the same
              // online check rather than staying up as chrome
              <Fragment>
                {!isLoading && (
                  <DreamSearchForm
                    initialValues={initialValues}
                    onSubmit={async (values) => search(values)}
                    onFilterChange={narrow}
                    resetOnInitialValuesChange
                  />
                )}

                <Suspense fallback={<LoadingSpiral />}>
                  <SearchList />
                </Suspense>
              </Fragment>
            ) : (
              <Alert severity="info">
                search isn&apos;t available offline — reconnect to find your dreams
              </Alert>
            )}

            {/* mirrors the stats page's "View as list": carries the current filters over.
                the stats page defaults to the "all" range for these (search has no range) */}
            {online && user?.advancedCharting && (
              <Box className="mt-4 text-right">
                <Link href={Routes.StatsPage(statsQuery)} passHref={true}>
                  <Button variant="contained">View stats</Button>
                </Link>
              </Box>
            )}
          </Grid>
        </Grid>
      </Container>
    </Fragment>
  )
}
SearchPage.authenticate = true
SearchPage.getLayout = (page) => (
  <Layout title="Search" noindex>
    {page}
  </Layout>
)

export default SearchPage
