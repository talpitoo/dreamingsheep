import { useRouter } from "next/router"
import { getQueryClient, queryKeyFor, usePaginatedQuery } from "src/core/rpc-client"
import { useEffect, useState } from "react"
import { getSymbolsWithUsage } from "src/symbols/client"
import type { SymbolWithUsage } from "src/symbols/queries/getSymbolsWithUsage"
import SymbolCard from "src/symbols/components/SymbolCard"
import { Alert, Pagination, Paper, Box, Typography } from "@mui/material"
import { ITEMS_PER_PAGE } from "src/core/constants/general"
import LoadingSpiral from "src/core/components/LoadingSpiral"
import { useOnlineStatus } from "src/core/offline/onlineStatus"
import { useSheepPlacement } from "src/electricSheep/components/useSheepPlacement"
import { TipSheep } from "src/electricSheep/components/TipSheep"

export const SymbolsList = ({ customOnly }: { customOnly: boolean }) => {
  const router = useRouter()
  const online = useOnlineStatus()
  const [editSymbolId, setEditSymbolId] = useState<number | null>(null)
  const page = Number(router.query.page) || 1
  const deepLinkedSymbolId = Number(router.query.id) || undefined
  const params = {
    skip: ITEMS_PER_PAGE * (page - 1),
    take: ITEMS_PER_PAGE,
    // deep link from a dream carries only the symbol id — ask the server which page it lives on
    positionOfId: !router.query.page && deepLinkedSymbolId ? deepLinkedSymbolId : undefined,
    customOnly,
  }
  const hasCached = !!getQueryClient().getQueryData(queryKeyFor(getSymbolsWithUsage, params))
  const [data, { refetch, isLoading, isFetching }] = usePaginatedQuery(
    getSymbolsWithUsage,
    params,
    {
      enabled: online || hasCached,
    }
  )
  const symbols: SymbolWithUsage[] = data?.symbols ?? []
  const count = data?.count ?? 0
  const symbolPosition = data?.symbolPosition
  // one sheep per page, with a tip, on any card of it, a built-in symbol's too (only the user's
  // own symbols can be read, but the sheep also gives the tour); offline none at all
  const sheepCardProps = useSheepPlacement({ cards: symbols.map((s) => s.id), kind: "symbol" })

  function onPageChange(_, page: number) {
    router.push({ query: { page: page } })
  }

  useEffect(() => {
    const currentPage = Number(router.query.page) || undefined
    if (!!currentPage && !isLoading) {
      const latestPage = Math.max(1, Math.ceil(count / ITEMS_PER_PAGE))
      // the address corrects itself in place, here and below: a step in the history would send
      // the browser's Back into the same correction again, with no way out of the page
      if (currentPage > latestPage) {
        router.replace({ query: { ...router.query, page: latestPage } })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, count, router])

  useEffect(() => {
    async function refetchSymbols() {
      if (router.query.refetch === "true") {
        await refetch?.()
        router.replace({ query: { page: Math.ceil((count + 1) / ITEMS_PER_PAGE) } })
      }
    }

    refetchSymbols()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  // Only an answer that is not being asked again right now says where the symbol is
  // (`isFetching`). A link followed a second time finds the first answer in the cache, shown
  // while the server is asked again, and the list may have changed in between (a dream tagged, a
  // symbol created or deleted, a built-in one switched on or off): the old position named the
  // wrong page, and once the address had that page in it nothing asked for the position again.
  // On a fast connection the new answer usually won that race, on a slow one it lost
  // (2026-12-19; the "link from a dream to its symbol lands on the wrong page" of 2023).
  // Offline nothing is asked (the request is paused, not fetching), so a cached answer is used.
  useEffect(() => {
    if (!router.query.page && !isLoading && !isFetching && symbolPosition) {
      // scroll: false — the deep-linked SymbolCard smooth-scrolls itself into view;
      // the default scroll-to-top would cancel it when the card is already rendered
      router.replace(
        {
          query: { ...router.query, page: Math.ceil(symbolPosition / ITEMS_PER_PAGE) },
        },
        undefined,
        { scroll: false }
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, isFetching, symbolPosition, router])

  // offline, a page (or filter, or deep link) never fetched on this device has no data: `undefined`
  // (no suspense), or — after paging or filtering — the previous page's symbols, which
  // keepPreviousData passes off as this one's
  if (!data || (!online && !hasCached))
    return (
      <Alert severity="info">
        you&apos;re offline and the symbols haven&apos;t been loaded on this device yet — open this
        page online once and they&apos;ll be here next time
      </Alert>
    )

  return (
    <>
      {isLoading && <LoadingSpiral />}

      {!isLoading && (
        <>
          {count === 0 ? (
            <>
              <Paper className="bg-mui-secondary-light">
                <Box className="p-4">
                  <Typography variant="body1" gutterBottom className="mb-0">
                    You haven&apos;t created any symbols yet.
                  </Typography>
                </Box>
              </Paper>
              {/* an empty page has its sheep too, on the card that says so (16px under it) */}
              <TipSheep className="mt-4" />
            </>
          ) : (
            symbols.map((symbol) => (
              <SymbolCard
                key={symbol.id}
                symbol={symbol}
                onAfterUpdate={refetch}
                edit={editSymbolId === symbol.id}
                onChangeEdit={(symbolId) => setEditSymbolId(symbolId)}
                sheepCard={sheepCardProps(symbol.id)}
              />
            ))
          )}

          {count > 0 && (
            <Paper className="inline-block">
              <Pagination
                count={Math.ceil(count / ITEMS_PER_PAGE)}
                page={page}
                color="primary"
                onChange={onPageChange}
                shape="rounded"
              />
            </Paper>
          )}
        </>
      )}
    </>
  )
}
