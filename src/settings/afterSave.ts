import type { QueryClient } from "@tanstack/react-query"
import { AUTOCOMPLETE_SYMBOLS_QUERY_KEY, isAllowlisted } from "src/core/offline/persistedQueries"

// What a full page reload did for the rest of the app after a Settings save, without the reload
// (maintainer, 2026-12-19: "the setting page checkboxes act like regular checkboxes").
//
// Settings changes what other pages ask the server for: the built-in symbols switched on (the
// symbols list, its length and so its pagination, the page a link to a symbol lands on, the
// symbol picker of a dream), the two switches and the opt-in (`getCurrentUser`: the bedtime form,
// the advanced charts, the electric sheep). Every answer already in the query cache is from
// before the save, and a page shows a cached answer first and asks again behind it. Since 2023
// the reload was what threw them all away; this does the same to the cache, by name:
//
// 1. What no page is showing, and the device does not keep for offline, is dropped: the next
//    page that needs it waits for the server, as after a reload, instead of showing the old
//    answer first (the symbols list and its pagination above all). Only what nothing on the page
//    is reading: a query that still has a reader, a switched-off one too, would be left
//    pointing at nothing (OfflineSupport says the same of `clear()`).
// 2. Everything else is old from now on, and what is on screen is asked again here and now.
//    What offline mode keeps (`PERSISTED_QUERY_KEYS`) is never dropped: a day of the journal has
//    to be there without a connection. It is only marked old.
// 3. The symbol picker's list is one of those kept ones, and the one a switched built-in symbol
//    changes: it is asked again right away (`pickerList`: the dreams page's own prefetch), so the
//    dream form does not offer a symbol that was just switched off while its own refetch is on
//    its way. A request for it that left before the save is given up first: its answer is old.
//
// It returns once the page has what it needs to close the card: the user's row (the cards are
// made anew from it), `getCurrentUser` (the header, the sheep) and the picker's list. The rest
// of what is on screen arrives behind it: the export card reads the whole journal, and nobody
// should watch an hourglass for that.
//
// Never throws: the save is done by now, and a refresh that fails (the connection dropped right
// after) leaves everything marked old, to be asked again by the page that needs it.
const NEEDED_TO_CLOSE = ["getUser", "getCurrentUser"]

export async function refreshAfterSettingsSave(
  queryClient: QueryClient,
  pickerList: () => Promise<unknown>
): Promise<void> {
  try {
    queryClient.removeQueries({
      predicate: (query) => query.getObserversCount() === 0 && !isAllowlisted(query.queryKey),
    })
    const picker = [AUTOCOMPLETE_SYMBOLS_QUERY_KEY]
    await queryClient.cancelQueries({ queryKey: picker, exact: true })
    // marks every answer old and asks again for the ones on screen, each request anew
    void queryClient.invalidateQueries()
    await Promise.all([
      // the requests just started, joined (not started a second time)
      queryClient.refetchQueries(
        {
          type: "active",
          predicate: (query) => NEEDED_TO_CLOSE.includes(query.queryKey[0] as string),
        },
        { cancelRefetch: false }
      ),
      queryClient.prefetchQuery({ queryKey: picker, queryFn: pickerList }),
    ])
  } catch {
    // see above: nothing to tell anyone
  }
}
